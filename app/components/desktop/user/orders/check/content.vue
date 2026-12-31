<script setup lang="ts">
import type {OrdersDto} from "~/api/income/orders/model";
import {useMessage} from 'naive-ui';
import {downloadTxtFile} from '~/utils/common-util';
import {copyToClip} from '~/utils/copy';

const message = useMessage();

const props = defineProps<{
  data?: OrdersDto;
}>();

/** 是否实物订单 */
const isPhysical = computed(() => props.data?.shippingType === 2);

/** 是否有卡密使用说明 */
const hasInstructions = computed(() => Boolean(props.data?.instructions?.trim()));

/** 卡密列表：每行一条卡密 */
const cardSecretList = computed(() =>
  String(props.data?.cardSecretInfo ?? '')
    .split(/\r?\n/)
    .map((item) => item.trim())
    .filter(Boolean)
);

const copiedIndex = ref(-1);
let copiedTimer: ReturnType<typeof setTimeout> | null = null;

const markCopied = (index: number) => {
  copiedIndex.value = index;
  if (copiedTimer) {
    clearTimeout(copiedTimer);
  }
  copiedTimer = setTimeout(() => {
    copiedIndex.value = -1;
    copiedTimer = null;
  }, 1800);
};

onBeforeUnmount(() => {
  if (copiedTimer) {
    clearTimeout(copiedTimer);
    copiedTimer = null;
  }
});

const writeClipboard = async (value: string) => {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(value);
    return;
  }
  await copyToClip(value);
};

const onCopySecret = async (secret: string, index: number) => {
  if (!secret) {
    return;
  }
  try {
    await writeClipboard(secret);
    markCopied(index);
    message.success(`第 ${index + 1} 条卡密已复制`);
  } catch {
    try {
      await copyToClip(secret);
      markCopied(index);
      message.success(`第 ${index + 1} 条卡密已复制`);
    } catch {
      message.error('复制失败，请手动选择复制');
    }
  }
};

const onCopyCardKey = async () => {
  const list = cardSecretList.value;
  if (!list.length) {
    message.warning('暂无可复制卡密');
    return;
  }
  try {
    await writeClipboard(list.join('\n'));
    message.success(list.length > 1 ? `已复制全部 ${list.length} 条卡密` : '复制成功');
  } catch {
    try {
      await copyToClip(list.join('\n'));
      message.success(list.length > 1 ? `已复制全部 ${list.length} 条卡密` : '复制成功');
    } catch {
      message.error('复制失败，请手动选择复制');
    }
  }
};

const onDownloadCardKey = () => {
  const list = cardSecretList.value;
  if (!list.length) {
    message.warning('暂无可下载卡密');
    return;
  }
  const orderId = String(props.data?.orderId ?? '').trim();
  const fileName = (orderId || '卡密').replace(/[\\/:*?"<>|]/g, '_');
  downloadTxtFile(list.join('\n'), `${fileName}.txt`);
};
</script>

<template>
  <template v-if="isPhysical">
    <n-descriptions :column="1" bordered label-placement="left" size="small">
      <n-descriptions-item label="收货人">
        {{ data?.receiverName }} {{ data?.receiverPhone }}
      </n-descriptions-item>
      <n-descriptions-item label="收货地址">
        {{ data?.receiverAddress }}
      </n-descriptions-item>
      <n-descriptions-item v-if="data?.shippingCompany" label="物流公司">
        {{ data.shippingCompany }}
      </n-descriptions-item>
      <n-descriptions-item v-if="data?.trackingNumber" label="物流单号">
        {{ data.trackingNumber }}
      </n-descriptions-item>
      <n-descriptions-item v-if="data?.shippedTime" label="发货时间">
        {{ data.shippedTime }}
      </n-descriptions-item>
    </n-descriptions>
  </template>
  <template v-else>
    <div class="card-secret-summary">
      <span class="card-secret-count">共 {{ cardSecretList.length }} 条卡密</span>
      <span class="card-secret-tip">点击任意一条即可复制</span>
    </div>
    <n-scrollbar
        v-if="cardSecretList.length"
        class="card-secret-scroll"
        style="max-height: 260px"
        :x-scrollable="false"
    >
      <div class="card-secret-list" role="list">
        <button
            v-for="(secret, index) in cardSecretList"
            :key="index"
            type="button"
            role="listitem"
            class="card-secret-item"
            :class="{ 'is-copied': copiedIndex === index }"
            @click="onCopySecret(secret, index)"
        >
          <span class="card-secret-item__index">{{ String(index + 1).padStart(2, '0') }}</span>
          <span class="card-secret-item__value">{{ secret }}</span>
          <span class="card-secret-item__action">
            <svg v-if="copiedIndex === index" viewBox="0 0 24 24" width="13" height="13"
                 fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"
                 stroke-linejoin="round" aria-hidden="true">
              <path d="m5 12.5 4.2 4.2L19 7"/>
            </svg>
            <svg v-else viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor"
                 stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <rect x="8" y="8" width="11" height="12" rx="2"/>
              <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>
            </svg>
            <span>{{ copiedIndex === index ? '已复制' : '复制' }}</span>
          </span>
        </button>
      </div>
    </n-scrollbar>
    <div v-else class="card-secret-empty">暂无可查看的卡密信息</div>
    <div class="bomaos-row">
      <n-button
          strong
          secondary
          type="primary"
          block
          style="flex-shrink: inherit;"
          :disabled="!cardSecretList.length"
          @click="onCopyCardKey"
      >
        <template #icon>
          <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 256 256"><path fill="currentColor" d="M216 32H88a8 8 0 0 0-8 8v40H40a8 8 0 0 0-8 8v128a8 8 0 0 0 8 8h128a8 8 0 0 0 8-8v-40h40a8 8 0 0 0 8-8V40a8 8 0 0 0-8-8m-56 176H48V96h112Zm48-48h-32V88a8 8 0 0 0-8-8H96V48h112Z"/></svg>
        </template>
        {{ cardSecretList.length > 1 ? '复制全部卡密' : '复制卡密' }}
      </n-button>
      <n-button
          strong
          secondary
          style="flex-shrink: inherit"
          type="warning"
          :disabled="!cardSecretList.length"
          @click="onDownloadCardKey"
      >
        <template #icon>
          <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24"><path fill="currentColor" d="M12 15.575q-.2 0-.375-.062T11.3 15.3l-3.6-3.6q-.3-.3-.288-.7t.288-.7q.3-.3.713-.312t.712.287L11 12.15V5q0-.425.288-.712T12 4q.425 0 .713.288T13 5v7.15l1.875-1.875q.3-.3.713-.288t.712.313q.275.3.288.7t-.288.7l-3.6 3.6q-.15.15-.325.213t-.375.062M6 20q-.825 0-1.412-.587T4 18v-2q0-.425.288-.712T5 15q.425 0 .713.288T6 16v2h12v-2q0-.425.288-.712T19 15q.425 0 .713.288T20 16v2q0 .825-.587 1.413T18 20z"/></svg>
        </template>
        下载卡密
      </n-button>
    </div>
  </template>
  <template v-if="hasInstructions">
    <n-divider>
      详细阅读如下使用说明
    </n-divider>
    <n-scrollbar style="max-height: 260px">
      <common-view-md :content="data?.instructions as string" />
    </n-scrollbar>
  </template>
</template>

<style scoped lang="less">
.card-secret-summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 9px;
}

.card-secret-count {
  color: var(--bomaos-color-primary);
  font-size: 13px;
  font-weight: 600;
}

.card-secret-tip {
  color: var(--bomaos-text-color-3);
  font-size: 12px;
}

.card-secret-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-right: 4px;
}

.card-secret-item {
  display: flex;
  align-items: center;
  gap: 10px;
  box-sizing: border-box;
  width: 100%;
  padding: 10px 10px 10px 9px;
  border: 1px solid var(--bomaos-border-color);
  border-radius: 11px;
  background: var(--bomaos-gray-1);
  color: var(--bomaos-text-color);
  font-family: inherit;
  text-align: left;
  cursor: pointer;
  transition:
    border-color 0.2s ease,
    background-color 0.2s ease,
    transform 0.15s ease;

  &:hover {
    border-color: var(--bomaos-color-primary-border);
    background: var(--bomaos-color-2);
  }

  &:active {
    transform: scale(0.995);
  }

  &.is-copied {
    border-color: var(--bomaos-color-primary-border);
    background: var(--bomaos-color-2);

    .card-secret-item__action {
      background: var(--bomaos-color-primary);
      color: #fff;
    }
  }
}

.card-secret-item__index {
  display: inline-flex;
  flex: 0 0 28px;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 9px;
  background: var(--bomaos-color-2);
  color: var(--bomaos-color-primary);
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 11px;
  font-weight: 700;
}

.card-secret-item__value {
  flex: 1;
  min-width: 0;
  color: var(--bomaos-text-color);
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 13px;
  line-height: 1.55;
  word-break: break-all;
  user-select: all;
}

.card-secret-item__action {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 3px;
  height: 26px;
  padding: 0 8px;
  border-radius: 999px;
  background: var(--bomaos-background-color);
  color: var(--bomaos-color-primary);
  font-size: 11px;
  font-weight: 600;
  transition: background-color 0.2s ease, color 0.2s ease;
}

.card-secret-empty {
  padding: 18px 12px;
  border: 1px dashed var(--bomaos-border-color);
  border-radius: 11px;
  color: var(--bomaos-text-color-3);
  font-size: 12px;
  text-align: center;
}

.bomaos-row {
  margin-top: 15px;
  display: inline-flex;
  align-items: center;
  gap: 15px;
  width: 100%;
}
</style>
