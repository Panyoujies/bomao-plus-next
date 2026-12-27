<script setup lang="ts">
import type {Product} from "~/api/product/product/model";
import {getProduct} from "~/api/product/product";
import {getProductReviews} from "~/api/product/review";
import {useProductSkuSelection} from "~/composables/useProductSkuSelection";
import {getShippingTypeName, getShippingTypeTagType} from "~/utils/common-util";
import {
  CommentOutlined,
  CustomerServiceOutlined,
  InfoCircleOutlined,
  ReadOutlined,
  SafetyCertificateOutlined,
  ThunderboltOutlined
} from "@ant-design/icons-vue";
import {useSettingStore} from "~/store/useSettingStore";
import {useMemberStore} from "~/store/useMemberStore";
import {useFeatureSettings} from "~/composables/useFeatureSettings";

const token = useCookie("token");
const route = useRoute();
const requestURL = useRequestURL();

const settingStore = useSettingStore();
const productReviewEnabled = computed(
    () => Number(settingStore.setting?.enableProductReview ?? 1) === 1
);
const { features } = useFeatureSettings();
const memberStore = useMemberStore();
if (token.value) {
  memberStore.fetchMemberInfo();
}
const { info } = storeToRefs(memberStore);

const props = defineProps<{
  // 商品唯一链接
  uniqueLink: string;
}>();

// 商品
const product = ref<Product>({});
const {
  activeSku,
  displayImage,
  specGroups,
  hasSpecs,
  selectValue,
  isValueSelected,
  isValueDisabled,
  applySku,
  initialize: initializeSku
} = useProductSkuSelection(product);
const category = computed(() => activeSku.value);
const unitPrice = ref<number>(0);

const syncUnitPrice = () => {
  const raw = activeSku.value?.price ?? product.value.price ?? 0;
  const value = Number(raw);
  unitPrice.value = Number.isFinite(value) ? value : 0;
};

const inviteUrl = computed(() => {
  const sid = info.value?.sid;
  if (!sid) return '';
  const url = new URL(route.fullPath, requestURL.origin);
  url.searchParams.set('sid', sid);
  return url.toString();
});

const estimatedRebate = computed(() =>
  unitPrice.value * (Number(info.value?.rebatePercentage ?? 0) / 100)
);

const showInviteRebate = computed(
  () => !!token.value && !!info.value && features.value.inviteRebate
);

const showSharePopup = ref(false);

const shareUrl = computed(() => {
  try {
    return new URL(route.fullPath, requestURL.origin).toString();
  } catch {
    return requestURL.origin + route.fullPath;
  }
});

const onCopyUrl = (value: string) => {
  if (!value) {
    showNotify({type: 'warning', message: '分享链接尚未加载完成'});
    return;
  }
  if (!navigator.clipboard) {
    showNotify({type: 'warning', message: '当前浏览器不支持复制，请手动复制'});
    return;
  }
  navigator.clipboard.writeText(value)
      .then(() => showNotify({type: 'success', message: '复制成功'}))
      .catch(() => showNotify({type: 'warning', message: '复制失败'}));
};

/**
 * 公告详情
 */
const showPlacardDialog = ref<boolean>(false);
const openPlacardDialog = () => {
  showPlacardDialog.value = true
}

/* 记录已读，同一商品 30 天内不再自动弹出公告 */
const placardCookieName = (productId?: number) => `placard_ack_${productId}`;
const hasAcknowledgedPlacard = (productId?: number) => {
  if (!productId || process.server) return false;
  return document.cookie
      .split('; ')
      .some((item) => item.startsWith(`${placardCookieName(productId)}=1`));
};
const acknowledgePlacard = () => {
  const productId = product.value.productId;
  if (!productId || process.server) return;
  document.cookie = `${placardCookieName(productId)}=1; path=/; max-age=${60 * 60 * 24 * 30}; SameSite=Lax`;
};
let placardTimer: ReturnType<typeof setTimeout> | null = null;
onBeforeUnmount(() => {
  if (placardTimer) {
    clearTimeout(placardTimer);
    placardTimer = null;
  }
});

/**
 * 查询商品
 * useAsyncData 会把请求异常放到 error 中，不会 reject，必须显式读取
 */
const {data: productData, error: productError} = await useAsyncData(
    `read_product_${props.uniqueLink}`,
    () => getProduct(props.uniqueLink),
    {server: true, lazy: false, default: () => null}
)

product.value = (productData.value ?? {}) as Product;

if (product.value.productId) {
  const skuParam = route.query.sku;
  const requestedSku = Array.isArray(skuParam) ? skuParam[0] : skuParam;
  initializeSku(requestedSku);
  syncUnitPrice();

  /**
   * 是否打开公告
   */
  if (product.value.isPlacard === 1 && !hasAcknowledgedPlacard(product.value.productId)) {
    placardTimer = setTimeout(() => {
      showPlacardDialog.value = true;
      placardTimer = null;
    }, 500)
  }
}

watch(activeSku, () => {
  syncUnitPrice();
});

/**
 * 评论首页数据由父组件 SSR 获取，评论组件只负责后续加载更多。
 */
const {data: productReviewSummary} = await useAsyncData(
    `product_reviews_${product.value.productId ?? 0}`,
    () => {
      if (!product.value.productId || !productReviewEnabled.value) {
        return Promise.resolve(null);
      }
      return getProductReviews({
        productId: product.value.productId,
        page: 1,
        limit: 5
      });
    },
    {server: true, lazy: false, default: () => null}
);

/**
 * 把当前规格同步到地址栏，刷新/分享链接后 SSR 能直接选中对应规格
 */
function updateSkuQuery(skuId?: number) {
  if (skuId == null) {
    return;
  }
  const sku = String(skuId);
  const currentParam = route.query.sku;
  const currentSku = Array.isArray(currentParam) ? currentParam[0] : currentParam;
  if (String(currentSku ?? '') === sku) {
    return;
  }
  navigateTo({
    path: route.path,
    query: {...route.query, sku},
    hash: route.hash
  }, {replace: true});
}

/** 点击规格值 */
const onSelectSpecValue = (groupId: number, valueId: number) => {
  if (!selectValue(groupId, valueId)) {
    return;
  }
  if (activeSku.value) {
    updateSkuQuery(activeSku.value.skuId);
  }
};

// 浏览器前进/后退或手动修改 ?sku= 时同步选中规格
watch(() => route.query.sku, (value) => {
  const sku = Array.isArray(value) ? value[0] : value;
  if (!sku) {
    return;
  }
  const nextSku = (product.value.skuList ?? []).find(
      (item) =>
          String(item.skuId) === String(sku) ||
          String(item.legacyCategoryId ?? '') === String(sku)
  );
  if (!nextSku || nextSku.skuId === activeSku.value?.skuId) {
    return;
  }
  applySku(nextSku);
});

/** 当前 SKU / 商品的发货方式 */
const shippingType = computed(() =>
    hasSpecs.value ? activeSku.value?.shippingType : product.value.shippingType
);
const shippingName = computed(() => getShippingTypeName(shippingType.value));
const shippingTagType = computed(() => getShippingTypeTagType(shippingType.value));

/** 当前 SKU / 商品的库存 */
const stockCount = computed(() =>
    hasSpecs.value ? activeSku.value?.unusedCount : product.value.unusedCount
);
const stockDisplay = computed(() => {
  const stock = stockCount.value;
  if (stock === undefined || stock === null) {
    return '—';
  }
  return stock > 0 ? stock : '不足';
});

/** 最低起购数量 */
const minBuy = computed(() =>
    hasSpecs.value ? activeSku.value?.minPurchaseQuantity : product.value.minPurchaseQuantity
);

/** 销量 */
const salesVolume = computed(() => Number(product.value.salesVolume ?? 0));

const confirmPath = computed(() => {
  const base = `/order/confirm/${encodeURIComponent(props.uniqueLink)}`;
  const skuId = activeSku.value?.skuId;
  return skuId ? `${base}?sku=${encodeURIComponent(String(skuId))}` : base;
});

// 离开商品详情前让底部提交栏向下收回到屏幕外
const retractSubmitBar = () => {
  if (!import.meta.client) return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  const bar = document.querySelector<HTMLElement>('.mobile-submit-bar:not(.is-retracting)');
  if (!bar) return;
  const ghost = bar.cloneNode(true) as HTMLElement;
  ghost.classList.add('is-retracting');
  ghost.setAttribute('aria-hidden', 'true');
  document.body.appendChild(ghost);
  bar.style.opacity = '0';
  bar.style.pointerEvents = 'none';
  window.setTimeout(() => {
    ghost.remove();
    if (bar.isConnected) {
      bar.style.opacity = '';
      bar.style.pointerEvents = '';
    }
  }, 360);
};

const goConfirm = () => {
  retractSubmitBar();
  if (!token.value) {
    return navigateTo({path: '/login', query: {from: confirmPath.value}});
  }
  return navigateTo(confirmPath.value);
};

/**
 * SEO / GEO 统一输出
 * 商品不存在或未上架返回 404；接口故障返回 503，避免临时故障导致商品被误删收录
 */
const productErrorStatus = (productError.value as unknown as { statusCode?: number } | null)?.statusCode;
const httpStatus = product.value.productId
    ? (product.value.status === 1 ? 200 : 404)
    : (productErrorStatus === 404 ? 404 : 503);

useProductSeo({product, sku: category, httpStatus});
</script>

<template>
  <div class="mobile-product-page">
    <div v-if="product && product.status === 1" class="container" style="min-height: calc(100vh - 431px); margin: 15px">
      <n-card
          :bordered="false"
          :segmented="{
                  content: hasSpecs,
                  footer: 'soft'
                }"
          style="height: 100%"
          :header-style="{padding: '0px', fontSize: 'inherit'}"
          :content-style="hasSpecs ? {padding: '20px'} : {padding: '0px'}"
      >
        <template #header>
          <div class="m-product-body">
            <div class="m-product-cover">
              <n-image
                  :key="displayImage"
                  width="100%"
                  height="100%"
                  :src="displayImage"
                  :alt="product.name"
                  object-fit="cover"
                  class="m-product-cover__image"
              />
            </div>
            <div class="m-product-info">
              <div class="m-product-tags">
                <n-tag v-if="product.classifyName" size="small" :bordered="false">
                  {{ product.classifyName }}
                </n-tag>
                <n-tag
                    v-if="shippingName !== '未知'"
                    size="small"
                    :bordered="false"
                    :type="shippingTagType"
                >
                  {{ shippingName }}
                </n-tag>
                <n-tag
                    v-if="stockCount !== undefined && stockCount > 0 && stockCount <= 5"
                    size="small"
                    :bordered="false"
                    type="warning"
                >
                  仅剩 {{ stockCount }} 件
                </n-tag>
                <n-tag
                    v-if="product.isPlacard === 1"
                    size="small"
                    :bordered="false"
                    type="error"
                    style="cursor: pointer"
                    @click="openPlacardDialog"
                >
                  公告
                </n-tag>
              </div>
              <h1 class="m-product-name">{{ product.name }}</h1>
              <p class="m-product-desc">
                <n-ellipsis :line-clamp="2" :tooltip="false">
                  {{ product.description }}
                </n-ellipsis>
              </p>
              <div class="m-product-price-row">
                <div class="m-product-price">
                  <span>¥</span>{{ unitPrice.toFixed(2) }}
                </div>
                <div class="m-product-stats">
                  <span><strong>{{ stockDisplay }}</strong> 库存</span>
                  <span v-if="salesVolume > 0"><strong>{{ salesVolume }}</strong> 已售</span>
                  <span><strong>{{ minBuy ?? 1 }}</strong> 起购</span>
                </div>
              </div>
            </div>
          </div>
        </template>
        <template v-if="hasSpecs">
          <div class="sku-spec-groups">
            <div v-for="group in specGroups" :key="group.groupId" class="sku-spec-group">
              <div class="sku-spec-label">{{ group.name }}</div>
              <div class="sku-spec-values">
                <div
                    v-for="value in group.values"
                    :key="value.valueId"
                    class="sku-spec-value"
                >
                  <common-check-item
                      :checked="isValueSelected(group.groupId, value.valueId)"
                      :disabled="isValueDisabled(group.groupId, value.valueId)"
                      :on-toggle="() => onSelectSpecValue(group.groupId, value.valueId)"
                      style="padding: 8px 10px;"
                  >
                    <div class="sku-spec-value__content">
                      <n-image
                          v-if="value.image"
                          width="20"
                          height="20"
                          object-fit="contain"
                          :src="value.image"
                          :alt="value.value"
                          :preview-disabled="true"
                      />
                      <span class="sku-spec-value__text">{{ value.value }}</span>
                    </div>
                  </common-check-item>
                </div>
              </div>
            </div>
          </div>
        </template>
        <template #action>
          <div class="m-product-action">
            <div class="m-product-trust">
              <span v-if="shippingName !== '未知'">
                <thunderbolt-outlined />
                {{ shippingName }}
              </span>
              <span>
                <safety-certificate-outlined />
                售后保障
              </span>
              <span>
                <customer-service-outlined />
                人工客服
              </span>
            </div>
            <button
                type="button"
                class="m-product-share-btn"
                @click="showSharePopup = true"
            >
              <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor"
                   stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <circle cx="18" cy="5" r="2.5"/>
                <circle cx="6" cy="12" r="2.5"/>
                <circle cx="18" cy="19" r="2.5"/>
                <path d="m8.2 10.8 7.6-4.4M8.2 13.2l7.6 4.4"/>
              </svg>
              <span>{{ showInviteRebate ? '分享返利' : '分享' }}</span>
            </button>
          </div>
        </template>
      </n-card>
      <n-card
          class="mobile-detail-card"
          :bordered="false"
          :segmented="{
                  content: true,
                  footer: 'soft'
                }"
          style="height: 100%; margin-top: 15px"
          :header-style="{padding: '0px', fontSize: 'inherit'}"
          :content-style="{padding: '20px', minHeight: '410px'}"
      >
        <template #header>
          <div class="m-section-head">
            <div class="m-section-head__title">
              <span class="m-section-head__icon">
                <read-outlined />
              </span>
              <h2 class="section-title">商品详情</h2>
            </div>
            <span class="m-section-head__hint">请详细阅读</span>
          </div>
        </template>
        <div class="detail-tip">
          <info-circle-outlined />
          <span>下单前请仔细阅读商品说明，购买即视为认可商品描述。</span>
        </div>
        <common-view-md :content="product.details as string" demote-h1 />
      </n-card>
      <n-card
          v-if="productReviewEnabled"
          class="mobile-detail-card"
          :bordered="false"
          :segmented="{
                  content: true,
                  footer: 'soft'
                }"
          style="height: 100%; margin-top: 15px"
          :header-style="{padding: '0px', fontSize: 'inherit'}"
          :content-style="{padding: '20px'}"
      >
        <template #header>
          <div class="m-section-head">
            <div class="m-section-head__title">
              <span class="m-section-head__icon">
                <comment-outlined />
              </span>
              <h2 class="section-title">用户评论</h2>
            </div>
          </div>
        </template>
        <common-product-reviews
            :product-id="product.productId"
            :initial-summary="productReviewSummary"
            compact
        />
      </n-card>
      <common-product-recommendations
          v-if="product.productId"
          :product-id="product.productId"
          :classify-id="product.classifyId"
          compact
          style="margin-top: 15px"
      />
    </div>
    <div v-else class="container" style=" margin: 15px">
      <n-card
          :bordered="false"
          :segmented="{
                  content: true,
                  footer: 'soft'
                }"
          style="height: 100%; min-height: calc(100vh - 431px);"
          :header-style="{padding: '0px', fontSize: 'inherit'}"
          :content-style="{padding: '20px', display: 'flex', alignItems: 'center', justifyContent: 'center'}"
      >
        <div class="error">
          <n-result status="404" title="未找到商品" description="当前商品未上架呦 (๑•́ ₃ •̀๑)">
            <template #footer>
              <n-button @click="navigateTo('/')">回到首页</n-button>
            </template>
          </n-result>
        </div>
      </n-card>
    </div>
    <mobile-product-placard-dialog v-model:visible="showPlacardDialog" :product="product" @done="acknowledgePlacard"/>
    <van-popup
        teleport="body"
        v-model:show="showSharePopup"
        position="bottom"
        round
        closeable
        safe-area-inset-bottom
        class="product-share-popup"
        :style="{ backgroundColor: 'var(--bomaos-background-color)' }"
    >
      <div class="product-share-sheet">
        <div class="product-share-sheet__head">
          <h3>{{ showInviteRebate ? '分享返利' : '分享商品' }}</h3>
          <p>{{ showInviteRebate ? '好友通过你的推广链接下单，你可获得相应返利' : '分享商品链接给好友' }}</p>
        </div>
        <div class="product-share-sheet__body">
          <div class="product-share-qr">
            <div class="product-share-qr__code">
              <n-qr-code
                  v-if="shareUrl"
                  :value="shareUrl"
                  :size="116"
                  :padding="6"
              />
            </div>
            <span>扫码打开商品</span>
          </div>

          <div class="product-share-section">
            <div class="product-share-section__title">商品链接</div>
            <div class="product-share-link-row">
              <input
                  class="product-share-link-input"
                  :value="shareUrl"
                  readonly
                  disabled
                  aria-label="商品链接"
              />
              <button
                  type="button"
                  class="product-share-copy-btn"
                  @click="onCopyUrl(shareUrl)"
              >
                复制链接
              </button>
            </div>
          </div>

          <div v-if="showInviteRebate" class="product-share-section is-rebate">
            <div class="product-share-section__head">
              <span class="product-share-section__title">推广链接</span>
              <span class="product-share-income">
                预估收入: ¥ {{ estimatedRebate.toFixed(2) }}
              </span>
            </div>
            <div class="product-share-link-row">
              <input
                  class="product-share-link-input"
                  :value="inviteUrl"
                  readonly
                  disabled
                  aria-label="推广链接"
              />
              <button
                  type="button"
                  class="product-share-copy-btn is-primary"
                  @click="onCopyUrl(inviteUrl)"
              >
                复制链接
              </button>
            </div>
          </div>
        </div>
      </div>
    </van-popup>
    <mobile-common-submit-bar
        v-if="product && product.status === 1"
        :price="unitPrice"
        :button-text="token ? '提交订单' : '请先登录'"
        @click="goConfirm"
    />
  </div>
</template>

<style scoped lang="less">
:deep(.ant-card-head-title) {
  white-space: normal;
}

.section-title {
  margin: 0;
  font-size: 18px;
  font-weight: 500;
  line-height: 1.5;
}

/* 商品头部 */
.m-product-body {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 14px;
  background: var(--bomaos-background-color);
}

.m-product-cover {
  flex: 0 0 108px;
  width: 108px;
  height: 108px;
  aspect-ratio: 1 / 1;
  overflow: hidden;
  border-radius: 12px;
  background: var(--bomaos-gray-1);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);

  :deep(.n-image) {
    display: block;
    width: 100%;
    height: 100%;
  }

  :deep(.n-image img) {
    display: block;
    width: 100%;
    height: 100%;
    border-radius: 0;
    object-fit: cover;
  }
}

.m-product-info {
  flex: 1;
  min-width: 0;
}

.m-product-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin-bottom: 6px;
}

.m-product-name {
  margin: 0;
  color: var(--bomaos-color-dark);
  font-size: 18px;
  font-weight: 700;
  line-height: 1.4;
  word-break: break-word;
}

.m-product-desc {
  margin: 5px 0 0;
  color: var(--bomaos-text-color-2);
  font-size: 12px;
  line-height: 1.55;
}

.m-product-price-row {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 6px 10px;
  margin-top: 10px;
}

.m-product-price {
  color: #d03050;
  font-size: 26px;
  font-weight: 700;
  line-height: 1;
  font-variant-numeric: tabular-nums;

  span {
    margin-right: 1px;
    font-size: 14px;
  }
}

.m-product-stats {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 10px;
  color: var(--bomaos-text-color-2);
  font-size: 11px;

  strong {
    color: var(--bomaos-color-dark);
    font-size: 13px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }
}

.m-product-action {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px 10px;
  flex-wrap: wrap;
}

.m-product-trust {
  display: flex;
  flex: 1 1 auto;
  flex-wrap: wrap;
  gap: 5px;
  justify-content: flex-start;

  span {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    padding: 3px 7px;
    border-radius: 999px;
    background: var(--bomaos-color-2);
    color: var(--bomaos-color-primary);
    font-size: 10px;
    line-height: 1.4;
    white-space: nowrap;
  }

  .anticon {
    font-size: 10px;
    padding: 0;
  }
}

.m-product-share-btn {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  gap: 4px;
  height: 30px;
  padding: 0 11px;
  border: 1px solid var(--bomaos-color-primary-border);
  border-radius: 999px;
  background: var(--bomaos-color-2);
  color: var(--bomaos-color-primary);
  font-family: inherit;
  font-size: 11px;
  font-weight: 600;
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;

  &:active {
    opacity: 0.82;
  }
}

/* 分享弹窗 */
.product-share-sheet {
  box-sizing: border-box;
  padding: 16px 18px calc(20px + env(safe-area-inset-bottom));
  background: var(--bomaos-background-color);
  color: var(--bomaos-text-color);
}

.product-share-sheet__head {
  padding-right: 36px;

  h3 {
    margin: 0;
    color: var(--bomaos-color-dark);
    font-size: 17px;
    font-weight: 700;
    line-height: 1.35;
  }

  p {
    margin: 5px 0 0;
    color: var(--bomaos-text-color-2);
    font-size: 12px;
    line-height: 1.55;
  }
}

.product-share-sheet__body {
  margin-top: 14px;
}

.product-share-qr {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  margin-bottom: 14px;
  color: var(--bomaos-text-color-2);
  font-size: 11px;

  :deep(.n-qr-code) {
    display: block;
  }
}

.product-share-qr__code {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 8px;
  border: var(--bomaos-border-color);
  border-radius: 14px;
  background: #fff;
}

.product-share-section {
  padding: 11px;
  border: var(--bomaos-border-color);
  border-radius: 14px;
  background: var(--bomaos-gray-1);

  & + & {
    margin-top: 10px;
  }

  &.is-rebate {
    border-color: color-mix(in srgb, var(--bomaos-color-primary) 24%, transparent);
    background: linear-gradient(
      135deg,
      color-mix(in srgb, var(--bomaos-color-primary) 8%, var(--bomaos-background-color)),
      var(--bomaos-background-color)
    );
  }
}

.product-share-section__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 3px 8px;
}

.product-share-section__title {
  color: var(--bomaos-color-dark);
  font-size: 12px;
  font-weight: 600;
  line-height: 1.4;
}

.product-share-section__head + .product-share-link-row {
  margin-top: 7px;
}

.product-share-income {
  background: linear-gradient(
    90deg,
    #A0CFFF,
    var(--bomaos-color-primary) 25%,
    #A0CFFF 50%,
    var(--bomaos-color-primary) 75%,
    #A0CFFF
  );
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  font-weight: 600;
  line-height: 1.4;
  white-space: nowrap;
}

.product-share-link-row {
  display: flex;
  align-items: stretch;
  gap: 7px;
  margin-top: 7px;
}

.product-share-link-input {
  flex: 1;
  min-width: 0;
  width: 0;
  height: 36px;
  padding: 0 9px;
  border: var(--bomaos-border-color);
  border-radius: 10px;
  outline: none;
  background: var(--bomaos-background-color);
  color: var(--bomaos-text-color-2);
  font-family: inherit;
  font-size: 11px;
  line-height: 36px;
  text-overflow: ellipsis;
}

.product-share-copy-btn {
  flex: none;
  height: 36px;
  padding: 0 12px;
  border: 0;
  border-radius: 10px;
  background: var(--bomaos-color-primary);
  color: #fff;
  font-family: inherit;
  font-size: 12px;
  font-weight: 600;
  line-height: 36px;
  white-space: nowrap;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;

  &:active {
    opacity: 0.85;
  }
}

:deep(.product-share-popup) {
  overflow: hidden;
  border-radius: 18px 18px 0 0 !important;
}

/* 详情区 */
.m-section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 12px 15px;
}

.m-section-head__title {
  display: flex;
  align-items: center;
  gap: 8px;
}

.m-section-head__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border-radius: 8px;
  background: var(--bomaos-color-2);
  color: var(--bomaos-color-primary);
  font-size: 14px;
}

.m-section-head__hint {
  color: var(--bomaos-text-color-2);
  font-size: 12px;
}

.detail-tip {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin-bottom: 14px;
  padding: 10px 12px;
  border-radius: 6px;
  background: var(--bomaos-surface-soft);
  color: var(--bomaos-text-color-2);
  font-size: 12px;
  line-height: 1.6;

  .anticon {
    margin-top: 2px;
    color: var(--bomaos-color-primary);
  }
}

.mobile-detail-card {
  :deep(.markdown-body) {
    color: var(--bomaos-text-color);
    font-size: 15px;
    line-height: 1.85;
    word-break: break-word;

    p {
      margin: 10px 0;
    }

    h1,
    h2,
    h3,
    h4,
    h5,
    h6 {
      color: var(--bomaos-color-dark);
    }

    h2 {
      margin: 24px 0 12px;
      font-size: 18px;
      line-height: 1.5;
    }

    h3 {
      margin: 20px 0 10px;
      font-size: 16px;
    }

    img {
      display: block;
      max-width: 100%;
      margin: 14px auto;
      border-radius: 8px;
    }

    blockquote {
      margin: 14px 0;
    }

    :not(pre) > code {
      padding: 2px 6px;
      border-radius: 4px;
      background: var(--bomaos-color-2);
      color: var(--bomaos-color-primary-text);
    }
  }
}

.nav-item {
  position: relative;
  display: flex;
  align-items: center;
  padding: 10px 20px;
  color: var(--bomaos-color-dark);
  border-bottom: var(--bomaos-border-color);

  &:nth-last-child(1) {
    border-bottom: 0px solid transparent;
  }

  &:hover {
    background-color: #f5f5f561;
  }

  &.active {
    background-color: #f5f5f561;
    color: var(--bomaos-color-primary); /* 激活项的样式 */

    &:before {
      transition: top 0.3s ease-in-out;
      position: absolute;
      left: 1px;
      top: 50%;
      transform: translate(-50%, -50%);
      height: 50%;
      border-inline-start: 3px solid var(--bomaos-color-primary);
      border-radius: 999px;
      content: " ";
    }
  }

  &.disabled {
    pointer-events: none; /* 禁止点击 */
  }

  .cover {
    width: 25px;
    display: flex;
    align-items: center;
  }

  .nav-cell__title {
    display: flex;
    align-items: center;
    justify-content: space-between;
    width: 100%;
  }
}

.latest-activity-card__badge {
  position: absolute;
  right: -3.5px;
  top: -4px;
  height: 26px;
  background: linear-gradient(to right, rgb(255 59 59) 0%, rgba(255, 103, 128, 0.88) 100%);
  border-radius: 0 5px 0 5px;
  font-weight: 500;
  font-size: 12px;
  color: var(--bomaos-white);
  text-align: center;
  box-sizing: border-box;
  padding: 4px 10px;
  display: flex;
  align-items: center;
  z-index: 2;

  &:before {
    content: "";
    width: 14px;
    height: 26px;
    position: absolute;
    background-size: auto 100%;
    top: 0;
    left: -8px;
    background-image: url(https://cloudcache.tencent-cloud.cn/qcloud/ui/activity-v2/build/LatestActivity/images/badge-corner.svg);
  }
}


/* 深色主题下分类/价格项：去掉浅灰选中底，改为品牌色薄底 + 提亮文字 */
html.van-theme-dark .nav-item {
  &:hover {
    background-color: rgba(255, 255, 255, 0.06);
  }

  &.active {
    background-color: rgba(64, 158, 255, 0.18);
    background-color: color-mix(in srgb, var(--bomaos-color-primary) 18%, transparent);
    color: #f7b1b1;
    color: color-mix(in srgb, var(--bomaos-color-primary) 60%, #ffffff);
  }
}

.sku-spec-groups {
  display: flex;
  flex-direction: column;
  gap: 14px;
  width: 100%;
}

.sku-spec-label {
  margin-bottom: 8px;
  font-size: 13px;
  color: var(--van-text-color-2);
}

.sku-spec-group {
  width: 100%;
}

/* 规格值按内容自适应宽度，排不下时自动换行，避免固定三列挤压长标题 */
.sku-spec-values {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.sku-spec-value {
  flex: 0 0 auto;
  min-width: 82px;
  max-width: 100%;
}

.sku-spec-value__content {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 6px;
  text-align: center;
}

.sku-spec-value__text {
  min-width: 0;
  font-size: 15px;
  line-height: 1.4;
  overflow-wrap: anywhere;
}

.mobile-product-page {
  :deep(.n-card__action) {
    padding: 12px 14px !important;
  }

  :deep(.n-card) {
    overflow: hidden;
    border-radius: 16px;
    background-color: var(--bomaos-background-color);
    box-shadow: 0 2px 10px rgba(0, 0, 0, 0.03);
  }

  :deep(.n-card__action) {
    background-color: var(--bomaos-background-color) !important;
    border-top: var(--bomaos-border-color);
  }
}
</style>
