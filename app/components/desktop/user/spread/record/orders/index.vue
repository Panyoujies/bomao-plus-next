<template>
  <a-table v-if="dataSource.length > 0"
      :columns="columns"
      :data-source="dataSource"
      :loading="loading"
      :pagination="pagination"
      :bordered="true"
      @change="handleTableChange"
      row-key="id"
  >
    <template #bodyCell="{ column, record }">
      <template v-if="column.key === 'productName'">
        <a-tooltip placement="topLeft">
          <template #title>{{ record.productName }}</template>
          {{ record.productName }}
        </a-tooltip>
      </template>
      <template v-else-if="column.key === 'lowerEmail'">
        <a-tooltip placement="topLeft">
          <template #title>{{ record.lowerEmail }}</template>
          {{ record.lowerEmail }}
        </a-tooltip>
      </template>
      <template v-else-if="column.key === 'status'">
        <a-tag
            :color="record.status == 0 ? 'red' :  'green'"
            style="margin-inline-end: 0"
        >
          {{ record.status == 0 ? '已退款' :  '成功' }}
        </a-tag>
      </template>
      <template v-else-if="column.key === 'money'">
        {{ formatAmount(record.money) }}
      </template>
      <template v-else-if="column.key === 'brokerage'">
        {{ formatAmount(record.brokerage) }}
      </template>
      <template v-else-if="column.key === 'paymentTime'">
        <a-tooltip placement="topLeft">
          <template #title>{{ record.paymentTime }}</template>
          {{ record.paymentTime }}
        </a-tooltip>
      </template>
    </template>
  </a-table>
  <desktop-common-empty
      v-else
      description="暂无返利订单"
      height="180px"
      :is-button="false"
  />
</template>

<script setup lang="ts">
import {reactive, ref} from "vue";
import {message} from "ant-design-vue";
import type {RebateRecord, RebateRecordParam} from "@/api/member/rebate-record/model";
import {pageRebateRecords} from "@/api/member/rebate-record";
import {formatAmount} from "@/utils/common-util";

/**
 * 表格列配置
 */
const columns = [
  {
    title: "商品名称",
    dataIndex: "productName",
    key: "productName",
    width: 120,
    ellipsis: true,
  },
  {
    title: "用户邮箱",
    dataIndex: "lowerEmail",
    key: "lowerEmail",
    width: 100,
    ellipsis: true,
  },
  {
    title: "付款金额",
    dataIndex: "money",
    key: "money",
    width: 90,
    align: "center",
  },
  {
    title: "返利积分",
    dataIndex: "brokerage",
    key: "brokerage",
    width: 70,
    align: "center",
  },
  {
    title: "状态",
    dataIndex: "status",
    key: "status",
    width: 80,
    ellipsis: true,
    align: "center",
  },
  {
    title: "付款时间",
    dataIndex: "paymentTime",
    key: "paymentTime",
    width: 130,
    align: "center",
    ellipsis: true,
  },
];

/**
 * 查询参数
 */
const params = reactive<RebateRecordParam>({
  page: 1,
  limit: 5,
});

/**
 * 首屏数据走 SSR，避免刷新时先闪现空表格
 */
const fetchRecords = async (): Promise<{ list: RebateRecord[]; count: number }> => {
  try {
    const res = await pageRebateRecords({...params});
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

const recordsKey = 'desktop-spread-orders';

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
const dataSource = ref<RebateRecord[]>(initialData.value?.list ?? []);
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
    const res = await pageRebateRecords({...params});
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
/* 样式部分可按需调整 */
</style>