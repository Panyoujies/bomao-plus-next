<script setup lang="ts">
import { useSettingStore } from '~/store/useSettingStore';
import type { StoreSetting } from '~/api/settings/store-setting/model';

interface MemberBenefitItem {
  title?: string;
  description?: string;
}

const setting = useSettingStore().setting as StoreSetting;

const memberDescription = computed(() =>
  String(setting.memberBenefitsDescription || '').trim()
);

const memberBenefits = computed<MemberBenefitItem[]>(() => {
  const raw = String(setting.memberBenefitsJson || '').trim();
  if (!raw) {
    return [];
  }
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed.filter(
      (item): item is MemberBenefitItem =>
        !!item &&
        typeof item === 'object' &&
        (!!String(item.title || '').trim() ||
          !!String(item.description || '').trim())
    );
  } catch (error) {
    console.error(error);
    return [];
  }
});
</script>

<template>
  <div class="member-page">
    <mobile-user-join-agent-my-agent />

    <section v-if="memberDescription" class="member-description-card">
      <div class="member-description-card__head">
        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor"
             stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="9"/>
          <path d="M12 11v5M12 8h.01"/>
        </svg>
        <span>会员权益说明</span>
      </div>
      <div class="member-description-card__body" v-html="memberDescription"></div>
    </section>

    <mobile-user-join-agent-open-minded />

    <section v-if="memberBenefits.length" class="member-benefits">
      <div class="member-section-head">
        <div>
          <h2 class="member-section-head__title">会员权益</h2>
          <p class="member-section-head__desc">开通会员即可尊享以下专属权益</p>
        </div>
      </div>
      <div class="member-benefit-grid">
        <div
            v-for="(item, index) in memberBenefits"
            :key="index"
            class="member-benefit-card"
        >
          <div class="member-benefit-card__icon" aria-hidden="true">
            <svg v-if="index % 4 === 0" viewBox="0 0 24 24" width="20" height="20" fill="none"
                 stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
              <path d="M4 8.5 8.5 12 12 5l3.5 7L20 8.5l-1.6 9.2H5.6L4 8.5Z"/>
              <path d="M6 20h12"/>
            </svg>
            <svg v-else-if="index % 4 === 1" viewBox="0 0 24 24" width="20" height="20" fill="none"
                 stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
              <path d="m12 3 1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3Z"/>
              <path d="m19 16 .8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16Z"/>
            </svg>
            <svg v-else-if="index % 4 === 2" viewBox="0 0 24 24" width="20" height="20" fill="none"
                 stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
              <rect x="3.5" y="8" width="17" height="12" rx="2.5"/>
              <path d="M12 8v12M3.5 12.5h17"/>
              <path d="M8 8c-1.8 0-3-1-3-2.4C5 4.2 6.1 3.5 7.2 4 9 4.7 10.5 6.4 12 8c1.5-1.6 3-3.3 4.8-4 1.1-.5 2.2.2 2.2 1.6C19 7 17.8 8 16 8"/>
            </svg>
            <svg v-else viewBox="0 0 24 24" width="20" height="20" fill="none"
                 stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
              <path d="M12 3 5 6v5.5c0 4.1 2.9 7.8 7 9.5 4.1-1.7 7-5.4 7-9.5V6l-7-3Z"/>
              <path d="m9 12 2 2 4-4"/>
            </svg>
          </div>
          <h3 class="member-benefit-card__title">{{ item.title }}</h3>
          <p class="member-benefit-card__desc">{{ item.description }}</p>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped lang="less">
.member-page {
  display: flex;
  flex-direction: column;
  gap: 14px;
  box-sizing: border-box;
  padding: 14px 15px 24px;
}

.member-description-card {
  padding: 13px 14px;
  border: var(--bomaos-border-color);
  border-radius: 16px;
  background-color: var(--bomaos-background-color);
}

.member-description-card__head {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 8px;
  color: var(--bomaos-text-color);
  font-size: 13px;
  font-weight: 600;
  line-height: 1.4;

  svg {
    flex-shrink: 0;
    color: var(--bomaos-color-primary);
  }
}

.member-description-card__body {
  color: var(--bomaos-text-color-2);
  font-size: 12px;
  line-height: 1.7;
  overflow-wrap: anywhere;

  :deep(p) {
    margin: 0 0 6px;

    &:last-child {
      margin-bottom: 0;
    }
  }

  :deep(img) {
    max-width: 100%;
    height: auto;
    border-radius: 8px;
  }
}

.member-benefits {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.member-section-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 10px;
  padding: 2px 2px 0;
}

.member-section-head__title {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  color: var(--bomaos-text-color);
  font-size: 16px;
  font-weight: 700;
  line-height: 1.4;

  &::before {
    content: "";
    width: 4px;
    height: 16px;
    border-radius: 999px;
    background: linear-gradient(180deg, var(--bg-gradient-from), var(--bg-gradient-to));
  }
}

.member-section-head__desc {
  margin: 4px 0 0 12px;
  color: var(--bomaos-text-color-2);
  font-size: 12px;
  line-height: 1.5;
}

.member-benefit-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.member-benefit-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  box-sizing: border-box;
  min-height: 112px;
  padding: 14px;
  border: var(--bomaos-border-color);
  border-radius: 16px;
  background-color: var(--bomaos-background-color);

  &:only-child {
    grid-column: 1 / -1;
  }
}

.member-benefit-card__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 38px;
  height: 38px;
  border-radius: 12px;
  background: var(--bomaos-color-1);
  color: var(--bomaos-color-primary);
  flex-shrink: 0;
}

.member-benefit-card__title {
  margin: 0;
  color: var(--bomaos-text-color);
  font-size: 14px;
  font-weight: 600;
  line-height: 1.45;
  overflow-wrap: anywhere;
}

.member-benefit-card__desc {
  margin: 0;
  color: var(--bomaos-text-color-2);
  font-size: 12px;
  line-height: 1.65;
  overflow-wrap: anywhere;
  word-break: break-word;
}
</style>
