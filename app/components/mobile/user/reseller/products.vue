<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { showNotify } from 'vant';
import {
  getResellerProducts,
  saveResellerProductSettings
} from '~/api/reseller';
import type {
  ResellerCategoryOption,
  ResellerProductRow,
  ResellerProductSetting,
  ResellerProfileSnapshot,
  ResellerSettingInput
} from '~/api/reseller/model';
import {
  formatResellerMoney,
  pricingModeOptions,
  pricingSummary
} from '~/utils/reseller';

interface CategoryForm extends ResellerCategoryOption {
  isListed: number;
  pricingMode: string;
  markupPercent: number | string;
  fixedMarkupAmount: number | string;
  fixedPriceAmount: number | string;
}

const props = defineProps<{
  snapshot: ResellerProfileSnapshot | null;
}>();

const active = computed(() => props.snapshot?.profile?.status === 'active');

const rows = ref<ResellerProductRow[]>([]);
const total = ref(0);
const page = ref(1);
const limit = ref(10);
const keyword = ref('');
const loading = ref(false);
const loadingMore = ref(false);
const saving = ref(false);

const editVisible = ref(false);
const editRow = ref<ResellerProductRow | null>(null);
const categoryForms = reactive<CategoryForm[]>([]);
const productForm = reactive({
  isListed: 1,
  pricingMode: 'inherit',
  markupPercent: 0 as number | string,
  fixedMarkupAmount: 0 as number | string,
  fixedPriceAmount: 0 as number | string
});

const { data: initialProducts, pending: initialLoading } = await useAsyncData(
  'reseller-products',
  async () => {
    if (!active.value) return null;
    try {
      return await getResellerProducts({ page: page.value, limit: limit.value });
    } catch (error: any) {
      if (process.client) {
        showNotify({ type: 'warning', message: error?.message || '商品加载失败' });
      }
      return null;
    }
  },
  { default: () => null }
);

if (initialProducts.value) {
  rows.value = initialProducts.value.list || [];
  total.value = initialProducts.value.count || 0;
}

const busy = computed(() => loading.value || initialLoading.value);
const hasMore = computed(() => rows.value.length < total.value);

const fetchFirstPage = async (fetchLimit = limit.value) => {
  if (!active.value) return;
  loading.value = true;
  try {
    const data = await getResellerProducts({
      page: 1,
      limit: fetchLimit,
      keyword: keyword.value.trim() || undefined
    });
    rows.value = data.list || [];
    total.value = data.count || 0;
    page.value = 1;
  } catch (error: any) {
    showNotify({ type: 'warning', message: error?.message || '商品加载失败' });
  } finally {
    loading.value = false;
  }
};

const search = () => {
  fetchFirstPage(limit.value);
};

const loadMore = async () => {
  if (!active.value || loadingMore.value || !hasMore.value) return;
  loadingMore.value = true;
  try {
    const nextPage = page.value + 1;
    const data = await getResellerProducts({
      page: nextPage,
      limit: limit.value,
      keyword: keyword.value.trim() || undefined
    });
    const list = data.list || [];
    const existing = new Set(rows.value.map((item) => item.productId));
    rows.value = [...rows.value, ...list.filter((item) => !existing.has(item.productId))];
    total.value = data.count || 0;
    page.value = nextPage;
  } catch (error: any) {
    showNotify({ type: 'warning', message: error?.message || '商品加载失败' });
  } finally {
    loadingMore.value = false;
  }
};

const reloadVisible = async () => {
  const visibleCount = Math.max(limit.value, rows.value.length);
  await fetchFirstPage(visibleCount);
};

const baseSettingInput = (
  row: ResellerProductRow,
  overrides: Partial<ResellerSettingInput> = {}
): ResellerSettingInput => {
  const setting = row.productSetting;
  return {
    categoryId: 0,
    isListed: setting?.isListed ?? 1,
    pricingMode: setting?.pricingMode || 'inherit',
    markupPercent: Number(setting?.markupPercent ?? 0),
    fixedMarkupAmount: Number(setting?.fixedMarkupAmount ?? 0),
    fixedPriceAmount: Number(setting?.fixedPriceAmount ?? 0),
    ...overrides
  };
};

const toggleListed = async (row: ResellerProductRow, value: number) => {
  if (!active.value) return;
  const previousSetting = row.productSetting;
  const nextSetting: ResellerProductSetting = {
    ...(previousSetting || {}),
    isListed: value
  };
  row.productSetting = nextSetting;
  try {
    await saveResellerProductSettings({
      productId: row.productId,
      product: baseSettingInput(row, { isListed: value })
    });
    showNotify({
      type: 'success',
      message: value === 1 ? '已上架到分销站' : '已从分销站下架'
    });
  } catch (error: any) {
    row.productSetting = previousSetting;
    showNotify({ type: 'warning', message: error?.message || '保存失败' });
  }
};

const previewPrice = (row: CategoryForm) => {
  if (row.isListed === 0) return '不展示';
  const base = Number(row.price ?? 0);
  let mode = row.pricingMode;
  if (mode === 'inherit') mode = productForm.pricingMode;
  if (mode === 'markup_percent') {
    const percent =
      row.pricingMode === 'inherit'
        ? Number(productForm.markupPercent || 0)
        : Number(row.markupPercent || 0);
    return `¥${((base * (100 + percent)) / 100).toFixed(2)}`;
  }
  if (mode === 'fixed_markup') {
    const amount =
      row.pricingMode === 'inherit'
        ? Number(productForm.fixedMarkupAmount || 0)
        : Number(row.fixedMarkupAmount || 0);
    return `¥${(base + amount).toFixed(2)}`;
  }
  if (mode === 'fixed_price') {
    const amount =
      row.pricingMode === 'inherit'
        ? Number(productForm.fixedPriceAmount || 0)
        : Number(row.fixedPriceAmount || 0);
    return `¥${amount.toFixed(2)}`;
  }
  return `¥${base.toFixed(2)}`;
};

const openEdit = (row: ResellerProductRow) => {
  editRow.value = row;
  const setting = row.productSetting;
  productForm.isListed = setting?.isListed ?? 1;
  productForm.pricingMode = setting?.pricingMode || 'inherit';
  productForm.markupPercent = Number(setting?.markupPercent ?? 0);
  productForm.fixedMarkupAmount = Number(setting?.fixedMarkupAmount ?? 0);
  productForm.fixedPriceAmount = Number(setting?.fixedPriceAmount ?? 0);
  categoryForms.splice(0, categoryForms.length);
  (row.skus || row.categories || []).forEach((category) => {
    const categorySetting = (row.skuSettings || row.categorySettings || []).find(
      (item) => (item.skuId ?? item.categoryId) === (category.skuId ?? category.categoryId)
    );
    categoryForms.push({
      ...category,
      isListed: categorySetting?.isListed ?? 1,
      pricingMode: categorySetting?.pricingMode || 'inherit',
      markupPercent: Number(categorySetting?.markupPercent ?? 0),
      fixedMarkupAmount: Number(categorySetting?.fixedMarkupAmount ?? 0),
      fixedPriceAmount: Number(categorySetting?.fixedPriceAmount ?? 0)
    });
  });
  editVisible.value = true;
};

const save = async () => {
  if (!editRow.value || saving.value) return;
  saving.value = true;
  try {
    await saveResellerProductSettings({
      productId: editRow.value.productId,
      product: {
        categoryId: 0,
        isListed: productForm.isListed,
        pricingMode: productForm.pricingMode,
        markupPercent: Number(productForm.markupPercent || 0),
        fixedMarkupAmount: Number(productForm.fixedMarkupAmount || 0),
        fixedPriceAmount: Number(productForm.fixedPriceAmount || 0)
      },
      skus: categoryForms.map((row) => ({
        categoryId: 0,
        skuId: row.skuId ?? row.categoryId,
        isListed: row.isListed,
        pricingMode: row.pricingMode,
        markupPercent: Number(row.markupPercent || 0),
        fixedMarkupAmount: Number(row.fixedMarkupAmount || 0),
        fixedPriceAmount: Number(row.fixedPriceAmount || 0)
      }))
    });
    showNotify({ type: 'success', message: '商品配置已保存' });
    editVisible.value = false;
    await reloadVisible();
  } catch (error: any) {
    showNotify({ type: 'warning', message: error?.message || '保存失败' });
  } finally {
    saving.value = false;
  }
};
</script>

<template>
  <div class="reseller-products">
    <section v-if="!active" class="reseller-warning-card">
      分销商身份启用后才能配置商品价格。
    </section>

    <section class="product-search-card">
      <div class="product-search-row">
        <van-field
            v-model="keyword"
            class="bomaos-vant-field product-search-field"
            :border="false"
            clearable
            placeholder="搜索商品名称"
            @keyup.enter="search"
        >
          <template #left-icon>
            <van-icon name="search"/>
          </template>
        </van-field>
        <button type="button" class="product-search-btn" :disabled="!active" @click="search">
          搜索
        </button>
      </div>
      <div class="product-search-tip">
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"
             stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="9"/>
          <path d="M12 11v5M12 8h.01"/>
        </svg>
        <span>未单独配置的商品默认按平台价销售</span>
      </div>
    </section>

    <n-spin :show="busy">
      <div v-if="!rows.length && !busy" class="product-empty">
        <div class="product-empty__icon">
          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8"
               stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M4 7.5 12 4l8 3.5v9L12 20l-8-3.5v-9Z"/>
            <path d="m4 7.5 8 3.5 8-3.5M12 11v9"/>
          </svg>
        </div>
        <span>暂无商品</span>
      </div>

      <div v-else class="product-list">
        <article v-for="row in rows" :key="row.productId" class="product-card">
          <div class="product-card__main">
            <div class="product-card__cover">
              <n-image
                  v-if="row.coverImage"
                  width="100%"
                  height="100%"
                  :src="row.coverImage"
                  :alt="row.name"
                  object-fit="cover"
                  :preview-disabled="true"
              />
              <span v-else class="product-card__cover-placeholder">
                <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8"
                     stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <rect x="3" y="4" width="18" height="16" rx="2.5"/>
                  <path d="m4 16 5-5 4 4 3-3 4 4"/>
                  <circle cx="9" cy="9" r="1.5"/>
                </svg>
              </span>
            </div>
            <div class="product-card__info">
              <h3 class="product-card__name">{{ row.name }}</h3>
              <div class="product-card__meta">
                <span>{{ (row.skuCount ?? row.categoryCount ?? 0) > 1 ? `${row.skuCount ?? row.categoryCount} 个规格` : '单规格' }}</span>
                <span v-if="row.configured" class="is-configured">{{ row.configured }} 项配置</span>
                <span v-else class="is-unconfigured">未配置</span>
              </div>
              <div class="product-card__price-row">
                <span class="product-card__base-price">
                  平台价 <strong>¥{{ formatResellerMoney(row.price) }}</strong>
                </span>
                <span class="product-card__pricing">{{ pricingSummary(row.productSetting) }}</span>
              </div>
            </div>
          </div>

          <div class="product-card__footer">
            <div class="product-card__switch">
              <van-switch
                  :model-value="(row.productSetting?.isListed ?? 1) === 1"
                  size="20px"
                  :disabled="!active"
                  @update:model-value="(value: boolean) => toggleListed(row, value ? 1 : 0)"
              />
              <span>分销站展示</span>
            </div>
            <button
                type="button"
                class="product-config-btn"
                :disabled="!active"
                @click="openEdit(row)"
            >
              配置
            </button>
          </div>
        </article>
      </div>

      <button
          v-if="hasMore"
          type="button"
          class="reseller-load-more"
          :disabled="loadingMore"
          @click="loadMore"
      >
        {{ loadingMore ? '加载中...' : '加载更多' }}
      </button>
    </n-spin>

    <van-popup
        teleport="body"
        v-model:show="editVisible"
        position="bottom"
        round
        closeable
        safe-area-inset-bottom
        class="reseller-product-popup"
        :style="{ backgroundColor: 'var(--bomaos-background-color)' }"
    >
      <div v-if="editRow" class="product-sheet">
        <div class="product-sheet__head">
          <h3>分销商品配置</h3>
          <div class="product-sheet__name">{{ editRow.name }}</div>
          <div class="product-sheet__meta">
            平台价 ¥{{ formatResellerMoney(editRow.price) }}
            <template v-if="(editRow.skuCount ?? editRow.categoryCount ?? 0) > 1">
              · {{ editRow.skuCount ?? editRow.categoryCount }} 个规格
            </template>
          </div>
        </div>

        <div class="product-sheet__body">
          <section class="product-sheet__section">
            <div class="product-sheet__section-title">商品级设置</div>

            <div class="product-sheet__switch-row">
              <div>
                <div class="product-sheet__label">在分销站展示</div>
                <div class="product-sheet__hint">关闭后该商品将从分销站隐藏</div>
              </div>
              <van-switch
                  :model-value="productForm.isListed === 1"
                  size="22px"
                  @update:model-value="(value: boolean) => productForm.isListed = value ? 1 : 0"
              />
            </div>

            <div class="product-sheet__field">
              <div class="product-sheet__label">定价模式</div>
              <div class="pricing-mode-grid">
                <button
                    v-for="option in pricingModeOptions"
                    :key="option.value"
                    type="button"
                    class="pricing-mode-btn"
                    :class="{ active: productForm.pricingMode === option.value }"
                    @click="productForm.pricingMode = option.value"
                >
                  {{ option.label }}
                </button>
              </div>
            </div>

            <div v-if="productForm.pricingMode !== 'inherit'" class="product-sheet__field">
              <div class="product-sheet__label">定价值</div>
              <van-field
                  v-if="productForm.pricingMode === 'markup_percent'"
                  v-model="productForm.markupPercent"
                  class="bomaos-vant-field"
                  :border="false"
                  type="number"
                  inputmode="decimal"
                  placeholder="请输入加价百分比"
              >
                <template #right-icon>%</template>
              </van-field>
              <van-field
                  v-else-if="productForm.pricingMode === 'fixed_markup'"
                  v-model="productForm.fixedMarkupAmount"
                  class="bomaos-vant-field"
                  :border="false"
                  type="number"
                  inputmode="decimal"
                  placeholder="请输入固定加价金额"
              >
                <template #left-icon>¥</template>
              </van-field>
              <van-field
                  v-else
                  v-model="productForm.fixedPriceAmount"
                  class="bomaos-vant-field"
                  :border="false"
                  type="number"
                  inputmode="decimal"
                  placeholder="请输入固定售价"
              >
                <template #left-icon>¥</template>
              </van-field>
            </div>
            <div v-else class="product-sheet__hint product-sheet__hint--line">
              商品级设置会应用到所有规格，规格级设置优先。
            </div>
          </section>

          <section v-if="categoryForms.length > 1" class="product-sheet__section">
            <div class="product-sheet__section-title">规格级设置</div>
            <div class="sku-config-list">
              <div
                  v-for="row in categoryForms"
                  :key="row.skuId ?? row.categoryId"
                  class="sku-config-card"
              >
                <div class="sku-config-card__top">
                  <div class="sku-config-card__main">
                    <div class="sku-config-card__name">{{ row.specText || row.name }}</div>
                    <div class="sku-config-card__price">平台价 ¥{{ formatResellerMoney(row.price) }}</div>
                  </div>
                  <van-switch
                      :model-value="row.isListed === 1"
                      size="18px"
                      @update:model-value="(value: boolean) => row.isListed = value ? 1 : 0"
                  />
                </div>

                <div class="sku-config-card__form">
                  <select v-model="row.pricingMode" class="reseller-native-select">
                    <option
                        v-for="option in pricingModeOptions"
                        :key="option.value"
                        :value="option.value"
                    >
                      {{ option.label }}
                    </option>
                  </select>

                  <van-field
                      v-if="row.pricingMode === 'markup_percent'"
                      v-model="row.markupPercent"
                      class="bomaos-vant-field sku-config-card__value"
                      :border="false"
                      type="number"
                      inputmode="decimal"
                      placeholder="加价百分比"
                  >
                    <template #right-icon>%</template>
                  </van-field>
                  <van-field
                      v-else-if="row.pricingMode === 'fixed_markup'"
                      v-model="row.fixedMarkupAmount"
                      class="bomaos-vant-field sku-config-card__value"
                      :border="false"
                      type="number"
                      inputmode="decimal"
                      placeholder="固定加价"
                  >
                    <template #left-icon>¥</template>
                  </van-field>
                  <van-field
                      v-else-if="row.pricingMode === 'fixed_price'"
                      v-model="row.fixedPriceAmount"
                      class="bomaos-vant-field sku-config-card__value"
                      :border="false"
                      type="number"
                      inputmode="decimal"
                      placeholder="固定售价"
                  >
                    <template #left-icon>¥</template>
                  </van-field>
                </div>
                <div class="sku-config-card__preview">
                  预览价：<strong>{{ previewPrice(row) }}</strong>
                </div>
              </div>
            </div>
          </section>
        </div>

        <div class="product-sheet__footer">
          <button type="button" class="product-sheet__cancel" @click="editVisible = false">取消</button>
          <button type="button" class="product-sheet__save" :disabled="saving" @click="save">
            {{ saving ? '保存中...' : '保存配置' }}
          </button>
        </div>
      </div>
    </van-popup>
  </div>
</template>

<style scoped lang="less">
.reseller-products {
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

.product-search-card {
  box-sizing: border-box;
  padding: 12px;
  border: var(--bomaos-border-color);
  border-radius: 16px;
  background: var(--bomaos-background-color);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.03);
}

.product-search-row {
  display: flex;
  align-items: stretch;
  gap: 8px;
}

.product-search-field {
  flex: 1;
  min-width: 0;
}

.product-search-btn {
  flex: none;
  padding: 0 16px;
  border: 0;
  border-radius: 12px;
  background: var(--bomaos-color-primary);
  color: #fff;
  font-family: inherit;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;

  &:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }
}

.product-search-tip {
  display: flex;
  align-items: center;
  gap: 5px;
  margin-top: 9px;
  color: var(--bomaos-text-color-3);
  font-size: 11px;

  svg {
    flex: none;
    color: var(--bomaos-color-primary);
  }
}

.product-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 34px 0 20px;
  color: var(--bomaos-text-color-3);
  font-size: 12px;
}

.product-empty__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 50px;
  height: 50px;
  border-radius: 16px;
  background: var(--bomaos-background-color);
  color: var(--bomaos-gray-6);
}

.product-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.product-card {
  box-sizing: border-box;
  padding: 12px;
  border: var(--bomaos-border-color);
  border-radius: 16px;
  background: var(--bomaos-background-color);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.03);
}

.product-card__main {
  display: flex;
  gap: 11px;
}

.product-card__cover {
  flex: 0 0 68px;
  width: 68px;
  height: 68px;
  overflow: hidden;
  border-radius: 12px;
  background: var(--bomaos-gray-1);

  :deep(.n-image),
  :deep(.n-image img) {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
}

.product-card__cover-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  color: var(--bomaos-gray-6);
}

.product-card__info {
  flex: 1;
  min-width: 0;
}

.product-card__name {
  display: -webkit-box;
  margin: 0;
  overflow: hidden;
  color: var(--bomaos-color-dark);
  font-size: 14px;
  font-weight: 600;
  line-height: 1.45;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow-wrap: anywhere;
}

.product-card__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px;
  margin-top: 5px;
  color: var(--bomaos-text-color-3);
  font-size: 11px;

  span {
    padding: 2px 6px;
    border-radius: 5px;
    background: var(--bomaos-gray-1);
    line-height: 1.4;
  }

  .is-configured {
    background: rgba(24, 160, 88, 0.1);
    color: #18a058;
  }

  .is-unconfigured {
    background: var(--bomaos-gray-1);
    color: var(--bomaos-text-color-3);
  }
}

.product-card__price-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px 10px;
  margin-top: 7px;
  font-size: 11px;
  color: var(--bomaos-text-color-2);

  strong {
    color: #d03050;
    font-size: 15px;
    font-variant-numeric: tabular-nums;
    font-weight: 700;
  }
}

.product-card__pricing {
  color: var(--bomaos-color-primary);
}

.product-card__footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-top: 11px;
  padding-top: 10px;
  border-top: var(--bomaos-border-color);
}

.product-card__switch {
  display: flex;
  align-items: center;
  gap: 7px;
  color: var(--bomaos-text-color-2);
  font-size: 12px;
}

.product-config-btn {
  height: 32px;
  padding: 0 14px;
  border: 1px solid var(--bomaos-color-primary-border);
  border-radius: 999px;
  background: var(--bomaos-color-2);
  color: var(--bomaos-color-primary);
  font-family: inherit;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;

  &:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
}

.reseller-load-more {
  display: block;
  width: 100%;
  height: 42px;
  margin-top: 12px;
  border: var(--bomaos-border-color);
  border-radius: 999px;
  background: var(--bomaos-background-color);
  color: var(--bomaos-text-color-2);
  font-family: inherit;
  font-size: 13px;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;

  &:disabled {
    opacity: 0.6;
  }
}

/* 配置弹窗 */
.product-sheet {
  display: flex;
  flex-direction: column;
  max-height: 86vh;
  background: var(--bomaos-background-color);
  color: var(--bomaos-text-color);
}

.product-sheet__head {
  flex: none;
  padding: 16px 18px 10px;
  padding-right: 48px;
  border-bottom: var(--bomaos-border-color);

  h3 {
    margin: 0;
    color: var(--bomaos-color-dark);
    font-size: 17px;
    font-weight: 700;
  }
}

.product-sheet__name {
  margin-top: 8px;
  overflow: hidden;
  color: var(--bomaos-text-color);
  font-size: 14px;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.product-sheet__meta {
  margin-top: 4px;
  color: var(--bomaos-text-color-2);
  font-size: 11px;
}

.product-sheet__body {
  flex: 1;
  min-height: 0;
  padding: 12px 16px 14px;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
}

.product-sheet__section + .product-sheet__section {
  margin-top: 14px;
  padding-top: 14px;
  border-top: var(--bomaos-border-color);
}

.product-sheet__section-title {
  margin-bottom: 10px;
  color: var(--bomaos-color-dark);
  font-size: 13px;
  font-weight: 600;
}

.product-sheet__switch-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 11px;
  border-radius: 12px;
  background: var(--bomaos-gray-1);
}

.product-sheet__label {
  color: var(--bomaos-text-color);
  font-size: 12px;
  font-weight: 600;
  line-height: 1.4;
}

.product-sheet__hint {
  margin-top: 2px;
  color: var(--bomaos-text-color-3);
  font-size: 11px;
  line-height: 1.5;

  &--line {
    margin-top: 9px;
  }
}

.product-sheet__field {
  margin-top: 12px;
}

.product-sheet__field .product-sheet__label {
  margin-bottom: 7px;
}

.pricing-mode-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 7px;
}

.pricing-mode-btn {
  height: 36px;
  border: 1px solid var(--bomaos-gray-4);
  border-radius: 10px;
  background: var(--bomaos-gray-1);
  color: var(--bomaos-text-color-2);
  font-family: inherit;
  font-size: 12px;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;

  &.active {
    border-color: var(--bomaos-color-primary);
    background: var(--bomaos-color-2);
    color: var(--bomaos-color-primary);
    font-weight: 600;
  }
}

.sku-config-list {
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.sku-config-card {
  padding: 10px;
  border: var(--bomaos-border-color);
  border-radius: 12px;
  background: var(--bomaos-gray-1);
}

.sku-config-card__top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}

.sku-config-card__main {
  min-width: 0;
}

.sku-config-card__name {
  color: var(--bomaos-color-dark);
  font-size: 13px;
  font-weight: 600;
  line-height: 1.4;
  overflow-wrap: anywhere;
}

.sku-config-card__price {
  margin-top: 2px;
  color: var(--bomaos-text-color-3);
  font-size: 11px;
}

.sku-config-card__form {
  display: flex;
  gap: 7px;
  margin-top: 9px;
}

.reseller-native-select {
  flex: 0 0 46%;
  min-width: 0;
  height: 42px;
  padding: 0 26px 0 10px;
  border: 1px solid var(--bomaos-gray-4);
  border-radius: 12px;
  outline: none;
  background-color: var(--bomaos-background-color);
  color: var(--bomaos-text-color);
  font-family: inherit;
  font-size: 12px;
  -webkit-appearance: none;
  appearance: none;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23999' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 8px center;
  background-size: 13px;
}

.sku-config-card__value {
  flex: 1;
  min-width: 0;
}

.sku-config-card__preview {
  margin-top: 7px;
  color: var(--bomaos-text-color-3);
  font-size: 11px;

  strong {
    color: var(--bomaos-color-primary);
    font-size: 13px;
  }
}

.product-sheet__footer {
  flex: none;
  display: flex;
  gap: 9px;
  padding: 10px 16px calc(10px + env(safe-area-inset-bottom));
  border-top: var(--bomaos-border-color);
  background: var(--bomaos-background-color);
}

.product-sheet__cancel,
.product-sheet__save {
  flex: 1;
  height: 42px;
  border-radius: 999px;
  font-family: inherit;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}

.product-sheet__cancel {
  border: var(--bomaos-border-color);
  background: var(--bomaos-gray-1);
  color: var(--bomaos-text-color);
}

.product-sheet__save {
  border: 0;
  background: var(--bomaos-color-primary);
  color: #fff;

  &:disabled {
    opacity: 0.6;
  }
}

:deep(.reseller-product-popup) {
  overflow: hidden;
  border-radius: 18px 18px 0 0 !important;
}
</style>
