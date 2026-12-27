<script setup lang="ts">
import { getClaimableCoupons, type CouponTemplate } from '~/api/coupon';
import { useHomeCouponPopup } from '~/composables/useHomeCouponPopup';

const nuxtApp = useNuxtApp();
const route = useRoute();
const token = useCookie<string | null>('token');
const isInitialHydration = import.meta.client && nuxtApp.isHydrating;

const { data: popupCoupons, refresh: refreshPopupCoupons } = await useAsyncData(
  'mobile-home-coupon-popup',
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
</script>

<template>
  <van-popup
    v-model:show="visible"
    position="center"
    teleport="body"
    :z-index="4000"
    :style="{
      background: 'transparent',
      overflow: 'visible',
      maxWidth: 'calc(100vw - 28px)'
    }"
    class="home-coupon-popup"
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
  </van-popup>
</template>

<style scoped lang="less">
.home-coupon-popup {
  overflow: visible;
}
</style>
