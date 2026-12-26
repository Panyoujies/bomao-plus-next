import { useThemeColorStore } from '~/store/useThemeColorStore';

/**
 * 尽早初始化主题色 store。
 * 路由中间件异步获取会员资料后会同步后端主题色，提前创建可确保
 * 异步回调里仍然能安全读写主题 cookie。
 */
export default defineNuxtPlugin(() => {
  useThemeColorStore();
});
