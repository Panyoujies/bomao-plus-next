<script setup lang="ts">
import dayjs from "dayjs";
import {showConfirmDialog, showNotify} from "vant";
import {useMemberStore} from "~/store/useMemberStore";
import {useThemeColorStore} from "~/store/useThemeColorStore";
import {useSkinStore} from "~/store/useSkinStore";
import {usePrimaryColor} from "~/composables/usePrimaryColor";
import {useSkinTransition, type SkinTransitionOrigin} from "~/composables/useSkinTransition";
import {normalizeThemeColor, THEME_COLOR_OPTIONS} from "~/utils/theme-color";
import {SKIN_OPTIONS} from "~/utils/skins";
import {
  changeMemberPassword,
  updateMemberInfo,
  uploadMemberAvatar,
  uploadMemberSkinBackground
} from "~/api/member/member";

const message = {
  success: (text: string) => showNotify({ type: 'success', message: text }),
  warning: (text: string) => showNotify({ type: 'warning', message: text }),
  error: (text: string) => showNotify({ type: 'warning', message: text })
};
const memberStore = useMemberStore();
const { info } = storeToRefs(memberStore);
const { features } = useFeatureSettings();
const memberAgentEnabled = computed(() => features.value.member);

if (!info.value) {
  memberStore.fetchMemberInfo();
}

const fileInput = ref<HTMLInputElement | null>(null);
const avatarUploading = ref(false);
const editVisible = ref(false);
const saving = ref(false);
const form = reactive({
  nickName: "",
  sex: 0,
  introduction: ""
});

const isAgent = computed(() => info.value?.isAgent === 1);
const memberLabel = computed(() => {
  if (!isAgent.value) {
    return "普通用户";
  }
  return info.value?.packageName || "会员";
});


const themeColorStore = useThemeColorStore();
const skinStore = useSkinStore();
const primaryColor = usePrimaryColor();
const {runSkinTransition} = useSkinTransition();
const themeSaving = ref(false);
const skinSaving = ref(false);
const customSkinUploading = ref(false);
const skinFileInput = ref<HTMLInputElement | null>(null);
const pendingCustomSkinOrigin = ref<SkinTransitionOrigin | null>(null);

const sameColor = (a?: string, b?: string) =>
    (a || '').toLowerCase() === (b || '').toLowerCase();

const selectThemeColor = async (color: string) => {
  const normalized = normalizeThemeColor(color);
  if (!normalized || themeSaving.value || normalized === themeColorStore.color) {
    return;
  }
  const previous = themeColorStore.color;
  themeColorStore.setColor(normalized);
  themeSaving.value = true;
  try {
    await updateMemberInfo({ themeColor: normalized });
    themeColorStore.setColor(normalized);
    if (info.value) {
      info.value.themeColor = normalized;
    }
    message.success("主题色已保存");
  } catch (e: any) {
    themeColorStore.setColor(previous);
    message.error(e.message || "主题色保存失败");
  } finally {
    themeSaving.value = false;
  }
};

const onCustomThemeColor = (event: Event) => {
  const value = (event.target as HTMLInputElement).value;
  selectThemeColor(value);
};

const selectSkin = async (value: string, origin?: SkinTransitionOrigin) => {
  if (skinSaving.value || skinStore.skin === value) {
    return;
  }
  const previous = skinStore.skin;
  skinSaving.value = true;
  try {
    await runSkinTransition(async () => {
      skinStore.setSkin(value);
    }, origin);
    await updateMemberInfo({ skin: value });
    skinStore.setSkin(value);
    if (info.value) {
      info.value.skin = value;
    }
    message.success("皮肤已切换");
  } catch (e: any) {
    skinStore.setSkin(previous);
    message.error(e.message || "皮肤保存失败");
  } finally {
    skinSaving.value = false;
  }
};

const chooseCustomSkin = (origin?: SkinTransitionOrigin) => {
  if (skinSaving.value || customSkinUploading.value) {
    return;
  }
  pendingCustomSkinOrigin.value = origin ?? null;
  skinFileInput.value?.click();
};

const onCustomSkinClick = (origin?: SkinTransitionOrigin) => {
  if (!skinStore.background) {
    chooseCustomSkin(origin);
    return;
  }
  if (skinStore.effectiveSkin !== "custom") {
    selectSkin("custom", origin);
    return;
  }
  chooseCustomSkin(origin);
};

const resolveSkinOrigin = (event: MouseEvent): SkinTransitionOrigin | undefined => {
  const target = event.currentTarget;
  if (target instanceof HTMLElement) {
    const rect = target.getBoundingClientRect();
    return {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2
    };
  }
  return { x: event.clientX, y: event.clientY };
};

const onSkinOptionClick = (value: string, event: MouseEvent) => {
  const origin = resolveSkinOrigin(event);
  if (value === "custom") {
    onCustomSkinClick(origin);
    return;
  }
  selectSkin(value, origin);
};

const preloadImage = (url: string) =>
    new Promise<void>((resolve) => {
      const image = new Image();
      image.onload = () => resolve();
      image.onerror = () => resolve();
      image.src = url;
    });

const onSkinBackgroundChange = async (event: Event) => {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = "";
  if (!file) {
    return;
  }
  if (!file.type.startsWith("image/")) {
    message.warning("仅支持图片格式");
    return;
  }
  if (file.size > 10 * 1024 * 1024) {
    message.warning("背景图大小不能超过 10MB");
    return;
  }
  const origin = pendingCustomSkinOrigin.value ?? undefined;
  pendingCustomSkinOrigin.value = null;
  const previousSkin = skinStore.skin;
  const previousBackground = skinStore.background;
  customSkinUploading.value = true;
  try {
    const url = await uploadMemberSkinBackground(file);
    await preloadImage(url);
    await runSkinTransition(async () => {
      skinStore.setBackground(url);
      skinStore.setSkin("custom");
    }, origin);
    await updateMemberInfo({ skin: "custom", skinBg: url });
    skinStore.setBackground(url);
    skinStore.setSkin("custom");
    if (info.value) {
      info.value.skin = "custom";
      info.value.skinBg = url;
    }
    message.success("自定义背景已更新");
  } catch (e: any) {
    skinStore.setSkin(previousSkin);
    skinStore.setBackground(previousBackground);
    message.error(e.message || "背景上传失败");
  } finally {
    customSkinUploading.value = false;
  }
};

const formatTime = (value?: string) =>
    value ? dayjs(value).format("YYYY-MM-DD HH:mm") : "-";

const chooseAvatar = () => {
  if (avatarUploading.value) return;
  fileInput.value?.click();
};

const onAvatarChange = async (event: Event) => {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = "";
  if (!file || avatarUploading.value) {
    return;
  }
  if (!file.type.startsWith("image/")) {
    message.warning("仅支持图片格式");
    return;
  }
  if (file.size > 5 * 1024 * 1024) {
    message.warning("图片大小不能超过 5MB");
    return;
  }
  avatarUploading.value = true;
  try {
    const url = await uploadMemberAvatar(file);
    await updateMemberInfo({ avatar: url });
    await memberStore.fetchMemberInfo();
    message.success("头像已更新");
  } catch (e: any) {
    message.error(e.message || "头像上传失败");
  } finally {
    avatarUploading.value = false;
  }
};

const openEdit = () => {
  form.nickName = info.value?.nickName ?? "";
  form.sex = info.value?.sex ?? 0;
  form.introduction = info.value?.introduction ?? "";
  editVisible.value = true;
};

const saveProfile = async () => {
  if (saving.value) return;
  const nickName = form.nickName.trim();
  if (!nickName) {
    message.warning("请输入昵称");
    return;
  }
  saving.value = true;
  try {
    await updateMemberInfo({
      nickName,
      sex: form.sex,
      introduction: form.introduction.trim()
    });
    await memberStore.fetchMemberInfo();
    message.success("保存成功");
    editVisible.value = false;
  } catch (e: any) {
    message.error(e.message || "保存失败");
  } finally {
    saving.value = false;
  }
};

const passwordVisible = ref(false);
const passwordSaving = ref(false);
const passwordForm = reactive({
  oldPassword: "",
  password: "",
  confirmPassword: ""
});
const passwordShown = reactive({
  old: false,
  password: false,
  confirm: false
});

const openChangePassword = () => {
  passwordForm.oldPassword = "";
  passwordForm.password = "";
  passwordForm.confirmPassword = "";
  passwordShown.old = false;
  passwordShown.password = false;
  passwordShown.confirm = false;
  passwordVisible.value = true;
};

const submitChangePassword = async () => {
  if (passwordSaving.value) return;
  if (!passwordForm.oldPassword.trim()) {
    message.warning("请输入当前密码");
    return;
  }
  const password = passwordForm.password;
  if (password.length < 6 || password.length > 64) {
    message.warning("新密码需为6-64位");
    return;
  }
  if (/\s/.test(password)) {
    message.warning("新密码不能包含空格");
    return;
  }
  if (password !== passwordForm.confirmPassword) {
    message.warning("两次输入的新密码不一致");
    return;
  }
  if (password === passwordForm.oldPassword) {
    message.warning("新密码不能与当前密码相同");
    return;
  }
  passwordSaving.value = true;
  try {
    await changeMemberPassword({
      oldPassword: passwordForm.oldPassword,
      password
    });
    message.success("密码修改成功");
    passwordVisible.value = false;
  } catch (e: any) {
    message.error(e.message || "密码修改失败");
  } finally {
    passwordSaving.value = false;
  }
};

const onLogout = () => {
  showConfirmDialog({
    title: "退出登录",
    message: "确定要退出当前账号吗？",
    confirmButtonText: "退出登录",
    cancelButtonText: "取消"
  })
      .then(() => {
        logout(true);
      })
      .catch(() => {});
};

const sexOptions = [
  { value: 0, label: "保密" },
  { value: 1, label: "男" },
  { value: 2, label: "女" }
];
</script>

<template>
  <div class="mobile-profile">
    <div class="profile-hero">
      <span class="profile-hero__circle profile-hero__circle--one" aria-hidden="true"></span>
      <span class="profile-hero__circle profile-hero__circle--two" aria-hidden="true"></span>

      <div class="profile-hero__main">
        <div class="avatar-box" @click="chooseAvatar">
          <van-image
              round
              width="72px"
              height="72px"
              fit="cover"
              :src="info?.avatar || '/assets/images/avatar.svg'"
              :icon-size="20"
          />
          <span class="camera-badge" :class="{ 'is-loading': avatarUploading }">
            <van-loading v-if="avatarUploading" type="spinner" size="12" color="#fff"/>
            <svg v-else viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor"
                 stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M4 8.5A2.5 2.5 0 0 1 6.5 6h2L10 4h4l1.5 2h2A2.5 2.5 0 0 1 20 8.5v8A2.5 2.5 0 0 1 17.5 19h-11A2.5 2.5 0 0 1 4 16.5v-8Z"/>
              <circle cx="12" cy="12.5" r="3.2"/>
            </svg>
          </span>
          <input
              ref="fileInput"
              class="hidden-input"
              type="file"
              accept="image/*"
              @change="onAvatarChange"
          />
        </div>

        <div class="profile-hero__info">
          <div class="profile-hero__name-row">
            <span class="profile-hero__name">{{ info?.nickName || "未设置昵称" }}</span>
            <button type="button" class="hero-edit-btn" @click="openEdit">
              <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor"
                   stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M4 20h4l10.5-10.5a2.1 2.1 0 0 0-3-3L5 17v3Z"/>
                <path d="m13.5 7.5 3 3"/>
              </svg>
              编辑
            </button>
          </div>
          <div class="profile-hero__intro">
            {{ info?.introduction || "暂未填写个人简介" }}
          </div>
          <div class="profile-hero__email">
            <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor"
                 stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <rect x="3" y="5" width="18" height="14" rx="2.5"/>
              <path d="m4 7 8 6 8-6"/>
            </svg>
            <span>{{ info?.email || "未绑定邮箱" }}</span>
          </div>
          <div v-if="memberAgentEnabled && isAgent" class="profile-hero__badges">
            <span class="hero-badge hero-badge--vip">{{ memberLabel }}</span>
          </div>
        </div>
      </div>
    </div>

    <div class="section-title">
      <span class="section-title__bar" aria-hidden="true"/>
      <span>个性装扮</span>
    </div>
    <div class="settings-card appearance-card">
      <div class="setting-item appearance-theme-row">
        <span class="setting-icon setting-icon--blue">
          <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor"
               stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="9"/>
            <path d="M12 3v18M3 12h18"/>
          </svg>
        </span>
        <div class="setting-main">
          <div class="setting-title">主题色</div>
          <div class="setting-desc">自定义界面强调色</div>
        </div>
        <div class="brand-picker">
          <button
              v-for="option in THEME_COLOR_OPTIONS"
              :key="option.value"
              type="button"
              class="brand-dot"
              :class="{ active: sameColor(option.value, primaryColor) }"
              :style="{ background: option.value }"
              :title="option.label"
              :aria-label="option.label"
              :disabled="themeSaving"
              @click="selectThemeColor(option.value)"
          ></button>
          <label class="brand-custom" title="自定义颜色">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor"
                 stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M12 3a9 9 0 1 0 0 18h1.5a2.5 2.5 0 0 0 0-5H12a2.5 2.5 0 0 1 0-5h4a4 4 0 0 0 4-4 4 4 0 0 0-8-4Z"/>
              <circle cx="7.5" cy="10.5" r="1" fill="currentColor" stroke="none"/>
              <circle cx="10.5" cy="7" r="1" fill="currentColor" stroke="none"/>
            </svg>
            <input
                type="color"
                :value="primaryColor"
                :disabled="themeSaving"
                @change="onCustomThemeColor"
            />
          </label>
        </div>
      </div>

      <div class="row-divider"/>

      <div class="setting-item">
        <span class="setting-icon setting-icon--violet">
          <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor"
               stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M12 3c3 3.5 5 6.2 5 9a5 5 0 0 1-10 0c0-2.8 2-5.5 5-9Z"/>
          </svg>
        </span>
        <div class="setting-main">
          <div class="setting-title">皮肤</div>
          <div class="setting-desc">卡通背景搭配半透明卡片，选择后自动保存</div>
        </div>
        <n-spin v-if="skinSaving || customSkinUploading" :size="16"/>
      </div>
      <div class="skin-options">
        <button
            v-for="option in SKIN_OPTIONS"
            :key="option.value"
            type="button"
            class="skin-option"
            :class="{ active: skinStore.effectiveSkin === option.value }"
            :disabled="skinSaving || (option.value === 'custom' && customSkinUploading)"
            :title="option.description"
            :aria-label="option.label"
            @click="onSkinOptionClick(option.value, $event)"
        >
          <span
              v-if="option.value === 'custom'"
              class="skin-option__preview skin-option__preview--custom"
              :class="{ 'has-image': !!skinStore.background }"
              :style="skinStore.background ? { backgroundImage: `url(${skinStore.background})` } : undefined"
          >
            <van-loading v-if="customSkinUploading" type="spinner" size="14" color="#fff"/>
            <svg v-else-if="!skinStore.background" viewBox="0 0 24 24" width="16" height="16" fill="none"
                 stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
              <path d="M12 5v14M5 12h14"/>
            </svg>
            <span v-else class="skin-option__custom-tag">
              {{ skinStore.effectiveSkin === 'custom' ? '更换' : '使用' }}
            </span>
          </span>
          <span v-else class="skin-option__preview" :style="{ backgroundImage: `url(${option.preview})` }"></span>
          <span class="skin-option__label">{{ option.label }}</span>
        </button>
        <input
            ref="skinFileInput"
            class="hidden-input"
            type="file"
            accept="image/*"
            @change="onSkinBackgroundChange"
        />
      </div>
    </div>

    <div class="section-title">
      <span class="section-title__bar" aria-hidden="true"/>
      <span>账号信息</span>
    </div>
    <div class="settings-card">
      <template v-if="memberAgentEnabled">
        <div class="setting-item">
          <span class="setting-icon setting-icon--amber">
            <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor"
                 stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="m3 7 4.5 4L12 5l4.5 6L21 7l-2 11H5L3 7Z"/>
              <path d="M5 18h14"/>
            </svg>
          </span>
          <div class="setting-main">
            <div class="setting-title">会员状态</div>
            <div class="setting-desc">当前账号的会员身份</div>
          </div>
          <span class="setting-tag" :class="{ 'is-vip': isAgent }">{{ memberLabel }}</span>
        </div>
        <div class="row-divider"/>
      </template>

      <div class="setting-item">
        <span class="setting-icon setting-icon--blue">
          <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor"
               stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <rect x="3" y="5" width="18" height="14" rx="2.5"/>
            <path d="m4 7 8 6 8-6"/>
          </svg>
        </span>
        <div class="setting-main">
          <div class="setting-title">登录邮箱</div>
          <div class="setting-value" :title="info?.email || ''">{{ info?.email || "未绑定邮箱" }}</div>
          <div class="setting-desc">用于登录和接收通知</div>
        </div>
      </div>
      <div class="row-divider"/>

      <div class="setting-item">
        <span class="setting-icon setting-icon--violet">
          <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor"
               stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <rect x="3" y="5" width="18" height="16" rx="2.5"/>
            <path d="M16 3v4M8 3v4M3 10h18"/>
          </svg>
        </span>
        <div class="setting-main">
          <div class="setting-title">注册时间</div>
          <div class="setting-value setting-value--plain">{{ formatTime(info?.createTime) }}</div>
        </div>
      </div>
    </div>

    <div class="section-title">
      <span class="section-title__bar" aria-hidden="true"/>
      <span>账号安全</span>
    </div>
    <div class="settings-card">
      <div class="setting-item">
        <span class="setting-icon setting-icon--green">
          <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor"
               stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <rect x="4" y="10" width="16" height="10" rx="2.5"/>
            <path d="M8 10V7a4 4 0 0 1 8 0v3"/>
          </svg>
        </span>
        <div class="setting-main">
          <div class="setting-title">登录密码</div>
          <div class="setting-desc">建议定期更换密码，保护账号安全</div>
        </div>
        <button type="button" class="setting-action" @click="openChangePassword">修改</button>
      </div>
    </div>

    <button type="button" class="logout-btn" @click="onLogout">
      <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor"
           stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4"/>
        <path d="M15 8l4 4-4 4M19 12H9"/>
      </svg>
      退出登录
    </button>

    <!-- 编辑资料抽屉 -->
    <van-popup
        teleport="body"
      v-model:show="editVisible"
        position="bottom"
        round
        safe-area-inset-bottom
        :close-on-click-overlay="false"
        class="profile-popup"
    >
      <div class="profile-sheet">
        <div class="profile-sheet__handle" aria-hidden="true"/>
        <button type="button" class="profile-sheet__close" aria-label="关闭" @click="editVisible = false">
          <van-icon name="cross"/>
        </button>
        <div class="profile-sheet__header">
          <div class="profile-sheet__icon">
            <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor"
                 stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <circle cx="12" cy="8" r="4"/>
              <path d="M4 21a8 8 0 0 1 16 0"/>
            </svg>
          </div>
          <div>
            <h3 class="profile-sheet__title">编辑个人资料</h3>
            <p class="profile-sheet__desc">修改昵称、性别和个人简介</p>
          </div>
        </div>
        <div class="profile-sheet__body">
          <div class="profile-form">
            <div class="profile-form-item">
              <label class="profile-form-label">昵称<span class="profile-form-required">*</span></label>
              <van-field
                  v-model="form.nickName"
                  class="bomaos-vant-field"
                  :border="false"
                  maxlength="50"
                  show-word-limit
                  clearable
                  placeholder="请输入昵称"
              />
            </div>
            <div class="profile-form-item">
              <label class="profile-form-label">性别</label>
              <van-radio-group v-model="form.sex" direction="horizontal" class="sex-options">
                <van-radio
                    v-for="option in sexOptions"
                    :key="option.value"
                    :name="option.value"
                    class="sex-option"
                    :class="{ 'is-active': form.sex === option.value }"
                >
                  {{ option.label }}
                </van-radio>
              </van-radio-group>
            </div>
            <div class="profile-form-item">
              <label class="profile-form-label">个人简介</label>
              <van-field
                  v-model="form.introduction"
                  type="textarea"
                  class="bomaos-vant-field bomaos-vant-field--textarea"
                  :border="false"
                  maxlength="500"
                  show-word-limit
                  rows="3"
                  autosize
                  placeholder="介绍一下自己吧"
              />
            </div>
          </div>
          <div class="sheet-actions">
            <van-button block class="sheet-btn" @click="editVisible = false">取消</van-button>
            <van-button
                block
                type="primary"
                class="sheet-btn sheet-btn--primary"
                :loading="saving"
                :disabled="saving"
                @click="saveProfile"
            >
              {{ saving ? '保存中...' : '保存修改' }}
            </van-button>
          </div>
        </div>
      </div>
    </van-popup>

    <!-- 修改密码抽屉 -->
    <van-popup
        teleport="body"
      v-model:show="passwordVisible"
        position="bottom"
        round
        safe-area-inset-bottom
        :close-on-click-overlay="false"
        class="profile-popup"
    >
      <div class="profile-sheet">
        <div class="profile-sheet__handle" aria-hidden="true"/>
        <button type="button" class="profile-sheet__close" aria-label="关闭" @click="passwordVisible = false">
          <van-icon name="cross"/>
        </button>
        <div class="profile-sheet__header">
          <div class="profile-sheet__icon">
            <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor"
                 stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <rect x="4" y="10" width="16" height="10" rx="2.5"/>
              <path d="M8 10V7a4 4 0 0 1 8 0v3"/>
            </svg>
          </div>
          <div>
            <h3 class="profile-sheet__title">修改密码</h3>
            <p class="profile-sheet__desc">定期更换密码，保护您的账号安全</p>
          </div>
        </div>
        <div class="profile-sheet__body">
          <div class="profile-form">
            <div class="profile-form-item">
              <label class="profile-form-label">当前密码<span class="profile-form-required">*</span></label>
              <van-field
                  v-model="passwordForm.oldPassword"
                  :type="passwordShown.old ? 'text' : 'password'"
                  class="bomaos-vant-field"
                  :border="false"
                  maxlength="64"
                  placeholder="请输入当前密码"
              >
                <template #right-icon>
                  <van-icon
                      :name="passwordShown.old ? 'eye-o' : 'closed-eye'"
                      @click="passwordShown.old = !passwordShown.old"
                  />
                </template>
              </van-field>
            </div>
            <div class="profile-form-item">
              <label class="profile-form-label">新密码<span class="profile-form-required">*</span></label>
              <van-field
                  v-model="passwordForm.password"
                  :type="passwordShown.password ? 'text' : 'password'"
                  class="bomaos-vant-field"
                  :border="false"
                  maxlength="64"
                  placeholder="6-64位，不能包含空格"
              >
                <template #right-icon>
                  <van-icon
                      :name="passwordShown.password ? 'eye-o' : 'closed-eye'"
                      @click="passwordShown.password = !passwordShown.password"
                  />
                </template>
              </van-field>
            </div>
            <div class="profile-form-item">
              <label class="profile-form-label">确认新密码<span class="profile-form-required">*</span></label>
              <van-field
                  v-model="passwordForm.confirmPassword"
                  :type="passwordShown.confirm ? 'text' : 'password'"
                  class="bomaos-vant-field"
                  :border="false"
                  maxlength="64"
                  placeholder="请再次输入新密码"
              >
                <template #right-icon>
                  <van-icon
                      :name="passwordShown.confirm ? 'eye-o' : 'closed-eye'"
                      @click="passwordShown.confirm = !passwordShown.confirm"
                  />
                </template>
              </van-field>
            </div>
          </div>
          <div class="sheet-actions">
            <van-button block class="sheet-btn" @click="passwordVisible = false">取消</van-button>
            <van-button
                block
                type="primary"
                class="sheet-btn sheet-btn--primary"
                :loading="passwordSaving"
                :disabled="passwordSaving"
                @click="submitChangePassword"
            >
              {{ passwordSaving ? '提交中...' : '确认修改' }}
            </van-button>
          </div>
        </div>
      </div>
    </van-popup>

  </div>
</template>

<style scoped lang="less">
.mobile-profile {
  min-height: 100%;
  padding: 12px 12px 24px;
  background: var(--bomaos-back);
}

.profile-hero {
  position: relative;
  overflow: hidden;
  padding: 18px 16px;
  border-radius: 18px;
  background: linear-gradient(135deg, var(--bg-gradient-from) 0%, var(--bg-gradient-to) 100%);
  box-shadow: 0 10px 24px -12px color-mix(in srgb, var(--bg-gradient-from) 72%, transparent);
  color: #fff;
}

.profile-hero__circle {
  position: absolute;
  border-radius: 50%;
  pointer-events: none;

  &--one {
    top: -68px;
    right: -42px;
    width: 160px;
    height: 160px;
    background: rgba(255, 255, 255, 0.1);
  }

  &--two {
    right: 58px;
    bottom: -70px;
    width: 116px;
    height: 116px;
    background: rgba(255, 255, 255, 0.06);
  }
}

.profile-hero__main {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: 14px;
}

.avatar-box {
  position: relative;
  flex-shrink: 0;
  width: 72px;
  height: 72px;
  cursor: pointer;

  :deep(.van-image) {
    display: block;
    overflow: hidden;
    border: 2px solid rgba(255, 255, 255, 0.88);
    border-radius: 50%;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.16);
  }
}

.camera-badge {
  position: absolute;
  right: -2px;
  bottom: -2px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 25px;
  height: 25px;
  border: 2px solid rgba(255, 255, 255, 0.92);
  border-radius: 50%;
  background: var(--bomaos-color-primary);
  color: #fff;

  &.is-loading {
    opacity: 0.86;
  }
}

.hidden-input {
  display: none;
}

.profile-hero__info {
  flex: 1;
  min-width: 0;
}

.profile-hero__name-row {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.profile-hero__name {
  min-width: 0;
  overflow: hidden;
  color: #fff;
  font-size: 18px;
  font-weight: 700;
  line-height: 1.35;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.hero-edit-btn {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 3px;
  height: 26px;
  padding: 0 9px;
  border: 1px solid rgba(255, 255, 255, 0.28);
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.16);
  color: #fff;
  font-family: inherit;
  font-size: 11px;
  font-weight: 500;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;

  &:active {
    opacity: 0.8;
  }
}

.profile-hero__intro {
  margin-top: 5px;
  overflow: hidden;
  color: rgba(255, 255, 255, 0.82);
  font-size: 12px;
  line-height: 1.45;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.profile-hero__email {
  display: flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
  margin-top: 6px;
  color: rgba(255, 255, 255, 0.86);
  font-size: 12px;

  svg {
    flex: none;
  }

  span {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.profile-hero__badges {
  margin-top: 7px;
}

.hero-badge {
  display: inline-flex;
  align-items: center;
  height: 20px;
  padding: 0 8px;
  border-radius: 999px;
  font-size: 10px;
  font-weight: 600;
  line-height: 1.4;
}

.hero-badge--vip {
  background: linear-gradient(135deg, #ffd666, #ffb020);
  color: #5b3a00;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.12);
}

.section-title {
  display: flex;
  align-items: center;
  gap: 7px;
  margin: 18px 4px 9px;
  color: var(--bomaos-text-color);
  font-size: 14px;
  font-weight: 600;
}

.section-title__bar {
  width: 3px;
  height: 14px;
  border-radius: 999px;
  background: var(--bomaos-color-primary);
}

.settings-card {
  padding: 0 14px;
  border: var(--bomaos-border-color);
  border-radius: 14px;
  background: var(--bomaos-background-color);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.03);
}

.setting-item {
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 14px 0;
}

.setting-icon {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border-radius: 10px;
}

.setting-icon--amber {
  color: #f5b942;
  background: rgba(245, 185, 66, 0.14);
}

.setting-icon--blue {
  color: #4f9dff;
  background: rgba(79, 157, 255, 0.14);
}

.setting-icon--violet {
  color: #a78bfa;
  background: rgba(167, 139, 250, 0.16);
}

.setting-icon--green {
  color: #4ade80;
  background: rgba(74, 222, 128, 0.14);
}

.setting-main {
  flex: 1;
  min-width: 0;
}

.setting-title {
  color: var(--bomaos-text-color);
  font-size: 14px;
  font-weight: 500;
  line-height: 1.4;
}

.setting-value {
  margin-top: 3px;
  overflow: hidden;
  color: var(--bomaos-text-color-2);
  font-size: 13px;
  line-height: 1.45;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.setting-value--plain {
  color: var(--bomaos-text-color-2);
}

.setting-desc {
  margin-top: 3px;
  color: var(--bomaos-text-color-3);
  font-size: 11px;
  line-height: 1.45;
}

.setting-action {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  height: 30px;
  padding: 0 13px;
  border: 1px solid transparent;
  border-radius: 999px;
  background: var(--bomaos-color-2);
  color: var(--bomaos-color-primary);
  font-family: inherit;
  font-size: 12px;
  font-weight: 500;
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;

  &:active:not(:disabled) {
    opacity: 0.78;
  }

  &:disabled {
    background: var(--bomaos-gray-2);
    color: var(--bomaos-text-color-3);
    cursor: not-allowed;
    opacity: 0.7;
  }
}

.setting-tag {
  display: inline-flex;
  flex: none;
  align-items: center;
  height: 24px;
  padding: 0 9px;
  border-radius: 999px;
  background: var(--bomaos-gray-2);
  color: var(--bomaos-text-color-2);
  font-size: 11px;
  font-weight: 500;

  &.is-vip {
    background: rgba(245, 185, 66, 0.16);
    color: #d89614;
  }
}

.row-divider {
  height: 0;
  border-top: var(--bomaos-border-color);
}

.logout-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  box-sizing: border-box;
  width: 100%;
  height: 46px;
  margin-top: 20px;
  border: 1px solid rgba(208, 48, 80, 0.22);
  border-radius: 14px;
  background: rgba(208, 48, 80, 0.08);
  color: #d03050;
  font-family: inherit;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;

  &:active {
    opacity: 0.8;
  }
}

html.dark .logout-btn {
  border-color: rgba(248, 113, 113, 0.24);
  background: rgba(248, 113, 113, 0.1);
  color: #f87171;
}

/* 底部抽屉 */
.profile-sheet {
  position: relative;
  max-height: 88vh;
  overflow-y: auto;
  background: var(--bomaos-background-color);
  color: var(--bomaos-text-color);
  -webkit-overflow-scrolling: touch;
}

.profile-sheet__handle {
  width: 36px;
  height: 4px;
  margin: 9px auto 0;
  border-radius: 999px;
  background: var(--bomaos-gray-5);
}

.profile-sheet__close {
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

.profile-sheet__header {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 18px 0;
  padding-right: 52px;
}

.profile-sheet__icon {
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

.profile-sheet__title {
  margin: 0;
  color: var(--bomaos-text-color);
  font-size: 18px;
  font-weight: 700;
  line-height: 1.3;
}

.profile-sheet__desc {
  margin: 4px 0 0;
  color: var(--bomaos-text-color-3);
  font-size: 12px;
  line-height: 1.4;
}

.profile-sheet__body {
  padding: 16px 18px 18px;
}

.profile-form-item {
  margin-bottom: 14px;

  &:last-child {
    margin-bottom: 0;
  }
}

.profile-form-label {
  display: flex;
  align-items: center;
  gap: 3px;
  margin-bottom: 7px;
  color: var(--bomaos-text-color);
  font-size: 13px;
  font-weight: 600;
  line-height: 1.4;
}

.profile-form-required {
  color: #f56c6c;
}

.sex-options {
  display: flex;
  gap: 8px;
  width: 100%;
}

.sex-option {
  display: inline-flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  height: 40px;
  border: 1px solid var(--bomaos-gray-4);
  border-radius: 11px;
  background: var(--bomaos-gray-1);
  cursor: pointer;
  transition: border-color 0.18s ease, background-color 0.18s ease;

  :deep(.van-radio__icon) {
    display: none;
  }

  :deep(.van-radio__label) {
    margin-left: 0;
    color: var(--bomaos-text-color-2);
    font-size: 13px;
    font-weight: 500;
    line-height: 1;
  }

  &.is-active {
    border-color: var(--bomaos-color-primary);
    background: var(--bomaos-color-2);

    :deep(.van-radio__label) {
      color: var(--bomaos-color-primary);
      font-weight: 600;
    }
  }
}

.email-hint {
  display: flex;
  align-items: flex-start;
  gap: 7px;
  margin-top: 12px;
  padding: 10px 12px;
  border: 1px solid var(--bomaos-color-primary-border);
  border-radius: 12px;
  background: var(--bomaos-color-2);
  color: var(--bomaos-text-color-2);
  font-size: 12px;
  line-height: 1.6;

  svg {
    flex: none;
    margin-top: 2px;
    color: var(--bomaos-color-primary);
  }
}

.sheet-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 18px;
}

.sheet-btn {
  flex: 1;
  height: 46px;
  margin: 0;
  border-radius: 13px;
  font-family: inherit;
  font-size: 14px;
  font-weight: 600;
}

.sheet-btn--primary {
  flex: 1.35;
  border: 0;
  background: linear-gradient(135deg, var(--bg-gradient-from) 0%, var(--bg-gradient-to) 100%);
  box-shadow: 0 6px 14px -6px color-mix(in srgb, var(--bg-gradient-from) 65%, transparent);
}

.appearance-card {
  padding-bottom: 16px;
}

.appearance-theme-row {
  flex-wrap: wrap;
}

.brand-picker {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  width: 100%;
  margin-top: 4px;
  padding-left: 45px;
}

.brand-dot {
  width: 20px;
  height: 20px;
  padding: 0;
  border: none;
  border-radius: 50%;
  cursor: pointer;
  transition: transform 0.15s ease, box-shadow 0.15s ease;

  &:disabled {
    cursor: default;
    opacity: 0.6;
  }

  &.active {
    box-shadow: 0 0 0 2px var(--bomaos-background-color),
      0 0 0 4px var(--bomaos-color-primary);
  }
}

.brand-custom {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  color: var(--bomaos-text-color-3);
  border: 1px dashed var(--bomaos-gray-5);
  border-radius: 50%;
  font-size: 14px;
  cursor: pointer;
  transition: color 0.15s ease, border-color 0.15s ease;

  &:hover {
    color: var(--bomaos-color-primary);
    border-color: var(--bomaos-color-primary);
  }

  input[type='color'] {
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

.skin-options {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 6px;
  margin-top: 12px;
}

.skin-option {
  display: flex;
  flex-direction: column;
  gap: 6px;
  color: var(--bomaos-text-color-3);
  background: transparent;
  border: 0;
  font: inherit;
  cursor: pointer;

  &:disabled {
    cursor: default;
    opacity: 0.6;
  }

  &.active {
    color: var(--bomaos-color-primary);
  }
}

.skin-option__preview {
  display: block;
  width: 100%;
  aspect-ratio: 16 / 10;
  background-position: center;
  background-size: cover;
  border-radius: 7px;
  transition: transform 0.18s ease, box-shadow 0.18s ease;

  .skin-option.active & {
    box-shadow: 0 0 0 2px var(--bomaos-background-color),
      0 0 0 4px var(--bomaos-color-primary);
  }
}

.skin-option__preview--custom {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--bomaos-text-color-3);
  background-color: var(--skin-surface-subtle, rgba(255, 255, 255, 0.32));
  border: 1px dashed var(--bomaos-gray-5);
  box-shadow: none;

  &.has-image {
    color: #fff;
    border-style: solid;
  }
}

.skin-option__custom-tag {
  padding: 2px 6px;
  color: #fff;
  background: rgba(0, 0, 0, 0.45);
  border-radius: 999px;
  font-size: 10px;
  line-height: 1.4;
}

.skin-option__label {
  font-size: 10px;
  line-height: 1.2;
  text-align: center;
  white-space: nowrap;
}
</style>
