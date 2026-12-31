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
      row-key="id"
  >
    <template #bodyCell="{ column, record }">
      <template v-if="column.key === 'name'">
        <a-tooltip placement="topLeft">
          <template #title>{{ record.name }}</template>
          {{ record.name }}
        </a-tooltip>
      </template>
      <template v-else-if="column.key === 'orderId'">
        <a-tooltip placement="topLeft">
          <template #title>{{ record.orderId }}</template>
          <span @click="onCopy(record.orderId)" style="cursor: pointer; color: var(--bomaos-color-link)" >{{ record.orderId }}</span>
        </a-tooltip>
      </template>
      <template v-else-if="column.key === 'createTime'">
        <a-tooltip placement="topLeft">
          <template #title>{{ record.createTime }}</template>
          {{ formatTime(record.createTime) }}
        </a-tooltip>
      </template>
      <template v-else-if="column.key === 'paymentType'">
        <span :style="{ color: getNameAndColor(record.paymentType)?.color}">{{ getPaymentName(record.paymentType, record.paymentName) }}</span>
      </template>
    </template>
  </a-table>
  <desktop-common-empty
      v-else
      description="暂无消费记录"
      height="180px"
      :is-button="false"
  />
</template>

<script setup lang="ts">
import {reactive, ref} from "vue";
import dayjs from "dayjs";
import {message} from "ant-design-vue";
import type {MoneyRecord, MoneyRecordParam} from "@/api/income/money-record/model";
import {pageMoneyRecords} from "~/api/income/money-record";
import {getNameAndColor, getPaymentName} from "~/utils/common-util";

/**
 * 表格列配置
 */
const columns = [
  {
    title: "记录名称",
    dataIndex: "name",
    key: "name",
    width: 110,
    ellipsis: true,
  },
  {
    title: "订单号",
    dataIndex: "orderId",
    key: "orderId",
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
    title: "消费金额",
    dataIndex: "money",
    key: "money",
    align: "center",
    width: 80,
  },
  {
    title: "剩余金额",
    dataIndex: "balance",
    key: "balance",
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

/** 格式化时间，去掉秒，避免窄容器内换行或截断 */
const formatTime = (value?: string) =>
    value ? dayjs(value).format('YYYY-MM-DD HH:mm') : '';

/**
 * 查询参数
 */
const params = reactive<MoneyRecordParam>({
  page: 1,
  limit: 5,
});

/**
 * 首屏数据走 SSR，避免刷新时先闪现空表格
 */
const fetchRecords = async (): Promise<{ list: MoneyRecord[]; count: number }> => {
  try {
    const res = await pageMoneyRecords({...params});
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

const recordsKey = 'desktop-wallet-expenses';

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
const dataSource = ref<MoneyRecord[]>(initialData.value?.list ?? []);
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
    const res = await pageMoneyRecords({...params});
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

/**
 * 复制
 * @param value
 */
const onCopy = (value?: string) => {
  if (!value) {
    return;
  }
  navigator.clipboard.writeText(value)
      .then(() => {
        message.success('复制成功')
      })
      .catch(err => {
        console.error('复制失败', err);
        message.success('复制失败')
      });
}
</script>

<style scoped lang="less">
/* 相关样式 */
</style>