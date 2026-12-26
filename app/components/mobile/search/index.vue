<script setup lang="ts">
import type {ClassifyDto} from "~/api/product/classify/model";
import {listClassifyDtos} from "~/api/product/classify";
import type {ProductDto} from "~/api/product/product/model";
import {getShippingTypeName, getShippingTypeTagType} from "~/utils/common-util";

const route = useRoute();
const router = useRouter();

const { data } = await useAsyncData("mobile_search_products", async () => {
  try {
    return await listClassifyDtos();
  } catch (error) {
    console.error(error);
    return [] as ClassifyDto[];
  }
});

const classifyList = computed<ClassifyDto[]>(() =>
    Array.isArray(data.value) ? (data.value as ClassifyDto[]) : []
);

type SearchProduct = ProductDto & { classifyName?: string };

const allProducts = computed<SearchProduct[]>(() => {
  const rows: SearchProduct[] = [];
  for (const classify of classifyList.value) {
    for (const product of classify.products ?? []) {
      rows.push({...product, classifyName: classify.name});
    }
  }
  return rows;
});

const initialKeyword = computed(() => {
  const value = route.query.q;
  return typeof value === 'string' ? value.trim() : '';
});
const inputKeyword = ref(initialKeyword.value);
const submittedKeyword = ref(initialKeyword.value);

const quickKeywords = computed(() => {
  const names = classifyList.value
      .map((item) => String(item.name ?? '').trim())
      .filter(Boolean);
  return Array.from(new Set(names)).slice(0, 5);
});

const filteredProducts = computed(() => {
  const kw = submittedKeyword.value.trim().toLowerCase();
  if (!kw) {
    return [];
  }
  const terms = kw.split(/\s+/).filter(Boolean);
  return allProducts.value.filter((product) => {
    const haystack = [
      product.name,
      product.description,
      product.classifyName,
      getShippingTypeName(product.shippingType)
    ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
    return terms.every((term) => haystack.includes(term));
  });
});

const productPriceText = (product: ProductDto) => {
  const skuCount = Number(product.skuCount ?? product.categoryCount ?? 0);
  if (skuCount <= 1) {
    return Number(product.price ?? 0).toFixed(2);
  }
  if (product.minPrice != null && product.maxPrice != null) {
    const min = Number(product.minPrice).toFixed(2);
    const max = Number(product.maxPrice).toFixed(2);
    return min === max ? min : `${min} ~ ${max}`;
  }
  return Number(product.price ?? product.minPrice ?? 0).toFixed(2);
};

const submitSearch = () => {
  const keyword = inputKeyword.value.trim();
  submittedKeyword.value = keyword;
  router.replace({path: '/search', query: keyword ? {q: keyword} : {}});
};

const quickSearch = (keyword: string) => {
  inputKeyword.value = keyword;
  submitSearch();
};

const resetSearch = () => {
  inputKeyword.value = '';
  submittedKeyword.value = '';
  router.replace({path: '/search'});
};

const highlightedParts = (text?: string) => {
  return text || '';
};
</script>

<template>
  <div class="mobile-search-page">
    <section class="search-top">
      <div class="search-form">
        <div class="search-box">
          <svg class="search-box__icon" viewBox="0 0 24 24" width="18" height="18" fill="none"
               stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7"/>
            <path d="m20 20-3.5-3.5"/>
          </svg>
          <input
              v-model="inputKeyword"
              type="search"
              class="search-box__input"
              placeholder="搜索商品名称、描述或分类"
              aria-label="搜索关键词"
              @keyup.enter="submitSearch"
          >
          <button
              v-if="inputKeyword"
              type="button"
              class="search-box__clear"
              aria-label="清空"
              @click="inputKeyword = ''"
          >
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor"
                 stroke-width="2.2" stroke-linecap="round" aria-hidden="true">
              <path d="m6 6 12 12M18 6 6 18"/>
            </svg>
          </button>
        </div>
        <button type="button" class="search-submit" @click="submitSearch">搜索</button>
      </div>

      <div v-if="quickKeywords.length" class="search-hot">
        <div class="search-hot__title">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor"
               stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M12 3c.7 3.2-1.4 4.8-2.8 6.3C7.8 10.8 7 12.3 7 14a5 5 0 0 0 10 0c0-4-2.7-6.3-5-11Z"/>
            <path d="M12 20a3 3 0 0 0 3-3c0-1.5-1-2.5-3-4.5-2 2-3 3-3 4.5a3 3 0 0 0 3 3Z"/>
          </svg>
          <span>热门搜索</span>
        </div>
        <div class="search-hot__tags">
          <button
              v-for="keyword in quickKeywords"
              :key="keyword"
              type="button"
              class="hot-tag"
              :class="{ active: submittedKeyword === keyword }"
              @click="quickSearch(keyword)"
          >
            {{ keyword }}
          </button>
        </div>
      </div>
    </section>

    <section class="search-content">
      <template v-if="submittedKeyword">
        <div class="search-result-bar">
          找到 <strong>{{ filteredProducts.length }}</strong> 个与
          <span class="search-result-bar__keyword">“{{ submittedKeyword }}”</span>
          相关的商品
        </div>

        <div v-if="filteredProducts.length" class="search-list">
          <nuxt-link
              v-for="product in filteredProducts"
              :key="product.productId"
              class="search-product-card"
              :to="'/product/' + product.uniqueLink"
          >
            <div class="search-product-cover">
              <van-image
                  v-if="product.coverImage"
                  width="100%"
                  height="100%"
                  fit="cover"
                  :src="product.coverImage"
                  :lazy-load="true"
              >
                <template #loading>
                  <van-loading type="spinner" size="22"/>
                </template>
              </van-image>
              <span v-else class="search-product-cover__placeholder">
                <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor"
                     stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <rect x="3" y="4" width="18" height="16" rx="2.5"/>
                  <path d="m4 16 5-5 4 4 3-3 4 4"/>
                </svg>
              </span>
            </div>
            <div class="search-product-main">
              <div class="search-product-name">{{ product.name }}</div>
              <div v-if="product.description" class="search-product-desc">{{ product.description }}</div>
              <div class="search-product-meta">
                <n-tag
                    size="small"
                    :bordered="false"
                    :type="getShippingTypeTagType(product.shippingType)"
                >
                  {{ getShippingTypeName(product.shippingType) }}
                </n-tag>
                <span class="search-product-price">
                  <small>¥</small>{{ productPriceText(product) }}
                </span>
              </div>
            </div>
          </nuxt-link>
        </div>

        <div v-else class="search-empty">
          <div class="search-empty__icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor"
                 stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="11" cy="11" r="7"/>
              <path d="m20 20-3.5-3.5M8.5 11h5"/>
            </svg>
          </div>
          <p class="search-empty__title">未找到相关商品</p>
          <p class="search-empty__desc">
            没有找到与“{{ submittedKeyword }}”相关的内容，换个关键词试试
          </p>
          <button type="button" class="search-empty__btn" @click="resetSearch">重新搜索</button>
        </div>
      </template>

      <div v-else class="search-empty">
        <div class="search-empty__icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor"
               stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="11" cy="11" r="7"/>
            <path d="m20 20-3.5-3.5M8 11h6"/>
          </svg>
        </div>
        <p class="search-empty__title">输入关键词开始搜索</p>
        <p class="search-empty__desc">支持按商品名称、描述或分类查找</p>
      </div>
    </section>
  </div>
</template>

<style scoped lang="less">
.mobile-search-page {
  box-sizing: border-box;
  min-height: 100%;
  padding-bottom: 20px;
  background: var(--bomaos-back);
}

.search-top {
  padding: 12px 15px 14px;
  background: var(--bomaos-background-color);
}

.search-form {
  display: flex;
  align-items: center;
  gap: 9px;
}

.search-box {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 8px;
  box-sizing: border-box;
  height: 44px;
  padding: 0 12px;
  border: var(--bomaos-border-color);
  border-radius: 999px;
  background: var(--bomaos-gray-1);
  transition: border-color 0.18s ease, box-shadow 0.18s ease;

  &:focus-within {
    border-color: var(--bomaos-color-primary);
    background: var(--bomaos-background-color);
    box-shadow: 0 0 0 3px var(--bomaos-color-2);
  }
}

.search-box__icon {
  flex: none;
  color: var(--bomaos-text-color-3);
}

.search-box__input {
  flex: 1;
  min-width: 0;
  height: 100%;
  padding: 0;
  border: 0;
  outline: none;
  background: transparent;
  color: var(--bomaos-text-color);
  font-family: inherit;
  font-size: 14px;

  &::placeholder {
    color: var(--bomaos-text-color-3);
  }

  &::-webkit-search-cancel-button {
    display: none;
  }
}

.search-box__clear {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: var(--bomaos-gray-3);
  color: var(--bomaos-text-color-2);
  cursor: pointer;
}

.search-submit {
  flex: none;
  height: 44px;
  padding: 0 18px;
  border: 0;
  border-radius: 999px;
  background: linear-gradient(135deg, var(--bg-gradient-from) 0%, var(--bg-gradient-to) 100%);
  color: #fff;
  font-family: inherit;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  box-shadow: 0 6px 14px -6px color-mix(in srgb, var(--bg-gradient-from) 65%, transparent);
}

.search-hot {
  margin-top: 14px;
}

.search-hot__title {
  display: flex;
  align-items: center;
  gap: 5px;
  margin-bottom: 8px;
  color: var(--bomaos-text-color);
  font-size: 12px;
  font-weight: 600;
}

.search-hot__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.hot-tag {
  height: 28px;
  padding: 0 12px;
  border: var(--bomaos-border-color);
  border-radius: 999px;
  background: var(--bomaos-background-color);
  color: var(--bomaos-text-color-2);
  font-family: inherit;
  font-size: 12px;
  cursor: pointer;

  &.active {
    border-color: var(--bomaos-color-primary-border);
    background: var(--bomaos-color-2);
    color: var(--bomaos-color-primary);
  }
}

.search-content {
  padding: 12px 15px 0;
}

.search-result-bar {
  margin-bottom: 10px;
  color: var(--bomaos-text-color-2);
  font-size: 12px;
  line-height: 1.6;

  strong {
    color: var(--bomaos-color-primary);
  }
}

.search-result-bar__keyword {
  color: var(--bomaos-text-color);
  font-weight: 600;
}

.search-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.search-product-card {
  display: flex;
  gap: 11px;
  padding: 12px;
  border: var(--bomaos-border-color);
  border-radius: 15px;
  background: var(--bomaos-background-color);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.03);
  color: var(--bomaos-text-color);
  text-decoration: none;

  &:active {
    opacity: 0.94;
  }
}

.search-product-cover {
  flex: 0 0 68px;
  width: 68px;
  height: 68px;
  overflow: hidden;
  border-radius: 11px;
  background: var(--bomaos-gray-2);

  :deep(.van-image) {
    display: block;
    width: 100%;
    height: 100%;
  }

  :deep(.van-image img) {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
}

.search-product-cover__placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  color: var(--bomaos-gray-6);
}

.search-product-main {
  flex: 1;
  min-width: 0;
}

.search-product-name {
  overflow: hidden;
  color: var(--bomaos-text-color);
  font-size: 14px;
  font-weight: 600;
  line-height: 1.4;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.search-product-desc {
  margin-top: 3px;
  overflow: hidden;
  color: var(--bomaos-text-color-2);
  font-size: 12px;
  line-height: 1.5;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.search-product-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: 6px;
}

.search-product-price {
  color: var(--bomaos-color-primary);
  font-size: 15px;
  font-variant-numeric: tabular-nums;
  font-weight: 700;

  small {
    margin-right: 1px;
    font-size: 11px;
    font-weight: 500;
  }
}

.search-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 44px 20px;
  border: var(--bomaos-border-color);
  border-radius: 16px;
  background: var(--bomaos-background-color);
}

.search-empty__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 72px;
  height: 72px;
  border-radius: 50%;
  background: var(--bomaos-color-2);
  color: var(--bomaos-color-primary);
}

.search-empty__title {
  margin-top: 14px;
  color: var(--bomaos-text-color);
  font-size: 15px;
  font-weight: 600;
}

.search-empty__desc {
  margin-top: 6px;
  color: var(--bomaos-text-color-3);
  font-size: 12px;
  line-height: 1.6;
  text-align: center;
}

.search-empty__btn {
  height: 36px;
  margin-top: 16px;
  padding: 0 20px;
  border: 0;
  border-radius: 999px;
  background: var(--bomaos-color-primary);
  color: #fff;
  font-family: inherit;
  font-size: 13px;
  cursor: pointer;
}
</style>
