import { useSettingStore } from '~/store/useSettingStore'
import { useMemberStore } from '~/store/useMemberStore'
import {
  apiIntegrationEnabled,
  featureEnabled
} from '~/composables/useFeatureSettings'

type FeatureKey = 'enableReseller' | 'enableApiIntegration' | 'enableMember' | 'enableInviteRebate'

const featureByPath: Array<{ prefix: string; feature: FeatureKey }> = [
  { prefix: '/user/reseller', feature: 'enableReseller' },
  { prefix: '/user/api', feature: 'enableApiIntegration' },
  { prefix: '/user/join-agent', feature: 'enableMember' },
  { prefix: '/user/spread', feature: 'enableInviteRebate' }
]

/**
 * 全局功能关闭后，直接访问前台功能页时回到订单页。
 * 后台管理接口不经过该中间件。
 */
export default defineNuxtRouteMiddleware(async (to) => {
  const matched = featureByPath.find(
    (item) => to.path === item.prefix || to.path.startsWith(`${item.prefix}/`)
  )
  if (!matched) {
    return
  }

  const settingStore = useSettingStore()
  const setting = settingStore.setting ?? await settingStore.fetchSettingInfo()
  if (!setting) {
    return
  }
  if (matched.feature === 'enableApiIntegration') {
    if (featureEnabled(setting.enableApiIntegration)) {
      return
    }
    const token = useCookie('token')
    if (!token.value) {
      return navigateTo('/user/orders')
    }
    const memberStore = useMemberStore()
    const member = await memberStore.fetchMemberInfo()
    if (apiIntegrationEnabled(setting.enableApiIntegration, member?.apiEnabled)) {
      return
    }
    return navigateTo('/user/orders')
  }
  if (featureEnabled(setting[matched.feature])) {
    return
  }
  return navigateTo('/user/orders')
})
