<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { showLoadingToast, closeToast, showNotify } from 'vant';
import type { Product } from '~/api/product/product/model';
import { getProduct } from '~/api/product/product';
import type { CreateOrdersParam, PaymentResult } from '~/api/income/orders/model';
import { createOrder } from '~/api/income/orders';
import { listPayConfigs } from '~/api/settings/pay-config';
import type { PayConfig } from '~/api/settings/pay-config/model';
import { useProductSkuSelection } from '~/composables/useProductSkuSelection';
import { formatAmount, getNameAndColor, getPaymentName, getShippingTypeName, parseIdList } from '~/utils/common-util';
import { useMemberStore } from '~/store/useMemberStore';
import { useSettingStore } from '~/store/useSettingStore';
import type { StoreSetting } from '~/api/settings/store-setting/model';
import { useBalanceRechargePrompt } from '~/composables/useBalanceRechargePrompt';
import { isInsufficientBalanceError } from '~/utils/balance-payment';
import {
  getUsableCoupons,
  redeemCoupon,
  type MemberCouponItem
} from '~/api/coupon';
import {
  couponThresholdText,
  couponValueParts,
  formatCouponNumber
} from '~/utils/coupon';

type PriceConfig = [number, number];

const props = defineProps<{
  uniqueLink: string;
}>();

const route = useRoute();
const token = useCookie('token');
const settingStore = useSettingStore();
const setting = settingStore.setting || ({} as StoreSetting);
const memberStore = useMemberStore();
const { info } = storeToRefs(memberStore);
const { $isMobile, $isTablet } = useNuxtApp();
const { promptRecharge } = useBalanceRechargePrompt();

useHead(() => ({
  title: '确认订单 - ' + (setting.websiteName ?? ''),
  meta: [
    { name: 'robots', content: 'noindex, nofollow' }
  ]
}));

if (token.value) {
  await memberStore.fetchMemberInfo();
}

/** 支付渠道与商品并行加载 */
const payConfigAsync = useAsyncData(
  'order_confirm_pay_config',
  () => listPayConfigs(),
  { server: true, lazy: false, default: () => [] as PayConfig[] }
);

const { data: productData, error: productError } = await useAsyncData(
  `order_confirm_product_${props.uniqueLink}`,
  () => getProduct(props.uniqueLink),
  { server: true, lazy: false, default: () => null }
);

const product = ref<Product>((productData.value ?? {}) as Product);

const productErrorStatus = (productError.value as unknown as { statusCode?: number } | null)?.statusCode;
if (import.meta.server) {
  const status = product.value.productId
    ? (product.value.status === 1 ? 200 : 404)
    : (productErrorStatus === 404 ? 404 : 503);
  setResponseStatus(status);
}

const {
  activeSku,
  displayImage,
  specGroups,
  hasSpecs,
  initialize: initializeSku,
  skuSpecText
} = useProductSkuSelection(product);

if (product.value.productId) {
  const skuParam = route.query.sku;
  const requestedSku = Array.isArray(skuParam) ? skuParam[0] : skuParam;
  initializeSku(requestedSku);
}

const payConfigResult = await payConfigAsync;
const productPayConfigIds = parseIdList(product.value.payConfigIds);
const paymentList = ref<PayConfig[]>([]);
const rawPayConfigs = Array.isArray(payConfigResult.data.value)
  ? (payConfigResult.data.value as PayConfig[])
  : [];
paymentList.value = rawPayConfigs.filter((config) => {
  if (Number(config.isProduct) !== 1) {
    return false;
  }
  if (productPayConfigIds.length > 0 && !productPayConfigIds.includes(Number(config.id))) {
    return false;
  }
  if ($isMobile() || $isTablet()) {
    return Number(config.isMobile) === 1;
  }
  return false;
});

const selectedSpecText = computed(() => {
  if (!hasSpecs.value || !activeSku.value) return '';
  return skuSpecText(activeSku.value) || activeSku.value.name || '';
});

const shippingType = computed(() =>
  hasSpecs.value ? activeSku.value?.shippingType : product.value.shippingType
);
const shippingName = computed(() => getShippingTypeName(shippingType.value));
const isPhysical = computed(() => Number(shippingType.value) === 2);

const stockCount = computed(() =>
  hasSpecs.value ? activeSku.value?.unusedCount : product.value.unusedCount
);
const stockDisplay = computed(() => {
  const stock = stockCount.value;
  if (stock === undefined || stock === null) return '—';
  return Number(stock) > 0 ? String(stock) : '不足';
});

const configuredMin = computed(() => {
  const raw = hasSpecs.value
    ? activeSku.value?.minPurchaseQuantity
    : product.value.minPurchaseQuantity;
  const value = Number(raw);
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : 1;
});

const maxQuantity = computed(() => {
  const stock = Number(stockCount.value ?? 0);
  if (!Number.isFinite(stock) || stock <= 0) return 0;
  const rawMax = hasSpecs.value
    ? activeSku.value?.maxPurchaseQuantity
    : product.value.maxPurchaseQuantity;
  const maxCfg = Number(rawMax ?? 0);
  return Number.isFinite(maxCfg) && maxCfg > 0 ? Math.min(stock, Math.floor(maxCfg)) : stock;
});

const minQuantity = computed(() => {
  if (maxQuantity.value <= 0) return 1;
  return Math.max(1, Math.min(configuredMin.value, maxQuantity.value));
});

const unitPrice = computed(() => {
  const raw = activeSku.value?.price ?? product.value.price ?? 0;
  const value = Number(raw);
  return Number.isFinite(value) ? value : 0;
});

const processPriceConfig = (value?: string | null): PriceConfig[] => {
  if (!value) return [];
  return value
    .split('\n')
    .map((item) => {
      const [quantity, price] = item.split('=');
      const minQty = parseInt(quantity, 10);
      const unit = parseFloat(price);
      return [minQty, unit] as PriceConfig;
    })
    .filter(([quantity, price]) => Number.isFinite(quantity) && Number.isFinite(price))
    .sort((a, b) => b[0] - a[0]);
};

const wholesaleConfig = computed(() => {
  if (Number(product.value.resellerSite) === 1) return '';
  if (hasSpecs.value) {
    if (Number(activeSku.value?.wholesaleEnabled) !== 1) return '';
    return String(activeSku.value?.wholesaleConfig ?? '');
  }
  if (Number(product.value.wholesaleEnabled) !== 1) return '';
  return String(product.value.wholesaleConfig ?? '');
});

const wholesaleRules = computed(() => processPriceConfig(wholesaleConfig.value));

const form = reactive<CreateOrdersParam>({
  productId: product.value.productId,
  skuId: activeSku.value?.skuId,
  categoryId: activeSku.value?.skuId,
  number: minQuantity.value,
  paymentType: '',
  payConfigId: undefined,
  receiverName: '',
  receiverPhone: '',
  receiverAddress: '',
  agreement: false
});
const dynamicValues = reactive<Record<string, string>>({});

const dynamicInputSource = computed(() => {
  if (!hasSpecs.value && Number(product.value.customInputEnabled) === 1) {
    return String(product.value.customInput ?? '');
  }
  if (hasSpecs.value && Number(activeSku.value?.customInputEnabled) === 1) {
    return String(activeSku.value?.customInput ?? '');
  }
  return '';
});

const dynamicFieldList = computed(() => {
  const source = dynamicInputSource.value;
  if (!source) return [] as string[][];
  return source
    .split('\n')
    .map((item) => item.split('='))
    .filter((item) => item[0]?.trim());
});

for (const item of dynamicFieldList.value) {
  if (!(item[0] in dynamicValues)) {
    dynamicValues[item[0]] = '';
  }
}

const totalPrice = computed(() => {
  const quantity = Number(form.number);
  if (!Number.isFinite(quantity) || quantity <= 0) return 0;
  if (wholesaleRules.value.length > 0) {
    for (const [minQty, price] of wholesaleRules.value) {
      if (quantity >= minQty) {
        return parseFloat((quantity * price).toFixed(2));
      }
    }
  }
  return parseFloat((quantity * unitPrice.value).toFixed(2));
});

/* 优惠券选择 */
const couponTouched = ref(false);
const showCouponPopup = ref(false);
const couponExchangeCode = ref('');
const couponExchanging = ref(false);
const selectedMemberCouponId = ref(0);

const { data: usableCouponData, refresh: refreshUsableCoupons } = await useAsyncData(
  `order_confirm_usable_coupons_${props.uniqueLink}`,
  async () => {
    const productId = Number(product.value.productId || 0);
    if (!token.value || !productId || Number(product.value.resellerSite) === 1) {
      return { basePrice: 0, coupons: [] as MemberCouponItem[] };
    }
    return await getUsableCoupons(
      productId,
      activeSku.value?.skuId,
      Number(form.number) || 1
    ).catch(() => ({ basePrice: 0, coupons: [] as MemberCouponItem[] }));
  },
  { default: () => ({ basePrice: 0, coupons: [] as MemberCouponItem[] }) }
);
const usableCoupons = computed<MemberCouponItem[]>(
  () => usableCouponData.value?.coupons ?? []
);
const availableCoupons = computed(() =>
  usableCoupons.value.filter((item) => item.usable !== false)
);
const unavailableCoupons = computed(() =>
  usableCoupons.value.filter((item) => item.usable === false)
);
const usableCouponCount = computed(() => availableCoupons.value.length);

interface VantCouponInfo {
  id: number | string;
  name: string;
  endAt: number;
  startAt: number;
  value: number;
  reason?: string;
  unitDesc?: string;
  condition?: string;
  valueDesc?: string;
  description: string;
}

const parseCouponUnixSeconds = (value?: string | null) => {
  if (!value) {
    return 0;
  }
  const text = String(value).trim().replace('T', ' ');
  const match = text.match(
    /^(\d{4})-(\d{2})-(\d{2})(?:[ ]?(\d{2})?:?(\d{2})?:?(\d{2})?)?/
  );
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const hour = Number(match[4] ?? 0);
    const minute = Number(match[5] ?? 0);
    const second = Number(match[6] ?? 0);
    return Math.floor(
      new Date(year, month - 1, day, hour, minute, second).getTime() / 1000
    );
  }
  const timestamp = Date.parse(text);
  return Number.isNaN(timestamp) ? 0 : Math.floor(timestamp / 1000);
};

const toVantCouponInfo = (coupon: MemberCouponItem): VantCouponInfo => {
  const parts = couponValueParts(coupon);
  const disabled = coupon.usable === false;
  const endAt = parseCouponUnixSeconds(coupon.expireTime);
  const startAt =
    parseCouponUnixSeconds(coupon.claimedAt) ||
    (endAt > 0
      ? endAt - Math.max(1, Number(coupon.validDays ?? 7)) * 86400
      : 0);
  const savingText =
    !disabled && Number(coupon.discountAmount ?? 0) > 0
      ? `本单可减 ${formatCouponNumber(coupon.discountAmount)} 元`
      : '';
  const description = (
    disabled
      ? [coupon.unusableReason, coupon.description]
      : [coupon.description, savingText]
  )
    .filter(Boolean)
    .join(' · ');
  return {
    id: coupon.memberCouponId,
    name: coupon.title || '优惠券',
    endAt,
    startAt,
    value: Number(coupon.discountValue ?? 0),
    condition: couponThresholdText(coupon),
    valueDesc: parts.value,
    unitDesc: parts.unit,
    description,
    reason: disabled ? description : undefined
  };
};

const vantCoupons = computed(() =>
  availableCoupons.value.map((item) => toVantCouponInfo(item))
);
const vantDisabledCoupons = computed(() =>
  unavailableCoupons.value.map((item) => toVantCouponInfo(item))
);
const vantChosenIndex = computed(() => {
  if (!selectedMemberCouponId.value) {
    return -1;
  }
  return availableCoupons.value.findIndex(
    (item) => Number(item.memberCouponId) === selectedMemberCouponId.value
  );
});
const selectedCoupon = computed<MemberCouponItem | null>(() => {
  if (!selectedMemberCouponId.value) {
    return null;
  }
  return (
    usableCoupons.value.find(
      (item) =>
        Number(item.memberCouponId) === selectedMemberCouponId.value &&
        item.usable !== false
    ) ?? null
  );
});
const couponDiscountAmount = computed(() =>
  selectedCoupon.value
    ? Math.min(
        totalPrice.value,
        Math.max(0, Number(selectedCoupon.value.discountAmount ?? 0))
      )
    : 0
);
const finalPrice = computed(() =>
  Math.max(
    0,
    Math.round((totalPrice.value - couponDiscountAmount.value) * 100) / 100
  )
);

watch(
  usableCoupons,
  (list) => {
    const usable = (list || []).filter((item) => item.usable !== false);
    const stillValid = usable.some(
      (item) => Number(item.memberCouponId) === selectedMemberCouponId.value
    );
    if (stillValid) {
      return;
    }
    if (!couponTouched.value && usable.length) {
      selectedMemberCouponId.value = Number(usable[0].memberCouponId);
    } else {
      selectedMemberCouponId.value = 0;
    }
  },
  { immediate: true }
);

let couponRefreshTimer: ReturnType<typeof setTimeout> | null = null;
watch(
  [() => activeSku.value?.skuId, () => form.number],
  () => {
    if (!token.value || Number(product.value.resellerSite) === 1) {
      return;
    }
    if (couponRefreshTimer) {
      clearTimeout(couponRefreshTimer);
    }
    couponRefreshTimer = setTimeout(() => {
      couponRefreshTimer = null;
      refreshUsableCoupons().catch(() => undefined);
    }, 150);
  }
);

const openCouponPopup = () => {
  if (Number(product.value.resellerSite) === 1) {
    return;
  }
  if (!token.value) {
    showNotify({ type: 'warning', message: '请先登录后再使用优惠券' });
    navigateTo({ path: '/login', query: { from: route.fullPath } });
    return;
  }
  showCouponPopup.value = true;
};

/** 领取确认订单页展示的优惠券后，刷新本单可用优惠券 */
const onClaimableCouponClaimed = () => {
  if (!token.value || Number(product.value.resellerSite) === 1) {
    return;
  }
  if (!couponTouched.value) {
    selectedMemberCouponId.value = 0;
  }
  refreshUsableCoupons().catch(() => undefined);
};

const onSelectCoupon = (value: number) => {
  selectedMemberCouponId.value = Number(value) || 0;
  couponTouched.value = true;
  showCouponPopup.value = false;
};

const onVantExchange = async (code: string) => {
  const text = String(code ?? '').trim();
  if (!text || couponExchanging.value) {
    return;
  }
  if (!token.value) {
    showNotify({ type: 'warning', message: '请先登录后再兑换优惠券' });
    navigateTo({ path: '/login', query: { from: route.fullPath } });
    return;
  }
  couponExchanging.value = true;
  try {
    await redeemCoupon(text);
    couponExchangeCode.value = '';
    couponTouched.value = false;
    showNotify({ type: 'success', message: '兑换成功，优惠券已加入列表' });
    await refreshUsableCoupons();
  } catch (error: any) {
    showNotify({ type: 'warning', message: error?.message || '兑换失败' });
  } finally {
    couponExchanging.value = false;
  }
};

const onVantCouponChange = (value: number | number[]) => {
  if (Array.isArray(value)) {
    return;
  }
  if (value < 0) {
    onSelectCoupon(0);
    return;
  }
  const coupon = availableCoupons.value[value];
  if (!coupon) {
    return;
  }
  onSelectCoupon(Number(coupon.memberCouponId));
};

const resetCouponSelection = () => {
  couponTouched.value = false;
  selectedMemberCouponId.value = 0;
  refreshUsableCoupons().catch(() => undefined);
};

const normalizeQuantity = () => {
  let value = Math.floor(Number(form.number));
  if (!Number.isFinite(value) || value < minQuantity.value) {
    value = minQuantity.value;
  }
  if (maxQuantity.value > 0 && value > maxQuantity.value) {
    value = maxQuantity.value;
  }
  form.number = value;
};

const onQuantityInput = (event: Event) => {
  const input = event.target as HTMLInputElement;
  const digits = input.value.replace(/[^\d]/g, '');
  if (!digits) {
    form.number = undefined;
    return;
  }
  let value = parseInt(digits, 10);
  if (maxQuantity.value > 0 && value > maxQuantity.value) {
    value = maxQuantity.value;
  }
  form.number = value;
  if (String(value) !== input.value) {
    input.value = String(value);
  }
};

const stepQuantity = (delta: number) => {
  const currentRaw = Number(form.number);
  const current = Number.isFinite(currentRaw) && currentRaw > 0
    ? currentRaw
    : minQuantity.value;
  const max = maxQuantity.value > 0 ? maxQuantity.value : minQuantity.value;
  form.number = Math.min(max, Math.max(minQuantity.value, current + delta));
};

const paymentActiveType = ref<number>(0);
const paymentTouched = ref(false);

const paymentLabel = (payment: PayConfig) => {
  const name = getPaymentName(payment.driver, payment.name, '支付方式');
  if (payment.driver === 'balance' && token.value) {
    return `${name} (${formatAmount(info.value?.balance)} 金额)`;
  }
  return name;
};

const selectDefaultPayment = () => {
  if (paymentTouched.value || paymentList.value.length === 0) return;
  const balancePayment = paymentList.value.find((payment) => payment.driver === 'balance');
  const nonBalancePayment = paymentList.value.find((payment) => payment.driver !== 'balance');
  const canUseBalance =
    !!balancePayment &&
    !!token.value &&
    Number(info.value?.balance ?? 0) >= finalPrice.value;
  const preferred =
    (canUseBalance ? balancePayment : nonBalancePayment) ?? paymentList.value[0];
  if (!preferred) return;
  paymentActiveType.value = Number(preferred.id ?? 0);
  form.paymentType = String(preferred.driver ?? '');
  form.payConfigId = preferred.id;
};

selectDefaultPayment();
watch([info, finalPrice, paymentList], () => {
  if (!paymentTouched.value) {
    selectDefaultPayment();
  }
}, { deep: false });

const onSwitchPayment = (value: PayConfig) => {
  paymentTouched.value = true;
  paymentActiveType.value = Number(value.id ?? 0);
  form.paymentType = String(value.driver ?? '');
  form.payConfigId = value.id;
};

const showChecked = ref<boolean>(false);
const agreementChecked = ref<boolean>(false);

const onChecked = (event: Event) => {
  const checked = (event.target as HTMLInputElement)?.checked;
  if (!checked) {
    form.agreement = false;
    return;
  }
  agreementChecked.value = true;
  showChecked.value = true;
};

const onAgreeAgreement = (checked: boolean) => {
  form.agreement = checked;
};

const submitLoading = ref<boolean>(false);
const showSubmitDialog = ref<boolean>(false);
const paymentResult = ref<PaymentResult>({});

const onSubmit = () => {
  if (submitLoading.value) return;
  if (!token.value || !info.value) {
    showNotify({ type: 'warning', message: '您还未登录，请先登录' });
    navigateTo({ path: '/login', query: { from: route.fullPath } });
    return;
  }
  if (setting.isAgreementEnabled === 1 && !form.agreement) {
    showNotify({ type: 'danger', message: '请先同意本站售后协议' });
    return;
  }
  if (!form.paymentType) {
    showNotify({ type: 'primary', message: '请选择支付方式' });
    return;
  }
  if (maxQuantity.value <= 0) {
    showNotify({ type: 'warning', message: '商品库存不足' });
    return;
  }
  normalizeQuantity();
  const quantity = Number(form.number);
  if (!Number.isFinite(quantity) || quantity <= 0) {
    showNotify({ type: 'warning', message: '请输入正确的购买数量' });
    return;
  }
  if (quantity > maxQuantity.value) {
    showNotify({ type: 'warning', message: '购买数量超过库存限制' });
    return;
  }
  if (isPhysical.value && (
    !form.receiverName?.trim() ||
    !form.receiverPhone?.trim() ||
    !form.receiverAddress?.trim()
  )) {
    showNotify({ type: 'warning', message: '请填写完整的收货信息' });
    return;
  }
  for (const item of dynamicFieldList.value) {
    const key = item[0];
    const label = item[1] || key;
    const required = item[2] === 'true';
    if (required && !String(dynamicValues[key] ?? '').trim()) {
      showNotify({ type: 'warning', message: `请输入${label}` });
      return;
    }
  }

  submitLoading.value = true;
  showLoadingToast({
    duration: 0,
    forbidClick: true,
    message: '正在创建订单...'
  });

  const paymentType = form.paymentType;
  const payload: CreateOrdersParam = {
    productId: product.value.productId,
    skuId: activeSku.value?.skuId,
    categoryId: activeSku.value?.skuId,
    memberCouponId: selectedMemberCouponId.value || undefined,
    number: quantity,
    paymentType,
    payConfigId: form.payConfigId,
    dynamicFields: { ...dynamicValues },
    receiverName: isPhysical.value ? form.receiverName?.trim() : undefined,
    receiverPhone: isPhysical.value ? form.receiverPhone?.trim() : undefined,
    receiverAddress: isPhysical.value ? form.receiverAddress?.trim() : undefined,
    agreement: form.agreement
  };

  createOrder(payload)
    .then((result) => {
      closeToast();
      submitLoading.value = false;
      if (paymentType === 'balance' || result.paymentType === 'balance') {
        showNotify({ type: 'success', message: '使用金额支付成功！' });
        memberStore.fetchMemberInfo().catch(() => undefined);
        setTimeout(() => navigateTo('/user/orders'), 1200);
        return;
      }
      showNotify({ type: 'success', message: '订单创建完成、正在前往支付' });
      setTimeout(() => {
        const selected = paymentList.value.find((payment) => Number(payment.id) === Number(form.payConfigId))
          || paymentList.value.find((payment) => String(payment.driver ?? '') === String(result.paymentType ?? ''));
        paymentResult.value = {
          ...result,
          paymentName: result.paymentName || selected?.name || undefined
        };
        showSubmitDialog.value = true;
      }, 800);
    })
    .catch((error) => {
      closeToast();
      submitLoading.value = false;
      if (paymentType === 'balance' && isInsufficientBalanceError(error)) {
        memberStore.fetchMemberInfo().catch(() => undefined);
        promptRecharge();
        return;
      }
      if (
        selectedMemberCouponId.value &&
        /优惠券|门槛|不适用|已使用|已过期|锁定/.test(error?.message || '')
      ) {
        resetCouponSelection();
      }
      showNotify({ type: 'warning', message: error?.message || '订单提交失败' });
    });
};
</script>

<template>
  <div class="order-confirm-page">
    <template v-if="product && product.status === 1">
      <section class="confirm-product-card">
        <div class="confirm-product-cover">
          <n-image
              width="100%"
              height="100%"
              :src="displayImage"
              :alt="product.name"
              object-fit="cover"
              :preview-disabled="true"
          />
        </div>
        <div class="confirm-product-main">
          <h2 class="confirm-product-title">{{ product.name }}</h2>
          <div class="confirm-product-meta">
            <span v-if="selectedSpecText" class="confirm-product-spec">{{ selectedSpecText }}</span>
            <span v-if="shippingName !== '未知'" class="confirm-product-shipping">{{ shippingName }}</span>
          </div>
          <div class="confirm-product-footer">
            <div class="confirm-product-price">
              <span class="unit">¥</span>
              <span class="amount">{{ formatAmount(unitPrice) }}</span>
            </div>
          </div>
        </div>
      </section>

      <section class="confirm-card">
        <div class="confirm-card__title">
          <span class="confirm-card__bar"/>
          <span>购买信息</span>
        </div>

        <div v-if="!product.resellerSite" class="confirm-field">
          <button
              type="button"
              class="confirm-coupon-trigger"
              :class="{ 'is-chosen': !!selectedCoupon }"
              @click="openCouponPopup"
          >
            <span class="confirm-coupon-trigger__icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="17" height="17" fill="none">
                <path
                    d="M3 8.5A2.5 2.5 0 0 1 5.5 6h13A2.5 2.5 0 0 1 21 8.5V10a2 2 0 0 0 0 4v1.5a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 15.5V14a2 2 0 0 0 0-4V8.5Z"
                    stroke="currentColor"
                    stroke-width="1.7"
                    stroke-linejoin="round"
                />
                <path
                    d="M13 7.5 10.5 16.5"
                    stroke="currentColor"
                    stroke-width="1.7"
                    stroke-linecap="round"
                    stroke-dasharray="2.2 2.4"
                />
              </svg>
            </span>
            <span class="confirm-coupon-trigger__main">
              <template v-if="!token">
                <span class="confirm-coupon-trigger__title">登录后选择优惠券</span>
              </template>
              <template v-else-if="selectedCoupon">
                <span class="confirm-coupon-trigger__title">
                  {{ selectedCoupon.title || '优惠券' }}
                </span>
                <span class="confirm-coupon-trigger__sub">
                  已抵扣 {{ formatCouponNumber(couponDiscountAmount) }} 元
                </span>
              </template>
              <template v-else>
                <span class="confirm-coupon-trigger__title">
                  {{
                    usableCouponCount > 0
                      ? `选择优惠券（${usableCouponCount} 张可用）`
                      : '暂无可用优惠券'
                  }}
                </span>
                <span
                    v-if="usableCouponCount === 0 && usableCoupons.length > 0"
                    class="confirm-coupon-trigger__sub"
                >
                  查看其他不可用优惠券
                </span>
              </template>
            </span>
            <span class="confirm-coupon-trigger__action">
              {{
                !token
                  ? '去登录'
                  : selectedCoupon
                    ? '更换'
                    : usableCouponCount > 0
                      ? '选择'
                      : '查看'
              }}
              <van-icon name="arrow" />
            </span>
          </button>
          <div
              v-if="product.productId"
              class="confirm-coupon-claims"
          >
            <common-product-coupon-claims
                :product-id="Number(product.productId)"
                variant="mobile"
                @claimed="onClaimableCouponClaimed"
            />
          </div>
        </div>

        <div class="confirm-field">
          <div class="confirm-field__head">
            <label class="confirm-field__label">购买数量</label>
            <span class="confirm-field__hint">库存 {{ stockDisplay }}</span>
          </div>
          <div class="confirm-quantity">
            <button
                type="button"
                class="confirm-quantity__btn"
                :disabled="maxQuantity <= 0 || Number(form.number) <= minQuantity"
                aria-label="减少数量"
                @click="stepQuantity(-1)"
            >
              −
            </button>
            <input
                class="confirm-quantity__input"
                type="number"
                inputmode="numeric"
                :value="form.number ?? ''"
                :min="minQuantity"
                :max="maxQuantity"
                :disabled="maxQuantity <= 0"
                @input="onQuantityInput"
                @blur="normalizeQuantity"
            />
            <button
                type="button"
                class="confirm-quantity__btn"
                :disabled="maxQuantity <= 0 || Number(form.number) >= maxQuantity"
                aria-label="增加数量"
                @click="stepQuantity(1)"
            >
              +
            </button>
          </div>
          <div v-if="wholesaleRules.length > 0" class="confirm-wholesale-tips">
            <div v-for="(item, index) in wholesaleRules" :key="index">
              购买 {{ item[0] }} 个以上，每个 {{ item[1].toFixed(2) }} 元
            </div>
          </div>
          <div v-else class="confirm-field__hint confirm-field__hint--line">
            {{ minQuantity }} 个起购{{ maxQuantity > 0 ? '，最多 ' + maxQuantity + ' 个' : '' }}
          </div>
        </div>
      </section>

      <section v-if="dynamicFieldList.length > 0" class="confirm-card">
        <div class="confirm-card__title">
          <span class="confirm-card__bar"/>
          <span>填写信息</span>
        </div>
        <div v-for="(item, index) in dynamicFieldList" :key="index" class="confirm-field">
          <label class="confirm-field__label">
            {{ item[1] }}
            <span v-if="item[2] === 'true'" class="confirm-required">*</span>
          </label>
          <van-field
              v-model="dynamicValues[item[0]]"
              class="bomaos-vant-field"
              :border="false"
              clearable
              :placeholder="`请输入${item[1]}`"
          />
        </div>
      </section>

      <section v-if="isPhysical" class="confirm-card">
        <div class="confirm-card__title">
          <span class="confirm-card__bar"/>
          <span>收货信息</span>
        </div>
        <div class="confirm-field">
          <label class="confirm-field__label">收货人</label>
          <van-field
              v-model="form.receiverName"
              class="bomaos-vant-field"
              :border="false"
              clearable
              maxlength="100"
              placeholder="请输入收货人姓名"
          />
        </div>
        <div class="confirm-field">
          <label class="confirm-field__label">联系电话</label>
          <van-field
              v-model="form.receiverPhone"
              class="bomaos-vant-field"
              :border="false"
              clearable
              maxlength="30"
              type="tel"
              placeholder="请输入收货人手机号"
          />
        </div>
        <div class="confirm-field">
          <label class="confirm-field__label">收货地址</label>
          <van-field
              v-model="form.receiverAddress"
              class="bomaos-vant-field bomaos-vant-field--textarea"
              :border="false"
              clearable
              type="textarea"
              rows="2"
              autosize
              maxlength="500"
              placeholder="请输入省/市/区及详细收货地址"
          />
        </div>
      </section>

      <section class="confirm-card">
        <div class="confirm-card__title">
          <span class="confirm-card__bar"/>
          <span>支付方式</span>
        </div>
        <div v-if="paymentList.length > 0" class="confirm-payment-list">
          <common-check-item
              v-for="payment in paymentList"
              :key="payment.id"
              :checked="paymentActiveType === Number(payment.id)"
              :on-toggle="() => onSwitchPayment(payment)"
              style="width: 100%; box-sizing: border-box;"
          >
            <div class="confirm-payment-item">
              <n-image
                  v-if="getNameAndColor(String(payment.driver || ''))?.icon"
                  width="22"
                  height="22"
                  object-fit="contain"
                  :src="getNameAndColor(String(payment.driver || '')).icon"
                  :alt="payment.name"
                  :preview-disabled="true"
              />
              <span class="confirm-payment-name">{{ paymentLabel(payment) }}</span>
            </div>
          </common-check-item>
        </div>
        <div v-else class="confirm-empty-tip">
          暂无可用支付方式，请稍后刷新页面重试。
        </div>
      </section>

      <div v-if="setting.isAgreementEnabled === 1" class="confirm-agreement">
        <a-checkbox :checked="form.agreement" size="large" @change="onChecked">
          我已阅读并承诺遵守本站售后协议
        </a-checkbox>
      </div>

      <mobile-common-submit-bar
          :price="finalPrice"
          :button-text="token ? '立即支付' : '请先登录'"
          :loading="submitLoading"
          @click="onSubmit"
      />

      <mobile-product-submit-dialog
          v-model:visible="showSubmitDialog"
          :payment-result="paymentResult"
          :product="product"
          :category="activeSku"
      />
      <mobile-product-agreement-dialog
          v-model:visible="showChecked"
          :checked="agreementChecked"
          @done="onAgreeAgreement"
      />
    </template>

    <section v-else class="confirm-not-found">
      <n-card :bordered="false" :segmented="{ content: true, footer: 'soft' }">
        <n-result status="404" title="商品不存在或已下架" description="该商品可能已下架，请返回首页查看其他商品">
          <template #footer>
            <n-button type="primary" @click="navigateTo('/')">回到首页</n-button>
          </template>
        </n-result>
      </n-card>
    </section>

    <van-popup
        v-model:show="showCouponPopup"
        position="bottom"
        round
        teleport="body"
        safe-area-inset-bottom
        :z-index="3000"
        :style="{ height: '80%' }"
    >
      <van-coupon-list
          v-model:code="couponExchangeCode"
          :coupons="vantCoupons"
          :disabled-coupons="vantDisabledCoupons"
          :chosen-coupon="vantChosenIndex"
          :exchange-button-loading="couponExchanging"
          @change="onVantCouponChange"
          @exchange="onVantExchange"
      />
    </van-popup>
  </div>
</template>

<style scoped lang="less">
.order-confirm-page {
  box-sizing: border-box;
  margin: 12px 15px 15px;
  color: var(--bomaos-text-color);
}

.confirm-product-card {
  display: flex;
  align-items: stretch;
  gap: 12px;
  box-sizing: border-box;
  padding: 13px;
  border: var(--bomaos-border-color);
  border-radius: 16px;
  background: var(--bomaos-background-color);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.03);
}

.confirm-product-cover {
  flex: 0 0 88px;
  width: 88px;
  height: 88px;
  overflow: hidden;
  border-radius: 12px;
  background: var(--bomaos-gray-1);

  :deep(.n-image) {
    display: block;
    width: 100%;
    height: 100%;
  }

  :deep(.n-image img) {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
}

.confirm-product-main {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}

.confirm-product-title {
  display: -webkit-box;
  margin: 0;
  overflow: hidden;
  color: var(--bomaos-color-dark);
  font-size: 15px;
  font-weight: 600;
  line-height: 1.4;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow-wrap: anywhere;
}

.confirm-product-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px;
  margin-top: 5px;
  color: var(--bomaos-text-color-2);
  font-size: 11px;
  line-height: 1.4;

  span {
    padding: 2px 6px;
    border-radius: 5px;
    background: var(--bomaos-color-2);
    color: var(--bomaos-color-primary);
  }
}

.confirm-product-footer {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 8px;
  margin-top: auto;
  padding-top: 6px;
}

.confirm-product-price {
  display: flex;
  align-items: baseline;
  color: #d03050;
  font-variant-numeric: tabular-nums;
  line-height: 1;

  .unit {
    margin-right: 2px;
    font-size: 12px;
    font-weight: 600;
  }

  .amount {
    font-size: 21px;
    font-weight: 700;
  }
}

.confirm-card {
  box-sizing: border-box;
  margin-top: 12px;
  padding: 14px;
  border: var(--bomaos-border-color);
  border-radius: 16px;
  background: var(--bomaos-background-color);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.03);
}

.confirm-card__title {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 12px;
  color: var(--bomaos-color-dark);
  font-size: 14px;
  font-weight: 600;
  line-height: 1.4;
}

.confirm-card__bar {
  width: 3px;
  height: 14px;
  border-radius: 999px;
  background: var(--bomaos-color-primary);
}

.confirm-field + .confirm-field {
  margin-top: 12px;
}

.confirm-field__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.confirm-field__label {
  display: block;
  margin-bottom: 7px;
  color: var(--bomaos-text-color);
  font-size: 13px;
  font-weight: 600;
  line-height: 1.4;
}

.confirm-field__head .confirm-field__label {
  margin-bottom: 7px;
}

.confirm-field__hint {
  color: var(--bomaos-text-color-2);
  font-size: 11px;
  font-weight: 400;
  line-height: 1.4;
}

.confirm-field__hint--line {
  margin-top: 8px;
}

.confirm-required {
  margin-left: 2px;
  color: #d03050;
}

.confirm-quantity {
  display: flex;
  align-items: center;
  width: 100%;
  overflow: hidden;
  border: 1px solid var(--bomaos-gray-4);
  border-radius: 12px;
  background: var(--bomaos-gray-1);
}

.confirm-quantity__btn {
  display: inline-flex;
  flex: 0 0 44px;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 40px;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--bomaos-text-color);
  font-family: inherit;
  font-size: 20px;
  line-height: 1;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;

  &:disabled {
    cursor: not-allowed;
    opacity: 0.35;
  }
}

.confirm-quantity__input {
  flex: 1;
  min-width: 0;
  width: auto;
  height: 40px;
  padding: 0;
  border: 0;
  border-right: 1px solid var(--bomaos-gray-4);
  border-left: 1px solid var(--bomaos-gray-4);
  outline: none;
  background: var(--bomaos-background-color);
  color: var(--bomaos-text-color);
  font-family: inherit;
  font-size: 15px;
  font-variant-numeric: tabular-nums;
  font-weight: 600;
  text-align: center;
  -moz-appearance: textfield;

  &::-webkit-outer-spin-button,
  &::-webkit-inner-spin-button {
    margin: 0;
    -webkit-appearance: none;
  }

  &:disabled {
    opacity: 0.6;
  }
}

.confirm-wholesale-tips {
  margin-top: 9px;
  padding: 8px 10px;
  border-radius: 8px;
  background: var(--bomaos-surface-soft);
  color: var(--bomaos-text-color-2);
  font-size: 11px;
  line-height: 1.6;
}

.confirm-payment-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.confirm-payment-item {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
}

.confirm-payment-name {
  color: var(--bomaos-text-color);
  font-size: 14px;
  line-height: 1.4;
}

.confirm-empty-tip {
  padding: 12px;
  border-radius: 8px;
  background: var(--bomaos-surface-soft);
  color: var(--bomaos-text-color-2);
  font-size: 12px;
  line-height: 1.6;
  text-align: center;
}

.confirm-agreement {
  margin-top: 14px;
  padding: 0 2px;
  color: var(--bomaos-text-color);
}

.confirm-not-found {
  margin-top: 12px;
}

.confirm-coupon-claims {
  display: block;
  box-sizing: border-box;
  width: 100%;
  margin-top: 10px;

  :deep(.product-coupon-claims) {
    width: 100%;
    margin-bottom: 0;
  }
}

.confirm-coupon-trigger {
  display: flex;
  align-items: center;
  gap: 10px;
  box-sizing: border-box;
  width: 100%;
  padding: 10px 12px;
  border: 1px solid var(--bomaos-border-color);
  border-radius: 10px;
  background: var(--bomaos-gray-1);
  color: var(--bomaos-text-color);
  font-family: inherit;
  text-align: left;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  transition:
    border-color 0.2s ease,
    background-color 0.2s ease;

  &:active {
    opacity: 0.88;
  }

  &.is-chosen {
    border-color: color-mix(in srgb, var(--bomaos-color-primary) 55%, transparent);
    background: color-mix(in srgb, var(--bomaos-color-primary) 7%, var(--bomaos-background-color));

    .confirm-coupon-trigger__sub {
      color: #ff4d5e;
      font-weight: 600;
    }
  }

  &__icon {
    display: inline-flex;
    flex: none;
    align-items: center;
    justify-content: center;
    width: 30px;
    height: 30px;
    border-radius: 8px;
    background: rgba(255, 77, 94, 0.1);
    color: #ff4d5e;
  }

  &__main {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  &__title {
    overflow: hidden;
    color: var(--bomaos-text-color);
    font-size: 13px;
    font-weight: 500;
    line-height: 1.4;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  &__sub {
    color: var(--bomaos-text-color-2);
    font-size: 11px;
    line-height: 1.3;
  }

  &__action {
    display: inline-flex;
    flex: none;
    align-items: center;
    gap: 1px;
    color: var(--bomaos-color-primary);
    font-size: 12px;
    font-weight: 500;
  }
}
</style>
