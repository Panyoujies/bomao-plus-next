import { useMemberStore } from '~/store/useMemberStore';

/**
 * 个人中心 mine-header 已移动到布局 header 中渲染，进入页面前先准备好会员信息，
 * 保证 SSR 首屏的头部资料卡直接输出，不闪烁。
 */
export default defineNuxtRouteMiddleware(async () => {
  const token = useCookie('token');
  if (!token.value) {
    return;
  }
  const memberStore = useMemberStore();
  await memberStore.fetchMemberInfo().catch(() => undefined);
});
