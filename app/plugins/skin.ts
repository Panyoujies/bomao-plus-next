import { useSkinStore } from '~/store/useSkinStore';

/**
 * 尽早初始化皮肤 store，确保 SSR 首屏属性和异步会员资料同步都能读到 cookie。
 */
export default defineNuxtPlugin(() => {
  useSkinStore();
});
