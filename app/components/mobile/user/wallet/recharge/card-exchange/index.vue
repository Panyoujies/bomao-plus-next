<script setup lang="ts">
import {useSettingStore} from "~/store/useSettingStore";
import type {StoreSetting} from "~/api/settings/store-setting/model";
import {messageLoading} from "~/utils/message-loading";
import {getCaptcha} from "~/api/system/main";
import type {VoucherParam} from "~/api/marketing/voucher/model";
import {updateExchange} from "~/api/marketing/voucher";
import {useMemberStore} from "~/store/useMemberStore";

const { $isMobile, $isDesktop, $isTablet } = useNuxtApp();
const memberStore = useMemberStore()

const setting = useSettingStore().setting as StoreSetting;

const emit = defineEmits<{
  (e: 'done'): void
  (e: 'update:visible', visible: boolean): void;
}>();

const props = defineProps<{
  // 弹窗是否打开
  visible: boolean;
}>();

/* 更新visible */
const updateVisible = (value: boolean) => {
  emit('update:visible', value);
};

/* 关闭按钮 */
const beforeClose = () => {
  updateVisible(false);
}
//
const formRef = ref<any>(null)

// 表单数据
const {form, resetFields} = useFormData<VoucherParam>({
  exchangeCode: '',
  code: ''
});

// 验证码 base64 数据
const captcha = ref('');

// 验证码内容, 实际项目去掉
const text = ref('');

/* 获取图形验证码 */
const changeCaptcha = () => {
  // 这里演示的验证码是后端返回base64格式的形式, 如果后端地址直接是图片请参考忘记密码页面
  getCaptcha()
      .then((data) => {
        captcha.value = data.base64;
        // 实际项目后端一般会返回验证码的key而不是直接返回验证码的内容, 登录用key去验证, 你可以根据自己后端接口修改
        text.value = data.text;
        form.code = undefined;
      })
      .catch((e) => {
        captcha.value = '';
        showNotify({ type: 'warning', message: e?.message || '验证码加载失败，请点击重试' });
      });
};

/**
 * 提交按钮加载
 */
const submitLoading = ref<boolean>(false);

const onSubmit = async () => {
  if (submitLoading.value) return;
  submitLoading.value = true;
  try {
    await formRef.value?.validate();
  } catch {
    submitLoading.value = false;
    return;
  }
  const codeText = String(form.code ?? '').trim();
  if (!/^\d+$/.test(codeText)) {
    submitLoading.value = false;
    showNotify({ type: 'warning', message: '请输入正确的验证码' });
    return;
  }
  const hide = messageLoading('正在兑换中...', 0);
  try {
    const message = await updateExchange({
      exchangeCode: String(form.exchangeCode ?? '').trim(),
      code: Number(codeText)
    });
    hide();
    submitLoading.value = false;
    memberStore.fetchMemberInfo();
    showNotify({ type: 'success', message });
    updateVisible(false);
  } catch (error: any) {
    hide();
    submitLoading.value = false;
    showNotify({ type: 'warning', message: error?.message || '兑换失败' });
    changeCaptcha();
  }
};

const openBuyPage = () => {
  const url = String(setting.cardStoreUrl || '').trim();
  if (!url) {
    showNotify({ type: 'warning', message: '购买链接暂未配置' });
    return;
  }
  window.open(url, '_blank', 'noopener,noreferrer');
};

watch(() => props.visible, (visible) => {
  if (visible) {
    changeCaptcha();
  } else {
    resetFields();
  }
})
</script>

<template>
  <!-- 底部弹出 -->
  <van-popup
      teleport="body"
      :show="visible"
      position="bottom"
      round
      safe-area-inset-bottom
      :before-close="beforeClose"
      class="exchange-popup"
  >
    <div class="exchange-sheet">
      <div class="exchange-sheet__handle" aria-hidden="true"></div>
      <button
          type="button"
          class="exchange-close"
          aria-label="关闭"
          @click="beforeClose"
      >
        <van-icon name="cross"/>
      </button>

      <div class="exchange-header">
        <div class="exchange-header__icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor"
               stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
            <path d="M4 7.5A2.5 2.5 0 0 1 6.5 5h11A2.5 2.5 0 0 1 20 7.5v1a2.5 2.5 0 0 0 0 5v1a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 14.5v-1a2.5 2.5 0 0 0 0-5v-1Z"/>
            <path d="M9 10h6M9 13h4"/>
          </svg>
        </div>
        <div class="exchange-header__text">
          <h3 class="exchange-header__title">卡密兑换</h3>
          <p class="exchange-header__desc">输入卡密与验证码，兑换砖石或会员权益</p>
        </div>
      </div>

      <div class="exchange-body">
        <div class="exchange-notice">
          <span class="exchange-notice__icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor"
                 stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="12" cy="12" r="9"/>
              <path d="M12 11v5M12 8h.01"/>
            </svg>
          </span>
          <div class="exchange-notice__text">
            <div class="exchange-notice__title">温馨提示</div>
            <p>
              砖石充值卡密仅限于本平台使用，不可提现、转让或用于其他平台。点击“购买卡密”可跳转至卡密官方购买页面，请务必联系客服核对网址的真实性。成功购买卡密后，返回本页面输入卡密即可完成砖石充值。如遇充值异常或问题，请及时联系客服处理。
            </p>
          </div>
        </div>

        <van-form
            ref="formRef"
            class="exchange-form"
        >
          <div class="exchange-form-item">
            <label class="exchange-form-label">
              卡密信息<span class="exchange-required">*</span>
            </label>
            <van-field
                v-model="form.exchangeCode"
                name="exchangeCode"
                class="bomaos-vant-field"
                :border="false"
                clearable
                placeholder="请输入要兑换的卡密信息"
                :rules="[{ required: true, message: '请输入卡密信息' }]"
            >
              <template #left-icon>
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor"
                     stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <rect x="3" y="5" width="18" height="14" rx="2.5"/>
                  <path d="M7 10h4M7 14h7"/>
                </svg>
              </template>
            </van-field>
          </div>

          <div class="exchange-form-item">
            <label class="exchange-form-label">
              验证码<span class="exchange-required">*</span>
            </label>
            <div class="captcha-row">
              <van-field
                  v-model="form.code"
                  name="code"
                  type="digit"
                  class="bomaos-vant-field"
                  :border="false"
                  maxlength="6"
                  placeholder="请输入验证码"
                  :rules="[{ required: true, message: '请输入验证码' }]"
              >
                <template #left-icon>
                  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor"
                       stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M12 3 5 6v5c0 4.3 2.9 7.4 7 9 4.1-1.6 7-4.7 7-9V6l-7-3Z"/>
                    <path d="m9 12 2 2 4-4"/>
                  </svg>
                </template>
              </van-field>
              <van-button
                  class="captcha-box"
                  :border="false"
                  @click="changeCaptcha"
              >
                <img v-if="captcha" :src="captcha" alt="验证码"/>
                <span v-else class="captcha-box__loading">点击刷新</span>
              </van-button>
            </div>
          </div>
        </van-form>

        <p class="exchange-tip">
          <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor"
               stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="m5 12 4.5 4.5L19 7"/>
          </svg>
          兑换成功后，砖石将实时发放至您的账户
        </p>
      </div>

      <div class="exchange-footer">
        <div class="exchange-actions">
          <van-button
              block
              type="primary"
              class="exchange-submit"
              :loading="submitLoading"
              :disabled="submitLoading"
              @click="onSubmit"
          >
            {{ submitLoading ? '兑换中...' : '立即兑换' }}
          </van-button>
          <van-button
              block
              class="exchange-buy"
              @click="openBuyPage"
          >
            <template #icon>
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor"
                   stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M6 7h12l1.5 12h-15L6 7Z"/>
                <path d="M9 7a3 3 0 0 1 6 0"/>
              </svg>
            </template>
            购买卡密
          </van-button>
        </div>
      </div>
    </div>
  </van-popup>
</template>

<style lang="less" scoped>
.exchange-sheet {
  position: relative;
  display: flex;
  flex-direction: column;
  max-height: 88vh;
  overflow: hidden;
  background: var(--bomaos-background-color);
  color: var(--bomaos-text-color);
}

.exchange-sheet__handle {
  width: 36px;
  height: 4px;
  margin: 9px auto 0;
  border-radius: 999px;
  background: var(--bomaos-gray-5);
}

.exchange-close {
  position: absolute;
  top: 12px;
  right: 12px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: var(--bomaos-gray-2);
  color: var(--bomaos-text-color-2);
  font-size: 15px;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;

  &:active {
    background: var(--bomaos-gray-3);
  }
}

.exchange-header {
  flex: none;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 18px 0;
  padding-right: 52px;
}

.exchange-header__icon {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border-radius: 14px;
  background: linear-gradient(135deg, var(--bg-gradient-from) 0%, var(--bg-gradient-to) 100%);
  color: #fff;
  box-shadow: 0 6px 14px -4px color-mix(in srgb, var(--bg-gradient-from) 45%, transparent);
}

.exchange-header__text {
  min-width: 0;
}

.exchange-header__title {
  margin: 0;
  color: var(--bomaos-text-color);
  font-size: 18px;
  font-weight: 700;
  line-height: 1.3;
}

.exchange-header__desc {
  margin: 4px 0 0;
  color: var(--bomaos-text-color-3);
  font-size: 12px;
  line-height: 1.4;
}

.exchange-body {
  flex: 1;
  min-height: 0;
  padding: 16px 18px 16px;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
}

.exchange-notice {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  padding: 11px 12px;
  border: 1px solid rgba(240, 160, 32, 0.22);
  border-radius: 12px;
  background: rgba(240, 160, 32, 0.09);
  color: #a56716;
  margin-bottom: 20px;
}

.exchange-notice__icon {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  margin-top: 1px;
  color: #f0a020;
}

.exchange-notice__text {
  min-width: 0;
  font-size: 12px;
  line-height: 1.65;

  p {
    margin: 0;
  }
}

.exchange-notice__title {
  margin-bottom: 2px;
  color: #b26a00;
  font-size: 12px;
  font-weight: 600;
}

html.dark .exchange-notice {
  color: #d9b687;
}

html.dark .exchange-notice__title {
  color: #f2c97d;
}

.exchange-form-item {
  margin-bottom: 14px;

  &:last-child {
    margin-bottom: 0;
  }
}

.exchange-form-label {
  display: flex;
  align-items: center;
  gap: 3px;
  margin-bottom: 7px;
  color: var(--bomaos-text-color);
  font-size: 13px;
  font-weight: 600;
  line-height: 1.4;
}

.exchange-required {
  color: #f56c6c;
}

.captcha-row {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  width: 100%;

  .bomaos-vant-field {
    flex: 1;
    min-width: 0;
  }
}

.captcha-box {
  flex: none;
  width: 108px;
  height: 46px;
  padding: 0;
  border: var(--bomaos-border-color);
  border-radius: 12px;
  background: var(--bomaos-gray-1);
  color: var(--bomaos-text-color-3);
  font-size: 12px;
  overflow: hidden;

  :deep(.van-button__content) {
    width: 100%;
    height: 100%;
  }

  img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
}

.captcha-box__loading {
  white-space: nowrap;
}

.exchange-footer {
  flex: none;
  padding: 10px 18px 14px;
  border-top: var(--bomaos-border-color);
  background-color: var(--bomaos-background-color);
}

.exchange-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.exchange-submit,
.exchange-buy {
  flex: 1;
  height: 48px;
  margin: 0;
  border-radius: 14px;
  font-family: inherit;
  font-size: 15px;
  font-weight: 600;
}

.exchange-submit {
  flex: 1.35;
  border: 0;
  background: linear-gradient(135deg, var(--bg-gradient-from) 0%, var(--bg-gradient-to) 100%);
  color: #fff;
  box-shadow: 0 6px 14px -6px color-mix(in srgb, var(--bg-gradient-from) 65%, transparent);
}

.exchange-buy {
  border: var(--bomaos-border-color);
  background: var(--bomaos-background-color);
  color: var(--bomaos-text-color);
  font-weight: 500;

  :deep(.van-button__content) {
    gap: 6px;
  }
}

.exchange-tip {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  margin: 12px 0 0;
  color: var(--bomaos-text-color-3);
  font-size: 11px;
  line-height: 1.5;

  svg {
    flex: none;
    color: #18a058;
  }
}

@keyframes exchange-spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
