import { computed } from 'vue'
import { useSettingStore } from '~/store/useSettingStore'
import { useMemberStore } from '~/store/useMemberStore'

/**
 * 商店设置里的全局功能开关。
 * 字段缺失时按开启处理，兼容升级前的旧设置数据。
 */
export function featureEnabled(value?: number | null): boolean {
  return value === undefined || value === null || Number(value) !== 0
}

/**
 * API 对接是否可用：全局开启时所有用户可用；全局关闭时仅单独开启了
 * apiEnabled 的会员可用。
 */
export function apiIntegrationEnabled(
  globalValue?: number | null,
  memberApiEnabled?: number | null
): boolean {
  return featureEnabled(globalValue) || Number(memberApiEnabled) === 1
}

export function useFeatureSettings() {
  const settingStore = useSettingStore()
  const memberStore = useMemberStore()
  const setting = computed(() => settingStore.setting)

  const features = computed(() => ({
    reseller: featureEnabled(setting.value?.enableReseller),
    apiIntegration: apiIntegrationEnabled(
      setting.value?.enableApiIntegration,
      memberStore.info?.apiEnabled
    ),
    member: featureEnabled(setting.value?.enableMember),
    inviteRebate: featureEnabled(setting.value?.enableInviteRebate),
    cardExchange: featureEnabled(setting.value?.enableCardExchange)
  }))

  return { setting, features }
}
