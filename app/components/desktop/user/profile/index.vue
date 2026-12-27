<script setup lang="ts">
import dayjs from "dayjs";
import {useMessage} from "naive-ui";
import {
  BgColorsOutlined,
  CalendarOutlined,
  CameraOutlined,
  CrownOutlined,
  EditOutlined,
  FormatPainterOutlined,
  LoadingOutlined,
  LockOutlined,
  MailOutlined,
  PlusOutlined,
  SafetyCertificateOutlined,
  SkinOutlined,
  UserOutlined
} from "@ant-design/icons-vue";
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

const message = useMessage();
const memberStore = useMemberStore();
const { info } = storeToRefs(memberStore);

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
// 自定义背景上传完成后，从当初点击的皮肤选项位置开始扩散
const pendingCustomSkinOrigin = ref<SkinTransitionOrigin | null>(null);

const sameColor = (a?: string, b?: string) =>
    (a || '').toLowerCase() === (b || '').toLowerCase();

/** 点击色块后立即生效并自动保存，失败时回滚到上一次的颜色 */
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
    // 防止期间其他 fetchMemberInfo 返回旧值把 cookie 覆盖回去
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

/** 原生取色器选完后保存，避免拖动过程中频繁请求接口 */
const onCustomThemeColor = (event: Event) => {
  const value = (event.target as HTMLInputElement).value;
  selectThemeColor(value);
};

/** 切换皮肤：以点击的皮肤项为圆心扩散切换并自动保存，失败回滚 */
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

/** 有自定义背景时优先切回该皮肤；已在该皮肤时再点则更换背景 */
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

/** 取点击的皮肤选项中心作为圆形扩散的圆心 */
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

/** 上传自定义背景，成功后从自定义皮肤选项位置扩散切换到自定义皮肤 */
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
  fileInput.value?.click();
};

const onAvatarChange = async (event: Event) => {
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

const updateEditVisible = (value: boolean) => {
  editVisible.value = value;
};

const saveProfile = async () => {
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

const openChangePassword = () => {
  passwordForm.oldPassword = "";
  passwordForm.password = "";
  passwordForm.confirmPassword = "";
  passwordVisible.value = true;
};

const updatePasswordVisible = (value: boolean) => {
  passwordVisible.value = value;
};

const submitChangePassword = async () => {
  if (!passwordForm.oldPassword.trim()) {
    message.warning("请输入当前密码");
    return;
  }
  const password = passwordForm.password;
  if (password.length < 8 || password.length > 32) {
    message.warning("新密码需为8-32位");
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
</script>

<template>
  <div class="profile-settings">
    <div class="profile-card">
      <span class="profile-card__circle profile-card__circle--one" aria-hidden="true"></span>
      <span class="profile-card__circle profile-card__circle--two" aria-hidden="true"></span>
      <div class="avatar-box" @click="chooseAvatar">
        <n-avatar
            round
            :size="84"
            object-fit="cover"
            :src="info?.avatar || '/assets/images/avatar.svg'"
            fallback-src="/assets/images/avatar.svg"
        />
        <div class="camera-badge" :class="{ 'is-loading': avatarUploading }">
          <loading-outlined v-if="avatarUploading" spin/>
          <camera-outlined v-else/>
        </div>
        <input
            ref="fileInput"
            class="hidden-input"
            type="file"
            accept="image/*"
            @change="onAvatarChange"
        />
      </div>

      <div class="profile-info">
        <div class="name-row">
          <span class="name">{{ info?.nickName || "未设置昵称" }}</span>
          <button type="button" class="profile-edit-btn" @click="openEdit">
            <edit-outlined/>
            <span>编辑个人资料</span>
          </button>
        </div>
        <div class="subtitle">
          {{ info?.introduction || "暂未填写个人简介" }}
        </div>
        <div class="email-row">
          <mail-outlined/>
          <span>{{ info?.email || "未绑定邮箱" }}</span>
        </div>
      </div>
    </div>

    <div class="section-title">
      <span class="section-title__bar" aria-hidden="true"/>
      <span>个性装扮</span>
    </div>
    <div class="settings-card appearance-card">
      <div class="setting-row theme-row">
        <span class="row-icon"><bg-colors-outlined/></span>
        <div class="setting-row-text">
          <div class="setting-row-title">主题色</div>
          <div class="setting-row-desc">自定义界面强调色</div>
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
            <format-painter-outlined/>
            <input
                type="color"
                :value="primaryColor"
                :disabled="themeSaving"
                @change="onCustomThemeColor"
            />
          </label>
        </div>
      </div>

      <div class="row-divider"></div>
      <div class="setting-row skin-row">
        <span class="row-icon"><skin-outlined/></span>
        <div class="setting-row-text">
          <div class="setting-row-title">皮肤</div>
          <div class="setting-row-desc">卡通背景搭配半透明卡片，选择后自动保存</div>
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
            <loading-outlined v-if="customSkinUploading" spin/>
            <plus-outlined v-else-if="!skinStore.background"/>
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
      <safety-certificate-outlined class="section-icon"/>
      <span>账号信息</span>
    </div>
    <div class="settings-card">
      <div class="setting-row">
        <span class="row-icon"><crown-outlined/></span>
        <div class="setting-row-text">
          <div class="setting-row-title">会员状态</div>
          <div class="setting-row-desc">当前账号的会员身份</div>
        </div>
        <n-tag :type="isAgent ? 'warning' : 'default'" :bordered="false">
          {{ memberLabel }}
        </n-tag>
      </div>
      <div class="row-divider"></div>
      <div class="setting-row">
        <span class="row-icon"><mail-outlined/></span>
        <div class="setting-row-text">
          <div class="setting-row-title">登录邮箱</div>
          <div class="setting-row-desc">用于登录和接收通知</div>
        </div>
        <span class="row-value">{{ info?.email || "-" }}</span>
      </div>
      <div class="row-divider"></div>
      <div class="setting-row">
        <span class="row-icon"><calendar-outlined/></span>
        <div class="setting-row-text">
          <div class="setting-row-title">注册时间</div>
          <div class="setting-row-desc">账号创建时间</div>
        </div>
        <span class="row-value">{{ formatTime(info?.createTime) }}</span>
      </div>
    </div>

    <div class="section-title">
      <lock-outlined class="section-icon"/>
      <span>账号安全</span>
    </div>
    <div class="settings-card">
      <div class="setting-row">
        <span class="row-icon"><lock-outlined/></span>
        <div class="setting-row-text">
          <div class="setting-row-title">登录密码</div>
          <div class="setting-row-desc">建议定期更换密码，保护账号安全</div>
        </div>
        <n-button size="small" secondary type="primary" @click="openChangePassword">
          修改密码
        </n-button>
      </div>
    </div>

    <n-modal
        :show="editVisible"
        preset="dialog"
        :showIcon="false"
        :closable="true"
        :mask-closable="false"
        :block-scroll="false"
        style="width: 400px; padding: 0; border-radius: 15px; line-height: 1.2; overflow: hidden;"
        :on-update:show="updateEditVisible"
        :z-index="1000"
        aria-label="编辑个人资料"
    >
      <h3 style="margin-left: 20px; margin-top: 18px;">编辑个人资料</h3>
      <van-divider/>
      <div style="margin: 20px">
        <n-form label-placement="top" :show-feedback="false">
          <n-form-item label="昵称" required>
            <n-input
                v-model:value="form.nickName"
                maxlength="50"
                show-count
                clearable
                placeholder="请输入昵称"
            />
          </n-form-item>
          <n-form-item label="性别" style="margin-top: 16px">
            <n-radio-group v-model:value="form.sex">
              <n-radio :value="0">保密</n-radio>
              <n-radio :value="1">男</n-radio>
              <n-radio :value="2">女</n-radio>
            </n-radio-group>
          </n-form-item>
          <n-form-item label="个人简介" style="margin-top: 16px">
            <n-input
                v-model:value="form.introduction"
                type="textarea"
                :autosize="{ minRows: 3, maxRows: 6 }"
                maxlength="500"
                show-count
                placeholder="介绍一下自己吧"
            />
          </n-form-item>
          <n-form-item label="登录邮箱" style="margin-top: 16px">
            <n-input :value="info?.email" disabled/>
          </n-form-item>
        </n-form>
        <div class="dialog-actions">
          <n-button @click="editVisible = false">取消</n-button>
          <n-button type="primary" :loading="saving" @click="saveProfile">
            保存
          </n-button>
        </div>
      </div>
    </n-modal>

    <n-modal
        :show="passwordVisible"
        preset="dialog"
        :showIcon="false"
        :closable="true"
        :mask-closable="false"
        :block-scroll="false"
        style="width: 400px; padding: 0; border-radius: 15px; line-height: 1.2; overflow: hidden;"
        :on-update:show="updatePasswordVisible"
        :z-index="1000"
        aria-label="修改密码"
    >
      <h3 style="margin-left: 20px; margin-top: 18px;">修改密码</h3>
      <van-divider/>
      <div style="margin: 20px">
        <n-form label-placement="top" :show-feedback="false">
          <n-form-item label="当前密码" required>
            <n-input
                v-model:value="passwordForm.oldPassword"
                type="password"
                show-password
                maxlength="32"
                placeholder="请输入当前密码"
            />
          </n-form-item>
          <n-form-item label="新密码" required style="margin-top: 16px">
            <n-input
                v-model:value="passwordForm.password"
                type="password"
                show-password
                maxlength="32"
                placeholder="8-32位，不能包含空格"
            />
          </n-form-item>
          <n-form-item label="确认新密码" required style="margin-top: 16px">
            <n-input
                v-model:value="passwordForm.confirmPassword"
                type="password"
                show-password
                maxlength="32"
                placeholder="请再次输入新密码"
            />
          </n-form-item>
        </n-form>
        <div class="dialog-actions">
          <n-button @click="passwordVisible = false">取消</n-button>
          <n-button
              type="primary"
              :loading="passwordSaving"
              @click="submitChangePassword"
          >
            确认修改
          </n-button>
        </div>
      </div>
    </n-modal>
  </div>
</template>

<style scoped lang="less">
.profile-settings {
  display: flex;
  flex-direction: column;
  padding-bottom: 10px;
}

.section-title {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 16px 0 12px;
  font-size: 15px;
  font-weight: 700;
  color: var(--bomaos-text-color);

  &:first-of-type {
    margin-top: 16px;
  }
}

.section-title__bar {
  width: 4px;
  height: 16px;
  border-radius: 999px;
  background: linear-gradient(180deg, var(--bg-gradient-from), var(--bg-gradient-to));
}

.profile-card {
  position: relative;
  display: flex;
  align-items: center;
  gap: 20px;
  overflow: hidden;
  padding: 22px 24px;
  border-radius: 18px;
  background: linear-gradient(135deg, var(--bg-gradient-from) 0%, var(--bg-gradient-to) 100%);
  box-shadow: 0 12px 28px -16px color-mix(in srgb, var(--bg-gradient-from) 75%, transparent);
  color: #fff;
}

.profile-card__circle {
  position: absolute;
  border-radius: 50%;
  pointer-events: none;

  &--one {
    top: -70px;
    right: -46px;
    width: 168px;
    height: 168px;
    background: rgba(255, 255, 255, 0.1);
  }

  &--two {
    right: 64px;
    bottom: -74px;
    width: 122px;
    height: 122px;
    background: rgba(255, 255, 255, 0.06);
  }
}

.avatar-box {
  position: relative;
  z-index: 1;
  flex-shrink: 0;
  width: 86px;
  height: 86px;
  cursor: pointer;
  border: 2px solid rgba(255, 255, 255, 0.88);
  border-radius: 50%;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.16);

  :deep(.n-avatar) {
    display: block;
    background-color: rgba(255, 255, 255, 0.92);
  }

  :deep(.n-avatar img) {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
}

.camera-badge {
  position: absolute;
  right: -3px;
  bottom: -3px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  color: #fff;
  background: var(--bomaos-color-primary);
  border: 2px solid rgba(255, 255, 255, 0.92);
  border-radius: 50%;
  font-size: 13px;
  transition: transform 0.15s ease;

  &:hover {
    transform: scale(1.08);
  }

  &.is-loading {
    opacity: 0.85;
  }
}

.hidden-input {
  display: none;
}

.profile-info {
  position: relative;
  z-index: 1;
  flex: 1;
  min-width: 0;
}

.name-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}

.name {
  font-size: 20px;
  font-weight: 700;
  color: #fff;
}

.profile-edit-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 28px;
  padding: 0 10px;
  border: 1px solid rgba(255, 255, 255, 0.28);
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.16);
  color: #fff;
  font-family: inherit;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  transition: background-color 0.18s ease;

  &:hover {
    background: rgba(255, 255, 255, 0.24);
  }
}

.subtitle {
  margin-top: 7px;
  overflow: hidden;
  color: rgba(255, 255, 255, 0.82);
  font-size: 13px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.email-row {
  display: flex;
  align-items: center;
  gap: 5px;
  margin-top: 6px;
  color: rgba(255, 255, 255, 0.82);
  font-size: 12px;
}

.settings-card {
  box-sizing: border-box;
  padding: 0 18px;
  border: var(--bomaos-border-color);
  border-radius: 16px;
  background: var(--bomaos-background-color);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.03);
}

.setting-row {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 16px 2px;
}

.row-icon {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  border-radius: 9px;
  background: var(--bomaos-color-2);
  color: var(--bomaos-color-primary);
  font-size: 16px;
}

.setting-row-text {
  flex: 1;
  min-width: 0;
}

.setting-row-title {
  color: var(--bomaos-text-color);
  font-size: 14px;
  font-weight: 600;
}

.setting-row-desc {
  margin-top: 3px;
  color: var(--bomaos-text-color-3);
  font-size: 12px;
}

.row-value {
  flex-shrink: 0;
  color: var(--bomaos-text-color-2);
  font-size: 14px;
}

.row-divider {
  height: 0;
  border-top: var(--bomaos-border-color);
}

.theme-row {
  gap: 12px;
}

.brand-picker {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 10px;
  margin-left: auto;
}

.brand-dot {
  width: 22px;
  height: 22px;
  padding: 0;
  border: none;
  border-radius: 50%;
  cursor: pointer;
  transition: transform 0.15s ease, box-shadow 0.15s ease;

  &:hover:not(:disabled) {
    transform: scale(1.12);
  }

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
  width: 26px;
  height: 26px;
  color: var(--bomaos-text-color-3);
  border: 1px dashed var(--bomaos-gray-5);
  border-radius: 50%;
  font-size: 15px;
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

.appearance-card {
  padding-bottom: 16px;
}

.skin-options {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 8px;
  margin-top: 12px;
}

.skin-option {
  display: flex;
  flex-direction: column;
  gap: 7px;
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
  border-radius: 10px;
  transition: transform 0.18s ease, box-shadow 0.18s ease;

  .skin-option:hover:not(:disabled) & {
    transform: translateY(-2px);
  }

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

  :deep(.anticon) {
    font-size: 16px;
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
  font-size: 12px;
  line-height: 1.2;
  text-align: center;
  white-space: nowrap;
}

.dialog-actions {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  margin-top: 20px;
}

@media (max-width: 1100px) {
  .skin-options {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}
</style>