<script setup lang="ts">
import dayjs from "dayjs";
import {useDialog, useMessage} from "naive-ui";
import {
  ApiOutlined,
  AppstoreOutlined,
  BellOutlined,
  CrownOutlined,
  GiftOutlined,
  SafetyCertificateOutlined,
  ShoppingCartOutlined,
  UserAddOutlined,
  WalletOutlined
} from "@ant-design/icons-vue";
import type {MemberMessage} from "~/api/member/message/model";
import {
  getUnreadMessageCount,
  markAllMessagesRead,
  markMessagesRead,
  pageMemberMessages,
  removeMemberMessage
} from "~/api/member/message";
import {useMemberMessages} from "~/composables/useMemberMessages";

const route = useRoute();
const router = useRouter();
const dialog = useDialog();
const message = useMessage();
const {
  unreadCount,
  messageVersion,
  refreshUnreadCount,
  setUnreadCount,
  clearUnread
} = useMemberMessages();

const pageSize = 10;
const normalizeTab = (value: unknown): 'all' | 'unread' =>
    (Array.isArray(value) ? value[0] : value) === 'unread' ? 'unread' : 'all';
const normalizePage = (value: unknown): number => {
  const raw = Array.isArray(value) ? value[0] : value;
  const page = parseInt(String(raw ?? '1'), 10);
  return Number.isFinite(page) && page > 0 ? page : 1;
};

const activeTab = ref<'all' | 'unread'>(normalizeTab(route.query.tab));
const messageTabsRef = ref<HTMLElement | null>(null);
const messageTabsIndicatorRef = ref<HTMLElement | null>(null);
const { ready: messageTabsIndicatorReady } = useJellyIndicator(
    messageTabsRef,
    messageTabsIndicatorRef,
    () => (activeTab.value === 'unread' ? 1 : 0),
    { buttonSelector: '.message-tab' }
);
const currentPage = ref<number>(normalizePage(route.query.page));
const list = ref<MemberMessage[]>([]);
const total = ref<number>(0);
const loading = ref<boolean>(false);
// 切换标签加载完成后递增，触发内容区切换动画
const panelKey = ref(0);
const expandedIds = ref<Set<number>>(new Set());

const requestParams = (page: number, tab: 'all' | 'unread') => ({
  page,
  limit: pageSize,
  ...(tab === 'unread' ? {isRead: 0} : {})
});

const {data: initialData} = await useAsyncData(
    `member_messages_${activeTab.value}_${currentPage.value}`,
    async () => {
      const [pageData, unread] = await Promise.all([
        pageMemberMessages(requestParams(currentPage.value, activeTab.value)),
        getUnreadMessageCount()
      ]);
      return {pageData, unread};
    },
    {default: () => null}
);

if (initialData.value) {
  list.value = initialData.value.pageData.list ?? [];
  total.value = initialData.value.pageData.count ?? 0;
  setUnreadCount(initialData.value.unread ?? 0);
}

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / pageSize)));

const typeLabel = (type?: string) => {
  switch (type) {
    case 'order':
      return '订单通知';
    case 'recharge':
      return '充值通知';
    case 'rebate':
      return '返利通知';
    case 'agent':
      return '会员通知';
    case 'register':
      return '注册通知';
    case 'security':
      return '安全通知';
    case 'api':
      return 'API通知';
    case 'product':
      return '商品通知';
    default:
      return '系统通知';
  }
};

const typeTag = (type?: string) => {
  switch (type) {
    case 'order':
      return 'success';
    case 'recharge':
      return 'warning';
    case 'rebate':
      return 'error';
    case 'agent':
      return 'info';
    case 'register':
      return 'success';
    case 'security':
      return 'warning';
    case 'api':
      return 'info';
    case 'product':
      return 'success';
    default:
      return 'default';
  }
};

const typeIcon = (type?: string) => {
  switch (type) {
    case 'order':
      return ShoppingCartOutlined;
    case 'recharge':
      return WalletOutlined;
    case 'rebate':
      return GiftOutlined;
    case 'agent':
      return CrownOutlined;
    case 'register':
      return UserAddOutlined;
    case 'security':
      return SafetyCertificateOutlined;
    case 'api':
      return ApiOutlined;
    case 'product':
      return AppstoreOutlined;
    default:
      return BellOutlined;
  }
};

const formatTime = (value?: string) =>
    value ? dayjs(value).format('YYYY-MM-DD HH:mm') : '';

const isLongContent = (content?: string) => {
  const text = content ?? '';
  return text.length > 120 || text.split('\n').length > 3;
};

const isExpanded = (id: number) => expandedIds.value.has(id);

const toggleExpanded = (id: number) => {
  const next = new Set(expandedIds.value);
  if (next.has(id)) {
    next.delete(id);
  } else {
    next.add(id);
  }
  expandedIds.value = next;
};

const loadPage = async (page: number, tab = activeTab.value) => {
  loading.value = true;
  try {
    const data = await pageMemberMessages(requestParams(page, tab));
    list.value = data.list ?? [];
    total.value = data.count ?? 0;
  } catch (e: any) {
    message.error(e.message || '消息加载失败');
  } finally {
    loading.value = false;
  }
};

const syncQuery = (page: number, tab: 'all' | 'unread') => {
  const query: Record<string, string> = {};
  if (tab === 'unread') {
    query.tab = 'unread';
  }
  if (page > 1) {
    query.page = String(page);
  }
  router.replace({path: route.path, query});
};

const onTabChange = async (value: string | number | boolean) => {
  const tab: 'all' | 'unread' = value === 'unread' ? 'unread' : 'all';
  const changed = tab !== activeTab.value;
  activeTab.value = tab;
  currentPage.value = 1;
  syncQuery(1, tab);
  await loadPage(1, tab);
  if (changed) {
    panelKey.value += 1;
  }
};

const onPageChange = async (page: number) => {
  currentPage.value = page;
  syncQuery(page, activeTab.value);
  await loadPage(page, activeTab.value);
  window.scrollTo({top: 0, behavior: 'smooth'});
};

// 浏览器前进/后退时同步标签页和页码
watch(
    () => route.query,
    async (query) => {
      const tab = normalizeTab(query.tab);
      const page = normalizePage(query.page);
      if (tab === activeTab.value && page === currentPage.value) {
        return;
      }
      const changed = tab !== activeTab.value;
      activeTab.value = tab;
      currentPage.value = page;
      await loadPage(page, tab);
      if (changed) {
        panelKey.value += 1;
      }
    }
);

// SSE 收到新消息事件后刷新当前列表
watch(messageVersion, async () => {
  await loadPage(currentPage.value, activeTab.value);
});

const markRead = async (item: MemberMessage) => {
  if (item.isRead === 1) {
    return;
  }
  try {
    await markMessagesRead([item.id]);
    item.isRead = 1;
    setUnreadCount(Math.max(0, unreadCount.value - 1));
    if (activeTab.value === 'unread') {
      await loadPage(currentPage.value, 'unread');
      await refreshUnreadCount();
    }
  } catch (e: any) {
    message.error(e.message || '操作失败');
  }
};

const readAll = async () => {
  if (unreadCount.value === 0) {
    return;
  }
  try {
    await markAllMessagesRead();
    clearUnread();
    message.success('全部消息已读');
    await loadPage(currentPage.value, activeTab.value);
  } catch (e: any) {
    message.error(e.message || '操作失败');
  }
};

const goLink = async (item: MemberMessage) => {
  if (item.isRead === 0) {
    await markRead(item);
  }
  if (item.link) {
    navigateTo(item.link);
  }
};

const remove = (item: MemberMessage) => {
  dialog.warning({
    title: '删除消息',
    content: '确定要删除这条消息吗？',
    positiveText: '删除',
    negativeText: '取消',
    style: {width: '360px'},
    onPositiveClick: async () => {
      try {
        await removeMemberMessage(item.id);
        message.success('删除成功');
        await loadPage(currentPage.value, activeTab.value);
        await refreshUnreadCount();
        if (list.value.length === 0 && currentPage.value > 1) {
          await onPageChange(currentPage.value - 1);
        }
      } catch (e: any) {
        message.error(e.message || '删除失败');
      }
    }
  });
};
</script>

<template>
  <div class="desktop-message-page">
    <div class="message-toolbar">
      <div
          ref="messageTabsRef"
          class="message-tabs"
          :class="{ 'is-jelly-ready': messageTabsIndicatorReady }"
          role="tablist"
          aria-label="消息筛选"
      >
        <span ref="messageTabsIndicatorRef" class="message-tabs__indicator" aria-hidden="true"/>
        <button
            type="button"
            role="tab"
            class="message-tab"
            :class="{ 'is-active': activeTab === 'all' }"
            :aria-selected="activeTab === 'all'"
            @click="onTabChange('all')"
        >
          全部消息
        </button>
        <button
            type="button"
            role="tab"
            class="message-tab"
            :class="{ 'is-active': activeTab === 'unread' }"
            :aria-selected="activeTab === 'unread'"
            @click="onTabChange('unread')"
        >
          未读消息
          <span v-if="unreadCount > 0" class="message-tab__count">
            {{ unreadCount > 99 ? '99+' : unreadCount }}
          </span>
        </button>
      </div>
      <button
          type="button"
          class="mark-all-btn"
          :disabled="unreadCount === 0"
          @click="readAll"
      >
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor"
             stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="m4 12 5 5L20 6"/>
          <path d="m4 18 3 3"/>
        </svg>
        全部已读
      </button>
    </div>

    <n-spin :show="loading">
      <div :key="panelKey" class="bomaos-tab-panel">
      <div v-if="list.length > 0" class="message-list">
        <article
            v-for="item in list"
            :key="item.id"
            class="message-card"
            :class="[
              { 'is-unread': item.isRead === 0 },
              `type-${item.type || 'system'}`
            ]"
        >
          <div class="message-card__head">
            <span class="message-card__icon" aria-hidden="true">
              <component :is="typeIcon(item.type)"/>
            </span>
            <div class="message-card__head-main">
              <div class="message-card__title-row">
                <h3 class="message-card__title">{{ item.title }}</h3>
                <span v-if="item.isRead === 0" class="message-card__unread-dot" aria-label="未读"/>
              </div>
              <div class="message-card__meta">
                <span class="message-card__type">{{ typeLabel(item.type) }}</span>
                <span class="message-card__time">{{ formatTime(item.createTime) }}</span>
              </div>
            </div>
          </div>

          <div
              class="message-card__content"
              :class="{ 'is-expanded': isExpanded(item.id) }"
          >
            {{ item.content }}
          </div>
          <button
              v-if="isLongContent(item.content)"
              type="button"
              class="message-card__expand"
              @click="toggleExpanded(item.id)"
          >
            {{ isExpanded(item.id) ? '收起' : '查看全文' }}
            <van-icon :name="isExpanded(item.id) ? 'arrow-up' : 'arrow-down'" size="11"/>
          </button>

          <div class="message-card__footer">
            <button
                type="button"
                class="message-action message-action--delete"
                aria-label="删除消息"
                @click="remove(item)"
            >
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor"
                   stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/>
              </svg>
              <span>删除</span>
            </button>
            <div class="message-card__actions">
              <button
                  v-if="item.isRead === 0"
                  type="button"
                  class="message-action message-action--ghost"
                  @click="markRead(item)"
              >
                <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor"
                     stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="m5 12 4.5 4.5L19 7"/>
                </svg>
                标为已读
              </button>
              <button
                  v-if="item.link"
                  type="button"
                  class="message-action message-action--primary"
                  @click="goLink(item)"
              >
                查看详情
                <van-icon name="arrow" size="12"/>
              </button>
            </div>
          </div>
        </article>
      </div>

      <div v-else class="message-empty">
        <div class="message-empty__icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor"
               stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9Z"/>
            <path d="M10 21h4"/>
          </svg>
        </div>
        <p class="message-empty__text">
          {{ activeTab === 'unread' ? '暂无未读消息' : '暂无消息' }}
        </p>
      </div>
      </div>
    </n-spin>

    <div v-if="total > pageSize" class="message-pagination">
      <span class="message-pagination__total">共 {{ total }} 条消息</span>
      <n-pagination
          :page="currentPage"
          :page-count="pageCount"
          :page-slot="7"
          @update:page="onPageChange"
      />
    </div>
  </div>
</template>



<style scoped lang="less">
.desktop-message-page {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.message-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 14px;
  border: var(--bomaos-border-color);
  border-radius: 16px;
  background: var(--bomaos-background-color);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.03);
}

.message-tabs {
  position: relative;
  isolation: isolate;
  display: inline-flex;
  align-items: center;
  padding: 3px;
  border-radius: 999px;
  background: var(--bomaos-gray-2);
}

.message-tabs__indicator {
  position: absolute;
  top: 0;
  left: 0;
  z-index: 0;
  border-radius: 999px;
  background: var(--bomaos-color-primary);
  box-shadow: 0 2px 8px color-mix(in srgb, var(--bomaos-color-primary) 30%, transparent);
  opacity: 0;
  pointer-events: none;
  will-change: transform;
}

.message-tabs.is-jelly-ready .message-tabs__indicator {
  opacity: 1;
}

.message-tab {
  position: relative;
  z-index: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  height: 34px;
  padding: 0 16px;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: var(--bomaos-text-color-2);
  font-family: inherit;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: background-color 0.2s ease, color 0.2s ease, box-shadow 0.2s ease;

  &.is-active {
    background: var(--bomaos-color-primary);
    color: #fff;
    box-shadow: 0 2px 8px color-mix(in srgb, var(--bomaos-color-primary) 30%, transparent);
  }
}

.message-tabs.is-jelly-ready .message-tab.is-active {
  background: transparent;
  box-shadow: none;
}

.message-tab__count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 17px;
  height: 17px;
  padding: 0 5px;
  border-radius: 999px;
  background: rgba(0, 0, 0, 0.08);
  color: inherit;
  font-size: 10px;
  font-weight: 600;

  .message-tab.is-active & {
    background: rgba(255, 255, 255, 0.24);
  }
}

.mark-all-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  height: 34px;
  padding: 0 13px;
  border: 0;
  border-radius: 999px;
  background: var(--bomaos-color-2);
  color: var(--bomaos-color-primary);
  font-family: inherit;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;

  &:disabled {
    background: var(--bomaos-gray-2);
    color: var(--bomaos-text-color-3);
    cursor: not-allowed;
    opacity: 0.65;
  }
}

.message-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.message-card {
  position: relative;
  overflow: hidden;
  padding: 14px 16px;
  border: var(--bomaos-border-color);
  border-radius: 16px;
  background: var(--bomaos-background-color);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.03);

  &.is-unread {
    border-color: color-mix(in srgb, var(--bomaos-color-primary) 28%, transparent);
    background: color-mix(in srgb, var(--bomaos-color-primary) 4%, var(--bomaos-background-color));

    &::before {
      content: "";
      position: absolute;
      top: 16px;
      bottom: 16px;
      left: 0;
      width: 3px;
      border-radius: 0 3px 3px 0;
      background: var(--bomaos-color-primary);
    }
  }

  &.type-order .message-card__icon {
    color: #18a058;
    background: rgba(24, 160, 88, 0.12);
  }

  &.type-recharge .message-card__icon {
    color: #f0a020;
    background: rgba(240, 160, 32, 0.14);
  }

  &.type-rebate .message-card__icon {
    color: #d03050;
    background: rgba(208, 48, 80, 0.1);
  }

  &.type-agent .message-card__icon {
    color: var(--bomaos-color-primary);
    background: var(--bomaos-color-2);
  }

  &.type-register .message-card__icon {
    color: #2080f0;
    background: rgba(32, 128, 240, 0.1);
  }

  &.type-security .message-card__icon {
    color: #7c4dff;
    background: rgba(124, 77, 255, 0.1);
  }

  &.type-api .message-card__icon {
    color: #13a8a8;
    background: rgba(19, 168, 168, 0.1);
  }

  &.type-product .message-card__icon {
    color: #eb2f96;
    background: rgba(235, 47, 150, 0.1);
  }

  &.type-follow .message-card__icon {
    color: #ff4d8d;
    background: rgba(255, 77, 141, 0.1);
  }

  &.type-system .message-card__icon {
    color: #8a8f99;
    background: rgba(138, 143, 153, 0.12);
  }
}

.message-card__head {
  display: flex;
  align-items: center;
  gap: 12px;
}

.message-card__icon {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 42px;
  height: 42px;
  border-radius: 13px;
  font-size: 19px;
}

.message-card__head-main {
  flex: 1;
  min-width: 0;
}

.message-card__title-row {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.message-card__title {
  flex: 1;
  min-width: 0;
  margin: 0;
  overflow: hidden;
  color: var(--bomaos-text-color);
  font-size: 15px;
  font-weight: 600;
  line-height: 1.4;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.message-card__unread-dot {
  flex: none;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--bomaos-color-primary);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--bomaos-color-primary) 18%, transparent);
}

.message-card__meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 7px;
  margin-top: 5px;
}

.message-card__type {
  padding: 1px 7px;
  border-radius: 5px;
  background: var(--bomaos-color-2);
  color: var(--bomaos-color-primary);
  font-size: 11px;
  line-height: 1.5;
}

.message-card__time {
  color: var(--bomaos-text-color-3);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}

.message-card__content {
  margin: 11px 0 0 54px;
  color: var(--bomaos-text-color-2);
  font-size: 13px;
  line-height: 1.75;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
  overflow: hidden;

  &.is-expanded {
    display: block;
    overflow: visible;
  }
}

.message-card__expand {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  margin: 6px 0 0 54px;
  padding: 0;
  border: 0;
  background: none;
  color: var(--bomaos-color-primary);
  font-family: inherit;
  font-size: 12px;
  cursor: pointer;
}

.message-card__footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin: 11px 0 0 54px;
  padding-top: 10px;
  border-top: var(--bomaos-border-color);
}

.message-card__actions {
  display: flex;
  align-items: center;
  gap: 7px;
  flex-wrap: wrap;
}

.message-action {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  height: 30px;
  padding: 0 11px;
  border: 0;
  border-radius: 999px;
  font-family: inherit;
  font-size: 12px;
  font-weight: 500;
  line-height: 1;
  cursor: pointer;
  transition: opacity 0.18s ease, background-color 0.18s ease;

  &:active {
    opacity: 0.82;
  }
}

.message-action--delete {
  padding: 0 4px;
  background: transparent;
  color: var(--bomaos-text-color-3);

  &:hover {
    color: #d03050;
  }
}

.message-action--ghost {
  border: 1px solid var(--bomaos-border-color);
  background: var(--bomaos-background-color);
  color: var(--bomaos-text-color-2);
}

.message-action--primary {
  background: var(--bomaos-color-primary);
  color: #fff;
}

.message-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 360px;
  padding: 30px;
  border: var(--bomaos-border-color);
  border-radius: 16px;
  background: var(--bomaos-background-color);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.03);
  color: var(--bomaos-text-color-3);
  font-size: 13px;
}

.message-empty__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 54px;
  height: 54px;
  margin-bottom: 10px;
  border-radius: 16px;
  background: var(--bomaos-gray-1);
  color: var(--bomaos-gray-6);
}

.message-empty__text {
  margin: 0;
}

.message-pagination {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 14px;
  border: var(--bomaos-border-color);
  border-radius: 14px;
  background: var(--bomaos-background-color);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.03);
}

.message-pagination__total {
  color: var(--bomaos-text-color-2);
  font-size: 12px;
}
</style>