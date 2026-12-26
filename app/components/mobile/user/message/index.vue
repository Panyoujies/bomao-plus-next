<script setup lang="ts">
import dayjs from "dayjs";
import {showConfirmDialog, showNotify} from "vant";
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

const activeTab = ref<'all' | 'unread'>(normalizeTab(route.query.tab));
const messageTabsRef = ref<HTMLElement | null>(null);
const messageTabsIndicatorRef = ref<HTMLElement | null>(null);
const { ready: messageTabsIndicatorReady } = useJellyIndicator(
    messageTabsRef,
    messageTabsIndicatorRef,
    () => (activeTab.value === 'unread' ? 1 : 0),
    { buttonSelector: '.message-tab' }
);
const currentPage = ref<number>(1);
const list = ref<MemberMessage[]>([]);
const total = ref<number>(0);
const loading = ref<boolean>(false);
const loadingMore = ref<boolean>(false);
const expandedIds = ref<Set<number>>(new Set());
// 切换标签加载完成后递增，触发内容区切换动画
const panelKey = ref(0);

const {data: initialData} = await useAsyncData(
    `member_messages_mobile_${activeTab.value}`,
    async () => {
      const [pageData, unread] = await Promise.all([
        pageMemberMessages({
          page: 1,
          limit: pageSize,
          ...(activeTab.value === 'unread' ? {isRead: 0} : {})
        }),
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

const hasMore = computed(() => list.value.length < total.value);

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
    case 'follow':
      return '关注通知';
    default:
      return '系统通知';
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
    case 'follow':
      return UserAddOutlined;
    default:
      return BellOutlined;
  }
};

const formatTime = (value?: string) =>
    value ? dayjs(value).format('YYYY-MM-DD HH:mm') : '';

const isLongContent = (content?: string) => {
  const text = content ?? '';
  return text.length > 100 || text.split('\n').length > 3;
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

const syncQuery = (tab: 'all' | 'unread') => {
  router.replace({
    path: route.path,
    query: tab === 'unread' ? {tab: 'unread'} : {}
  });
};

const loadFirstPage = async (tab: 'all' | 'unread') => {
  loading.value = true;
  try {
    const data = await pageMemberMessages({
      page: 1,
      limit: pageSize,
      ...(tab === 'unread' ? {isRead: 0} : {})
    });
    list.value = data.list ?? [];
    total.value = data.count ?? 0;
    currentPage.value = 1;
  } catch (e: any) {
    showNotify({type: 'danger', message: e?.message || '消息加载失败'});
  } finally {
    loading.value = false;
  }
};

const onTabChange = async (tab: 'all' | 'unread') => {
  if (tab === activeTab.value) {
    return;
  }
  activeTab.value = tab;
  syncQuery(tab);
  await loadFirstPage(tab);
  panelKey.value += 1;
};

watch(
    () => route.query.tab,
    async (value) => {
      const tab = normalizeTab(value);
      if (tab === activeTab.value) {
        return;
      }
      activeTab.value = tab;
      await loadFirstPage(tab);
      panelKey.value += 1;
    }
);

// SSE 收到新消息事件后刷新当前列表
watch(messageVersion, async () => {
  await loadFirstPage(activeTab.value);
});

const loadMore = async () => {
  if (loadingMore.value || !hasMore.value) {
    return;
  }
  loadingMore.value = true;
  try {
    const nextPage = currentPage.value + 1;
    const data = await pageMemberMessages({
      page: nextPage,
      limit: pageSize,
      ...(activeTab.value === 'unread' ? {isRead: 0} : {})
    });
    list.value = [...list.value, ...(data.list ?? [])];
    total.value = data.count ?? total.value;
    currentPage.value = nextPage;
  } catch (e: any) {
    showNotify({type: 'danger', message: e?.message || '消息加载失败'});
  } finally {
    loadingMore.value = false;
  }
};

const markRead = async (item: MemberMessage) => {
  if (item.isRead === 1) {
    return;
  }
  try {
    await markMessagesRead([item.id]);
    item.isRead = 1;
    setUnreadCount(Math.max(0, unreadCount.value - 1));
    if (activeTab.value === 'unread') {
      list.value = list.value.filter((row) => row.id !== item.id);
      total.value = Math.max(0, total.value - 1);
      await refreshUnreadCount();
    }
  } catch (e: any) {
    showNotify({type: 'danger', message: e?.message || '操作失败'});
  }
};

const readAll = async () => {
  if (unreadCount.value === 0) {
    return;
  }
  try {
    await markAllMessagesRead();
    clearUnread();
    showNotify({type: 'success', message: '全部消息已读'});
    await loadFirstPage(activeTab.value);
  } catch (e: any) {
    showNotify({type: 'danger', message: e?.message || '操作失败'});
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
  showConfirmDialog({
    title: '删除消息',
    message: '确定要删除这条消息吗？',
    confirmButtonText: '删除',
    cancelButtonText: '取消'
  })
    .then(async () => {
      try {
        await removeMemberMessage(item.id);
        showNotify({type: 'success', message: '删除成功'});
        list.value = list.value.filter((row) => row.id !== item.id);
        total.value = Math.max(0, total.value - 1);
        await refreshUnreadCount();
      } catch (e: any) {
        showNotify({type: 'danger', message: e?.message || '删除失败'});
      }
    })
    .catch(() => {});
};
</script>

<template>
  <div class="mobile-message">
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
          全部
        </button>
        <button
            type="button"
            role="tab"
            class="message-tab"
            :class="{ 'is-active': activeTab === 'unread' }"
            :aria-selected="activeTab === 'unread'"
            @click="onTabChange('unread')"
        >
          未读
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

    <div class="message-body">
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

        <div v-if="hasMore" class="message-more">
          <button type="button" class="message-more__btn" :disabled="loadingMore" @click="loadMore">
            <span v-if="loadingMore" class="message-more__spinner" aria-hidden="true"/>
            {{ loadingMore ? '加载中...' : '加载更多' }}
          </button>
        </div>
      </n-spin>
    </div>
  </div>
</template>

<style scoped lang="less">
.mobile-message {
  background: var(--bomaos-back);
}

.message-toolbar {
  position: sticky;
  top: 0;
  z-index: 20;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 12px;
  border-bottom: 1px solid color-mix(in srgb, var(--bomaos-text-color) 9%, transparent);
  background: linear-gradient(
    180deg,
    color-mix(in srgb, var(--bomaos-background-color) 84%, transparent) 0%,
    color-mix(in srgb, var(--bomaos-background-color) 66%, transparent) 100%
  );
  -webkit-backdrop-filter: blur(18px) saturate(160%);
  backdrop-filter: blur(18px) saturate(160%);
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
  gap: 4px;
  height: 32px;
  padding: 0 14px;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: var(--bomaos-text-color-2);
  font-family: inherit;
  font-size: 13px;
  font-weight: 500;
  line-height: 1;
  cursor: pointer;
  transition: background-color 0.2s ease, color 0.2s ease, box-shadow 0.2s ease;
  -webkit-tap-highlight-color: transparent;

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
  gap: 4px;
  height: 32px;
  padding: 0 11px;
  border: 0;
  border-radius: 999px;
  background: var(--bomaos-color-2);
  color: var(--bomaos-color-primary);
  font-family: inherit;
  font-size: 12px;
  font-weight: 500;
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
  transition: opacity 0.2s ease;
  -webkit-tap-highlight-color: transparent;

  &:disabled {
    background: var(--bomaos-gray-2);
    color: var(--bomaos-text-color-3);
    opacity: 0.65;
  }
}

.message-body {
  padding: 12px 12px 20px;
}

.message-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.message-card {
  position: relative;
  overflow: hidden;
  padding: 14px;
  border: var(--bomaos-border-color);
  border-radius: 14px;
  background: var(--bomaos-background-color);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.03);

  &.is-unread {
    border-color: color-mix(in srgb, var(--bomaos-color-primary) 28%, transparent);
    background: color-mix(in srgb, var(--bomaos-color-primary) 4%, var(--bomaos-background-color));

    &::before {
      content: "";
      position: absolute;
      top: 14px;
      bottom: 14px;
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
  gap: 11px;
}

.message-card__icon {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: 12px;
  font-size: 18px;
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
  gap: 6px;
  margin-top: 5px;
}

.message-card__type {
  padding: 1px 6px;
  border-radius: 4px;
  background: var(--bomaos-color-2);
  color: var(--bomaos-color-primary);
  font-size: 10px;
  font-weight: 500;
  line-height: 1.6;
}

.message-card__time {
  color: var(--bomaos-text-color-3);
  font-size: 11px;
  line-height: 1.5;
}

.message-card__content {
  display: -webkit-box;
  margin-top: 10px;
  overflow: hidden;
  color: var(--bomaos-text-color-2);
  font-size: 13px;
  line-height: 1.7;
  overflow-wrap: break-word;
  white-space: pre-wrap;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;

  &.is-expanded {
    display: block;
    overflow: visible;
  }
}

.message-card__expand {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  margin-top: 5px;
  padding: 2px 0;
  border: 0;
  background: none;
  color: var(--bomaos-color-primary);
  font-family: inherit;
  font-size: 12px;
  line-height: 1.4;
  cursor: pointer;
}

.message-card__footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: 12px;
  padding-top: 10px;
  border-top: 1px dashed var(--bomaos-gray-4);
}

.message-card__actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 8px;
  margin-left: auto;
}

.message-action {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  height: 30px;
  padding: 0 11px;
  border: 1px solid transparent;
  border-radius: 999px;
  font-family: inherit;
  font-size: 12px;
  font-weight: 500;
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
  transition: opacity 0.15s ease, background-color 0.15s ease;
  -webkit-tap-highlight-color: transparent;

  &:active {
    opacity: 0.78;
  }
}

.message-action--delete {
  padding: 0 4px;
  border: 0;
  background: transparent;
  color: var(--bomaos-text-color-3);

  &:active {
    color: var(--bomaos-color-danger);
  }
}

.message-action--ghost {
  border-color: var(--bomaos-border-color);
  background: var(--bomaos-background-color);
  color: var(--bomaos-text-color-2);
}

.message-action--primary {
  background: var(--bomaos-color-primary);
  color: #fff;
  box-shadow: 0 3px 8px color-mix(in srgb, var(--bomaos-color-primary) 24%, transparent);
}

.message-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 56px 20px;
  border: var(--bomaos-border-color);
  border-radius: 14px;
  background: var(--bomaos-background-color);
}

.message-empty__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 64px;
  height: 64px;
  border-radius: 50%;
  background: var(--bomaos-color-2);
  color: var(--bomaos-color-primary);
}

.message-empty__text {
  margin-top: 12px;
  color: var(--bomaos-text-color-3);
  font-size: 13px;
}

.message-more {
  display: flex;
  justify-content: center;
  padding: 16px 0 4px;
}

.message-more__btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 36px;
  padding: 0 22px;
  border: var(--bomaos-border-color);
  border-radius: 999px;
  background: var(--bomaos-background-color);
  color: var(--bomaos-color-primary);
  font-family: inherit;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;

  &:disabled {
    opacity: 0.65;
  }
}

.message-more__spinner {
  width: 12px;
  height: 12px;
  border: 2px solid currentColor;
  border-right-color: transparent;
  border-radius: 50%;
  animation: message-spin 0.7s linear infinite;
}

@keyframes message-spin {
  to {
    transform: rotate(360deg);
  }
}

/* 深色模式下提亮分类图标，避免底色过暗 */
html.dark .message-card {
  &.type-order .message-card__icon {
    color: #63e2b7;
    background: rgba(99, 226, 183, 0.12);
  }

  &.type-recharge .message-card__icon {
    color: #f2c97d;
    background: rgba(242, 201, 125, 0.12);
  }

  &.type-rebate .message-card__icon {
    color: #f28b9e;
    background: rgba(242, 139, 158, 0.12);
  }

  &.type-agent .message-card__icon {
    color: #8ab4ff;
    background: rgba(138, 180, 255, 0.12);
  }

  &.type-register .message-card__icon {
    color: #70c0ff;
    background: rgba(112, 192, 255, 0.12);
  }

  &.type-security .message-card__icon {
    color: #b7a6ff;
    background: rgba(183, 166, 255, 0.12);
  }

  &.type-api .message-card__icon {
    color: #5cdbd3;
    background: rgba(92, 219, 211, 0.12);
  }

  &.type-product .message-card__icon {
    color: #ff85c0;
    background: rgba(255, 133, 192, 0.12);
  }

  &.type-follow .message-card__icon {
    color: #ff85c0;
    background: rgba(255, 133, 192, 0.12);
  }

  &.type-system .message-card__icon {
    color: #a9b7c6;
    background: rgba(169, 183, 198, 0.12);
  }
}
</style>
