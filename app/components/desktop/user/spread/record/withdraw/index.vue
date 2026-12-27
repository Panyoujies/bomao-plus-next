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
      <template v-if="column.key === 'status'">
        <a-tag :color="isTransfer(record) ? 'green' : record.status === 1 ? 'orange' : record.status === 2 ? 'red' : 'blue'" style="margin-right: 0;">
          {{ statusText(record) }}
        </a-tag>
      </template>
    </template>
  </a-table>
  <desktop-common-empty
      v-else
      description="暂无划转/提现记录"
      height="180px"
      :is-button="false"
  />
</template>

<script setup lang="ts">
import {reactive, ref} from "vue";
import {message} from "ant-design-vue";
import type {WithdrawRecord, WithdrawRecordParam} from "@/api/member/withdraw-record/model";
import {pageWithdrawRecords} from "@/api/member/withdraw-record";
import {formatAmount} from "@/utils/common-util";

/**
 * 表格列配置
 */
const isTransfer = (record: WithdrawRecord) =>
  record.withdrawType === "划转" ||
  record.summary === "积分转金币" ||
  record.summary === "积分划转";

const statusText = (record: WithdrawRecord) => {
  if (isTransfer(record)) return "划转成功";
  if (record.status === 1) return "提现成功";
  if (record.status === 2) return "提现失败";
  return "等待到账";
};

const columns = [
  {
    title: "类型",
    dataIndex: "withdrawType",
    key: "withdrawType",
    width: 90,
    align: "center",
  },
  {
    title: "账户",
    dataIndex: "account",
    key: "account",
    width: 90,
    ellipsis: true,
    customRender: ({ text, record }) =>
      isTransfer(record) ? "金额账户" : text || "-",
  },
  {
    title: "消耗积分",
    dataIndex: "money",
    key: "money",
    width: 90,
    align: "center",
    customRender: ({text}) => formatAmount(text),
  },
  {
    title: "手续费",
    dataIndex: "withdrawFee",
    key: "withdrawFee",
    width: 90,
    align: "center",
    customRender: ({text}) => formatAmount(text),
  },
  {
    title: "到账金额",
    dataIndex: "actualMoney",
    key: "actualMoney",
    width: 90,
    align: "center",
    customRender: ({text}) => formatAmount(text),
  },
  {
    title: "状态",
    dataIndex: "status",
    key: "status",
    width: 90,
    align: "center"
  },
  {
    title: "提现时间",
    dataIndex: "createTime",
    key: "createTime",
    width: 140,
    align: "center",
    ellipsis: true,
  },
];

/**
 * 查询参数
 */
const params = reactive<WithdrawRecordParam>({
  page: 1,
  limit: 5,
});

/**
 * 首屏数据走 SSR，避免刷新时先闪现空表格
 */
const fetchRecords = async (): Promise<{ list: WithdrawRecord[]; count: number }> => {
  try {
    const res = await pageWithdrawRecords({...params});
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

const recordsKey = 'desktop-spread-withdraws';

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
const dataSource = ref<WithdrawRecord[]>(initialData.value?.list ?? []);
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
    const res = await pageWithdrawRecords({...params});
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
/* 相关样式 */
</style>