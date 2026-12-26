<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { showNotify } from 'vant';
import {
  getResellerSiteConfig,
  saveResellerSiteConfig
} from '~/api/reseller';
import type {
  ResellerProfileSnapshot,
  ResellerSiteConfig
} from '~/api/reseller/model';

const props = defineProps<{
  snapshot: ResellerProfileSnapshot | null;
}>();

const emit = defineEmits<{
  (e: 'refresh'): void;
}>();

const active = computed(() => props.snapshot?.profile?.status === 'active');
const saving = ref(false);
const showAdvanced = ref(false);

const form = reactive<ResellerSiteConfig>({
  siteName: '',
  logo: '',
  favicon: '',
  themeColor: '#409EFF',
  announcementEnabled: 0,
  announcementTitle: '',
  announcementContent: '',
  urgentMessage: '',
  seoKeywords: '',
  seoDescription: '',
  introduction: '',
  supportConfig: '',
  workTimeConfig: '',
  footerLinks: '',
  navConfig: '',
  storeServiceConfig: ''
});

const fillForm = (data: ResellerSiteConfig) => {
  Object.assign(form, {
    siteName: data.siteName || '',
    logo: data.logo || '',
    favicon: data.favicon || '',
    themeColor: data.themeColor || '#409EFF',
    announcementEnabled: data.announcementEnabled ?? 0,
    announcementTitle: data.announcementTitle || '',
    announcementContent: data.announcementContent || '',
    urgentMessage: data.urgentMessage || '',
    seoKeywords: data.seoKeywords || '',
    seoDescription: data.seoDescription || '',
    introduction: data.introduction || '',
    supportConfig: data.supportConfig || '',
    workTimeConfig: data.workTimeConfig || '',
    footerLinks: data.footerLinks || '',
    navConfig: data.navConfig || '',
    storeServiceConfig: data.storeServiceConfig || ''
  });
};

const { data: initialConfig, pending: loading } = await useAsyncData(
  'reseller-site-config',
  async (): Promise<ResellerSiteConfig | null> => {
    if (!active.value) {
      return null;
    }
    try {
      return await getResellerSiteConfig();
    } catch (error: any) {
      if (process.client) {
        showNotify({ type: 'warning', message: error?.message || '站点配置加载失败' });
      }
      return null;
    }
  },
  { default: () => null }
);

if (initialConfig.value) {
  fillForm(initialConfig.value);
}

const onAnnouncementToggle = (value: boolean) => {
  form.announcementEnabled = value ? 1 : 0;
};

const isSafeUrl = (url?: string) =>
  /^(https?:|mailto:|tel:|\/)/i.test(String(url ?? '').trim());
const isSafeImageUrl = (url?: string) => {
  const value = String(url ?? '').trim();
  return !value || /^https?:\/\//i.test(value) || value.startsWith('/');
};
const isPlainObject = (value: unknown) =>
  !!value && typeof value === 'object' && !Array.isArray(value);
const isLinkArray = (value: unknown) =>
  Array.isArray(value) &&
  value.every((item) => isPlainObject(item) && isSafeUrl((item as any).url));

const validateJson = (
  value: string,
  label: string,
  validate?: (parsed: unknown) => boolean
) => {
  if (!value) return true;
  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    showNotify({ type: 'warning', message: `${label} JSON格式不正确` });
    return false;
  }
  if (parsed === null) {
    showNotify({ type: 'warning', message: `${label} 不能为 null` });
    return false;
  }
  if (validate && !validate(parsed)) {
    showNotify({ type: 'warning', message: `${label} 数据结构或链接格式不正确` });
    return false;
  }
  return true;
};

const save = async () => {
  if (!active.value || saving.value) return;
  if (form.themeColor && !/^#[0-9a-fA-F]{6}$/.test(form.themeColor)) {
    showNotify({ type: 'warning', message: '主题色格式为 #RRGGBB' });
    return;
  }
  if (
    !validateJson(form.supportConfig || '', '客服配置', isLinkArray) ||
    !validateJson(form.workTimeConfig || '', '工作时间', isPlainObject) ||
    !validateJson(form.footerLinks || '', '页脚链接', isLinkArray) ||
    !validateJson(form.navConfig || '', '导航链接', isLinkArray) ||
    !validateJson(
      form.storeServiceConfig || '',
      '服务保障',
      (parsed) =>
        Array.isArray(parsed) &&
        parsed.every(
          (item) => isPlainObject(item) && isSafeImageUrl((item as any).icon)
        )
    )
  ) {
    return;
  }
  saving.value = true;
  try {
    await saveResellerSiteConfig({ ...form });
    showNotify({ type: 'success', message: '站点配置已保存' });
    emit('refresh');
  } catch (error: any) {
    showNotify({ type: 'warning', message: error?.message || '保存失败' });
  } finally {
    saving.value = false;
  }
};
</script>

<template>
  <div class="reseller-site">
    <section v-if="!active" class="reseller-warning-card">
      分销商身份启用后才能编辑站点配置。
    </section>

    <n-spin :show="loading">
      <div class="reseller-site__body">
        <section class="reseller-card">
          <div class="reseller-card__title">
            <span class="reseller-card__bar"/>
            <span>品牌信息</span>
          </div>

          <div class="site-field">
            <label class="site-field__label">站点名称</label>
            <van-field
                v-model="form.siteName"
                class="bomaos-vant-field"
                :border="false"
                clearable
                :disabled="!active"
                placeholder="留空则使用平台名称"
            />
          </div>

          <div class="site-field">
            <label class="site-field__label">主题色</label>
            <div class="site-color-row">
              <label class="site-color-swatch" :style="{ backgroundColor: form.themeColor || '#409EFF' }">
                <input
                    v-model="form.themeColor"
                    type="color"
                    :disabled="!active"
                    aria-label="选择主题色"
                />
              </label>
              <van-field
                  v-model="form.themeColor"
                  class="bomaos-vant-field site-color-input"
                  :border="false"
                  :disabled="!active"
                  placeholder="#409EFF"
              />
            </div>
          </div>

          <div class="site-field">
            <label class="site-field__label">站点 Logo URL</label>
            <van-field
                v-model="form.logo"
                class="bomaos-vant-field"
                :border="false"
                clearable
                :disabled="!active"
                placeholder="留空则使用平台 Logo"
            />
          </div>

          <div class="site-field">
            <label class="site-field__label">Favicon URL</label>
            <van-field
                v-model="form.favicon"
                class="bomaos-vant-field"
                :border="false"
                clearable
                :disabled="!active"
                placeholder="Favicon 地址"
            />
          </div>

          <div class="site-field">
            <label class="site-field__label">站点简介</label>
            <van-field
                v-model="form.introduction"
                class="bomaos-vant-field bomaos-vant-field--textarea"
                :border="false"
                type="textarea"
                rows="2"
                autosize
                maxlength="500"
                show-word-limit
                :disabled="!active"
                placeholder="展示在页脚的平台简介"
            />
          </div>
        </section>

        <section class="reseller-card">
          <div class="reseller-card__title">
            <span class="reseller-card__bar"/>
            <span>公告设置</span>
          </div>

          <div class="site-switch-row">
            <div>
              <div class="site-switch-row__label">首页弹出公告</div>
              <div class="site-switch-row__desc">访客进入分销站首页时弹窗展示</div>
            </div>
            <van-switch
                :model-value="form.announcementEnabled === 1"
                size="22px"
                :disabled="!active"
                @update:model-value="onAnnouncementToggle"
            />
          </div>

          <template v-if="form.announcementEnabled === 1">
            <div class="site-field">
              <label class="site-field__label">公告标题</label>
              <van-field
                  v-model="form.announcementTitle"
                  class="bomaos-vant-field"
                  :border="false"
                  clearable
                  maxlength="200"
                  :disabled="!active"
                  placeholder="公告标题"
              />
            </div>
            <div class="site-field">
              <label class="site-field__label">公告内容</label>
              <van-field
                  v-model="form.announcementContent"
                  class="bomaos-vant-field bomaos-vant-field--textarea"
                  :border="false"
                  type="textarea"
                  rows="3"
                  autosize
                  maxlength="20000"
                  :disabled="!active"
                  placeholder="访客进入分销站首页时弹窗展示的内容"
              />
            </div>
          </template>

          <div class="site-field">
            <label class="site-field__label">顶部紧急消息</label>
            <van-field
                v-model="form.urgentMessage"
                class="bomaos-vant-field"
                :border="false"
                clearable
                maxlength="500"
                :disabled="!active"
                placeholder="显示在站点顶部公告栏，留空则不显示"
            />
          </div>
        </section>

        <section class="reseller-card">
          <div class="reseller-card__title">
            <span class="reseller-card__bar"/>
            <span>SEO 设置</span>
          </div>

          <div class="site-field">
            <label class="site-field__label">SEO 关键词</label>
            <van-field
                v-model="form.seoKeywords"
                class="bomaos-vant-field"
                :border="false"
                clearable
                maxlength="500"
                :disabled="!active"
                placeholder="多个关键词用英文逗号分隔"
            />
          </div>

          <div class="site-field">
            <label class="site-field__label">SEO 描述</label>
            <van-field
                v-model="form.seoDescription"
                class="bomaos-vant-field bomaos-vant-field--textarea"
                :border="false"
                type="textarea"
                rows="2"
                autosize
                maxlength="1000"
                :disabled="!active"
                placeholder="用于搜索引擎展示的站点描述"
            />
          </div>
        </section>

        <section class="reseller-card">
          <button
              type="button"
              class="site-advanced-toggle"
              @click="showAdvanced = !showAdvanced"
          >
            <span class="reseller-card__title">
              <span class="reseller-card__bar"/>
              <span>高级配置</span>
            </span>
            <span class="site-advanced-toggle__state">
              {{ showAdvanced ? '收起' : '展开' }}
              <van-icon :name="showAdvanced ? 'arrow-up' : 'arrow-down'"/>
            </span>
          </button>

          <div v-if="showAdvanced" class="site-advanced-body">
            <p class="reseller-card__desc">
              以下字段为 JSON 格式，留空则沿用平台配置。修改前请确认格式正确。
            </p>

            <div class="site-field">
              <label class="site-field__label">客服配置</label>
              <van-field
                  v-model="form.supportConfig"
                  class="bomaos-vant-field bomaos-vant-field--textarea"
                  :border="false"
                  type="textarea"
                  rows="3"
                  autosize
                  :disabled="!active"
                  placeholder='[{"label":"客服QQ","name":"点击联系","url":"https://..."}]'
              />
            </div>

            <div class="site-field">
              <label class="site-field__label">工作时间</label>
              <van-field
                  v-model="form.workTimeConfig"
                  class="bomaos-vant-field bomaos-vant-field--textarea"
                  :border="false"
                  type="textarea"
                  rows="2"
                  autosize
                  :disabled="!active"
                  placeholder='{"operatingHours":"9:00-22:00","weekends":"周末无休","description":"在线客服"}'
              />
            </div>

            <div class="site-field">
              <label class="site-field__label">页脚链接</label>
              <van-field
                  v-model="form.footerLinks"
                  class="bomaos-vant-field bomaos-vant-field--textarea"
                  :border="false"
                  type="textarea"
                  rows="2"
                  autosize
                  :disabled="!active"
                  placeholder='[{"label":"帮助中心","url":"/blog"}]'
              />
            </div>

            <div class="site-field">
              <label class="site-field__label">导航链接</label>
              <van-field
                  v-model="form.navConfig"
                  class="bomaos-vant-field bomaos-vant-field--textarea"
                  :border="false"
                  type="textarea"
                  rows="2"
                  autosize
                  :disabled="!active"
                  placeholder='[{"label":"全部商品","url":"/"}]'
              />
            </div>

            <div class="site-field">
              <label class="site-field__label">服务保障</label>
              <van-field
                  v-model="form.storeServiceConfig"
                  class="bomaos-vant-field bomaos-vant-field--textarea"
                  :border="false"
                  type="textarea"
                  rows="3"
                  autosize
                  :disabled="!active"
                  placeholder='[{"name":"自动发货","summary":"支付后自动发货","icon":"https://example.com/icon.svg"}]'
              />
            </div>
          </div>
        </section>

        <button
            type="button"
            class="reseller-primary-btn"
            :disabled="!active || saving"
            @click="save"
        >
          {{ saving ? '保存中...' : '保存站点配置' }}
        </button>
      </div>
    </n-spin>
  </div>
</template>

<style scoped lang="less">
.reseller-site {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.reseller-warning-card {
  padding: 11px 13px;
  border: 1px solid color-mix(in srgb, #f0a020 32%, transparent);
  border-radius: 12px;
  background: color-mix(in srgb, #f0a020 8%, var(--bomaos-background-color));
  color: #b87600;
  font-size: 12px;
  line-height: 1.6;
}

.reseller-site__body {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.reseller-card {
  box-sizing: border-box;
  padding: 14px;
  border: var(--bomaos-border-color);
  border-radius: 16px;
  background: var(--bomaos-background-color);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.03);
}

.reseller-card__title {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--bomaos-color-dark);
  font-size: 14px;
  font-weight: 600;
  line-height: 1.4;
}

.reseller-card__bar {
  width: 3px;
  height: 14px;
  border-radius: 999px;
  background: var(--bomaos-color-primary);
}

.reseller-card__desc {
  margin: 7px 0 0;
  color: var(--bomaos-text-color-2);
  font-size: 12px;
  line-height: 1.6;
}

.site-field {
  margin-top: 12px;
}

.site-field__label {
  display: block;
  margin-bottom: 6px;
  color: var(--bomaos-text-color);
  font-size: 12px;
  font-weight: 600;
  line-height: 1.4;
}

.site-color-row {
  display: flex;
  align-items: stretch;
  gap: 8px;
}

.site-color-swatch {
  position: relative;
  flex: 0 0 44px;
  width: 44px;
  height: 44px;
  overflow: hidden;
  border: 1px solid var(--bomaos-gray-4);
  border-radius: 12px;
  cursor: pointer;

  input {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    padding: 0;
    border: 0;
    opacity: 0;
    cursor: pointer;
  }
}

.site-color-input {
  flex: 1;
  min-width: 0;
}

.site-switch-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 2px 0 4px;
}

.site-switch-row__label {
  color: var(--bomaos-text-color);
  font-size: 13px;
  font-weight: 500;
  line-height: 1.4;
}

.site-switch-row__desc {
  margin-top: 2px;
  color: var(--bomaos-text-color-3);
  font-size: 11px;
  line-height: 1.4;
}

.site-advanced-toggle {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  padding: 0;
  border: 0;
  background: transparent;
  font-family: inherit;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}

.site-advanced-toggle__state {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  color: var(--bomaos-color-primary);
  font-size: 12px;
}

.site-advanced-body {
  margin-top: 8px;
}

.reseller-primary-btn {
  width: 100%;
  height: 44px;
  margin-top: 2px;
  border: 0;
  border-radius: 999px;
  background: var(--bomaos-color-primary);
  box-shadow: 0 6px 16px color-mix(in srgb, var(--bomaos-color-primary) 26%, transparent);
  color: #fff;
  font-family: inherit;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;

  &:disabled {
    cursor: not-allowed;
    opacity: 0.55;
  }

  &:active:not(:disabled) {
    opacity: 0.88;
  }
}
</style>
