<script setup lang="ts">
import { getClaimableCoupons, type CouponTemplate } from '~/api/coupon';
import { useHomeCouponPopup } from '~/composables/useHomeCouponPopup';

const nuxtApp = useNuxtApp();
const route = useRoute();
const token = useCookie<string | null>('token');
const isInitialHydration = import.meta.client && nuxtApp.isHydrating;

const { data: popupCoupons, refresh: refreshPopupCoupons } = await useAsyncData(
  'desktop-home-coupon-popup',
  () => getClaimableCoupons(true).catch(() => [] as CouponTemplate[]),
  { default: () => [] as CouponTemplate[] }
);

const {
  visible,
  coupons,
  claimingId,
  batchClaiming,
  remainingCount,
  onClaim,
  onClaimAll,
  close
} = useHomeCouponPopup({
  popupCoupons,
  refreshPopupCoupons: async () => {
    const result = await refreshPopupCoupons().catch(() => null);
    return result?.data?.value;
  },
  token,
  routeFullPath: route.fullPath,
  isInitialHydration
});

const onModalShowChange = (value: boolean) => {
  visible.value = value;
};
</script>

<template>
  <n-modal
    :show="visible"
    preset="dialog"
    :show-icon="false"
    :closable="false"
    :mask-closable="true"
    :block-scroll="false"
    content-style="margin: 0;"
    style="width: 480px; padding: 0; border-radius: 22px; line-height: 1.4; overflow: hidden;"
    :on-update:show="onModalShowChange"
    :z-index="4000"
    aria-label="领取优惠券"
  >
    <common-coupon-popup-content
      :coupons="coupons"
      :remaining-count="remainingCount"
      :claiming-id="claimingId"
      :batch-claiming="batchClaiming"
      @close="close"
      @claim="onClaim"
      @claim-all="onClaimAll"
    />
  </n-modal>
</template>
