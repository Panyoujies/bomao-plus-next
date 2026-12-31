<template>
  <a-table v-if="dataSource.length > 0"
      :columns="columns"
      :data-source="dataSource"
      :loading="loading"
      :pagination="pagination"
      :bordered="true"
      size="small"
      :scroll="{ x: 660 }"
      @change="handleTableChange"
      :row-key="(record) => `${record.rechargeId}-${record.createTime}`"
  >
    <template #bodyCell="{ column, record }">
      <template v-if="column.key === 'name'">
        <a-tooltip placement="topLeft">
          <template #title>{{ record.name }}</template>
          {{ record.name }}
        </a-tooltip>
      </template>
      <template v-else-if="column.key === 'rechargeId'">
        <a-tooltip placement="topLeft">
          <template #title>{{ record.rechargeId }}</template>
          <span class="order-link" @click="onCopy(record.rechargeId)">
            {{ record.rechargeId }}
          </span>
        </a-tooltip>
      </template>
      <template v-else-if="column.key === 'paymentType'">
        <span :style="{ color: getNameAndColor(record.paymentType)?.color }">
          {{ getPaymentName(record.paymentType, record.paymentName) }}
        </span>
      </template>
      <template v-else-if="column.key === 'status'">
        <a-tag :color="statusColor(record.status)" style="margin-right: 0;">
          {{ statusText(record.status) }}
        </a-tag>
      </template>
      <template v-else-if="column.key === 'createTime'">
        <a-tooltip placement="topLeft">
          <template #title>{{ record.createTime }}</template>
          {{ formatTime(record.createTime) }}
        </a-tooltip>
      </template>
    </template>
  </a-table>
  <desktop-common-empty
      v-else
      description="暂无充值记录"
      height="180px"
      :is-button="false"
  />
</template>

<script setup lang="ts">
import {reactive, ref} from "vue";
import dayjs from "dayjs";
import {message} from "ant-design-vue";
import type {RechargeRecord, RechargeRecordParam} from "@/api/income/recharge-record/model";
import {pageRechargeRecords} from "@/api/income/recharge-record";
import {getNameAndColor, getPaymentName} from "~/utils/common-util";

/**
 * 表格列配置
 */
const columns = [
  {
    title: "变动记录",
    dataIndex: "name",
    key: "name",
    width: 110,
    ellipsis: true,
  },
  {
    title: "订单号",
    dataIndex: "rechargeId",
    key: "rechargeId",
    align: "center",
    ellipsis: true,
    width: 170,
  },
  {
    title: "支付方式",
    dataIndex: "paymentType",
    key: "paymentType",
    align: "center",
    width: 80,
  },
  {
    title: "状态",
    dataIndex: "status",
    key: "status",
    align: "center",
    width: 80,
  },
  {
    title: "变动金额",
    dataIndex: "totalAmount",
    key: "totalAmount",
    align: "center",
    width: 80,
  },
  {
    title: "创建时间",
    dataIndex: "createTime",
    key: "createTime",
    width: 140,
    align: "center",
  }
];

/** 状态颜色 */
const statusColor = (status?: number) => {
  switch (status) {
    case 0:
      return 'orange';
    case 2:
      return 'pink';
    case 3:
      return 'red';
    default:
      return 'blue';
  }
};

/** 状态文案 */
const statusText = (status?: number) => {
  switch (status) {
    case 0:
      return '未支付';
    case 2:
      return '已消费';
    case 3:
      return '已退回';
    default:
      return '已支付';
  }
};

/** 格式化时间，与消费记录保持一致 */
const formatTime = (value?: string) =>
    value ? dayjs(value).format('YYYY-MM-DD HH:mm') : '';

/** 复制订单号 */
const onCopy = (value?: string) => {
  if (!value) {
    return;
  }
  navigator.clipboard.writeText(value)
      .then(() => {
        message.success('复制成功')
      })
      .catch(() => {
        message.error('复制失败')
      });
};

/**
 * 查询参数
 */
const params = reactive<RechargeRecordParam>({
  page: 1,
  limit: 5,
});

/**
 * 首屏数据走 SSR，避免刷新时先闪现空表格
 */
const fetchRecords = async (): Promise<{ list: RechargeRecord[]; count: number }> => {
  try {
    const res = await pageRechargeRecords({...params});
    return {
      list: res?.list ?? [],
      count: Number(res?.count ?? 0),
    };
  } catch (err) {
    if (process.client) {
      message.error("数据加载失败");
    }
    return {list: [], count: 0};
  }
};

const recordsKey = 'desktop-wallet-recharges';

const {data: initialData} = await useAsyncData(
    recordsKey,
    fetchRecords,
    {default: () => ({list: [], count: 0})}
);

onBeforeUnmount(() => {
  // 离开页面后清理缓存，下一次进入或重新挂载时重新拉取最新记录
  clearNuxtData(recordsKey);
});

/**
 * 数据源和状态
 */
const dataSource = ref<RechargeRecord[]>(initialData.value?.list ?? []);
const loading = ref(false);
const pagination = reactive({
  current: 1,
  pageSize: 5,
  total: initialData.value?.count ?? 0,
});

/**
 * 查询数据
 */
const query = async () => {
  loading.value = true;
  try {
    const res = await pageRechargeRecords({...params});
    dataSource.value = res?.list ?? [];
    pagination.total = Number(res?.count ?? 0);
  } catch (err) {
    message.error("数据加载失败");
  } finally {
    loading.value = false;
  }
};

/**
 * 表格分页、排序、筛选变化事件
 */
const handleTableChange = (paginationInfo) => {
  params.page = paginationInfo.current;
  params.limit = paginationInfo.pageSize;
  pagination.current = paginationInfo.current;
  query();
};
</script>

<style scoped lang="less">
.order-link {
  color: var(--bomaos-color-link);
  cursor: pointer;
}
</style>