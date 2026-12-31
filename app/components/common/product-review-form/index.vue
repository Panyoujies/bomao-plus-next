<script setup lang="ts">
import type {OrdersDto} from "~/api/income/orders/model";
import { useMessage } from "naive-ui";
import {
  createProductReview,
  uploadProductReviewImage
} from "~/api/product/review";

const message = useMessage();

const { $isMobile } = useNuxtApp();
const isMobile = computed(() => $isMobile());

const props = defineProps<{
  show?: boolean;
  order?: OrdersDto | null;
}>();

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'success', order: OrdersDto): void;
}>();

const visible = computed({
  get: () => Boolean(props.show),
  set: (value: boolean) => emit('update:show', value)
});

const rating = ref(5);
const content = ref('');
const images = ref<string[]>([]);
const uploading = ref(false);
const submitLoading = ref(false);
const fileInput = ref<HTMLInputElement | null>(null);

const reset = () => {
  rating.value = 5;
  content.value = '';
  images.value = [];
  uploading.value = false;
  submitLoading.value = false;
};

watch(
    () => props.show,
    (value) => {
      if (value) {
        reset();
      }
    }
);

const openFilePicker = () => {
  if (uploading.value || submitLoading.value) return;
  fileInput.value?.click();
};

const removeImage = (index: number) => {
  images.value.splice(index, 1);
};

const onFiles = async (event: Event) => {
  const input = event.target as HTMLInputElement;
  const selected = Array.from(input.files ?? []);
  input.value = '';
  if (!selected.length) return;

  const remaining = 6 - images.value.length;
  if (remaining <= 0) {
    message.warning('最多上传6张图片');
    return;
  }
  const files = selected.slice(0, remaining);
  if (selected.length > remaining) {
    message.warning('最多上传6张图片');
  }

  uploading.value = true;
  try {
    for (const file of files) {
      if (!file.type.startsWith('image/')) {
        message.warning(`${file.name} 不是图片文件`);
        continue;
      }
      const data = new FormData();
      data.append('file', file);
      const result = await uploadProductReviewImage(data);
      if (result.url) {
        images.value.push(result.url);
      }
    }
  } catch (error) {
    message.error((error as Error).message || '图片上传失败');
  } finally {
    uploading.value = false;
  }
};

const submit = async () => {
  if (submitLoading.value) return;
  if (!rating.value) {
    message.warning('请选择评分');
    return;
  }
  const text = content.value.trim();
  if (!text) {
    message.warning('请填写评价内容');
    return;
  }
  if (!props.order?.orderId) {
    message.error('订单信息不完整');
    return;
  }
  submitLoading.value = true;
  try {
    const msg = await createProductReview({
      orderId: String(props.order.orderId),
      rating: rating.value,
      content: text,
      images: [...images.value]
    });
    message.success(msg || '评价成功');
    if (props.order) {
      emit('success', props.order);
    }
    visible.value = false;
  } catch (error) {
    message.error((error as Error).message || '评价提交失败');
  } finally {
    submitLoading.value = false;
  }
};
</script>

<template>
  <van-popup
      v-if="isMobile"
      v-model:show="visible"
      position="bottom"
      round
      teleport="body"
      :z-index="2500"
      class="product-review-form-popup"
      :style="{ backgroundColor: 'var(--bomaos-background-color)' }"
  >
    <div class="review-sheet">
      <div class="review-sheet__handle" aria-hidden="true"/>
      <button
          type="button"
          class="review-sheet__close"
          aria-label="关闭"
          @click="visible = false"
      >
        <van-icon name="cross"/>
      </button>
      <div class="review-sheet__header">
        <h3 class="review-sheet__title">评价商品</h3>
      </div>
      <div class="review-sheet__body">
        <div v-if="order" class="rf-product">
          <n-image
              v-if="order.coverImage"
              :src="order.coverImage"
              width="54"
              height="54"
              object-fit="cover"
              class="rf-product__image"
          />
          <div class="rf-product__meta">
            <div class="rf-product__name">{{ order.productName }}</div>
            <div class="rf-product__order">订单号：{{ order.orderId }}</div>
          </div>
        </div>

        <div class="rf-field">
          <div class="rf-label">评分</div>
          <n-rate v-model:value="rating" size="large" />
        </div>

        <div class="rf-field">
          <div class="rf-label">评价内容</div>
          <n-input
              v-model:value="content"
              type="textarea"
              maxlength="1000"
              show-count
              :autosize="{minRows: 4, maxRows: 8}"
              placeholder="分享您的使用体验，帮助其他用户做出选择"
          />
        </div>

        <div class="rf-field">
          <div class="rf-label">上传图片 <span>（选填，最多6张）</span></div>
          <div class="rf-upload">
            <div
                v-for="(image, index) in images"
                :key="image + index"
                class="rf-upload__item"
            >
              <n-image
                  :src="image"
                  width="74"
                  height="74"
                  object-fit="cover"
                  class="rf-upload__image"
              />
              <button
                  type="button"
                  class="rf-upload__remove"
                  aria-label="删除图片"
                  @click="removeImage(index)"
              >
                ×
              </button>
            </div>
            <button
                v-if="images.length < 6"
                type="button"
                class="rf-upload__add"
                :disabled="uploading"
                @click="openFilePicker"
            >
              <span v-if="uploading">上传中</span>
              <span v-else class="rf-upload__plus">+</span>
              <span v-if="!uploading" class="rf-upload__hint">添加图片</span>
            </button>
            <input
                ref="fileInput"
                type="file"
                accept="image/*"
                multiple
                hidden
                @change="onFiles"
            />
          </div>
        </div>
      </div>
      <div class="review-sheet__footer">
        <n-button :disabled="submitLoading" @click="visible = false">取消</n-button>
        <n-button
            type="primary"
            :loading="submitLoading"
            :disabled="uploading"
            @click="submit"
        >
          提交评价
        </n-button>
      </div>
    </div>
  </van-popup>

  <n-modal
      v-else
      v-model:show="visible"
      preset="card"
      title="评价商品"
      :bordered="false"
      class="product-review-form-modal"
      style="width: 520px; max-width: calc(100vw - 32px)"
  >
    <div v-if="order" class="rf-product">
      <n-image
          v-if="order.coverImage"
          :src="order.coverImage"
          width="54"
          height="54"
          object-fit="cover"
          class="rf-product__image"
      />
      <div class="rf-product__meta">
        <div class="rf-product__name">{{ order.productName }}</div>
        <div class="rf-product__order">订单号：{{ order.orderId }}</div>
      </div>
    </div>

    <div class="rf-field">
      <div class="rf-label">评分</div>
      <n-rate v-model:value="rating" size="large" />
    </div>

    <div class="rf-field">
      <div class="rf-label">评价内容</div>
      <n-input
          v-model:value="content"
          type="textarea"
          maxlength="1000"
          show-count
          :autosize="{minRows: 4, maxRows: 8}"
          placeholder="分享您的使用体验，帮助其他用户做出选择"
      />
    </div>

    <div class="rf-field">
      <div class="rf-label">上传图片 <span>（选填，最多6张）</span></div>
      <div class="rf-upload">
        <div
            v-for="(image, index) in images"
            :key="image + index"
            class="rf-upload__item"
        >
          <n-image
              :src="image"
              width="74"
              height="74"
              object-fit="cover"
              class="rf-upload__image"
          />
          <button
              type="button"
              class="rf-upload__remove"
              aria-label="删除图片"
              @click="removeImage(index)"
          >
            ×
          </button>
        </div>
        <button
            v-if="images.length < 6"
            type="button"
            class="rf-upload__add"
            :disabled="uploading"
            @click="openFilePicker"
        >
          <span v-if="uploading">上传中</span>
          <span v-else class="rf-upload__plus">+</span>
          <span v-if="!uploading" class="rf-upload__hint">添加图片</span>
        </button>
        <input
            ref="fileInput"
            type="file"
            accept="image/*"
            multiple
            hidden
            @change="onFiles"
        />
      </div>
    </div>

    <template #footer>
      <div class="rf-actions">
        <n-button :disabled="submitLoading" @click="visible = false">取消</n-button>
        <n-button
            type="primary"
            :loading="submitLoading"
            :disabled="uploading"
            @click="submit"
        >
          提交评价
        </n-button>
      </div>
    </template>
  </n-modal>
</template>



<style scoped lang="less">
.product-review-form-popup {
  overflow: hidden;
  border-radius: 18px 18px 0 0 !important;
}

.review-sheet {
  position: relative;
  display: flex;
  flex-direction: column;
  max-height: 88vh;
  background: var(--bomaos-background-color);
  color: var(--bomaos-text-color);
}

.review-sheet__handle {
  flex: none;
  width: 36px;
  height: 4px;
  margin: 9px auto 0;
  border-radius: 999px;
  background: var(--bomaos-gray-5);
}

.review-sheet__close {
  position: absolute;
  top: 12px;
  right: 12px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: var(--bomaos-gray-2);
  color: var(--bomaos-text-color-2);
  font-size: 16px;
  cursor: pointer;
}

.review-sheet__header {
  flex: none;
  padding: 10px 52px 6px 18px;
}

.review-sheet__title {
  margin: 0;
  color: var(--bomaos-text-color);
  font-size: 18px;
  font-weight: 700;
  line-height: 1.3;
}

.review-sheet__body {
  flex: 1;
  min-height: 0;
  padding: 8px 18px 16px;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
}

.review-sheet__body .rf-product {
  margin-bottom: 14px;
  border: var(--bomaos-border-color);
  background: var(--bomaos-back);
}

.review-sheet__footer {
  flex: none;
  display: flex;
  gap: 10px;
  padding: 10px 18px calc(12px + env(safe-area-inset-bottom));
  border-top: 1px solid var(--bomaos-border-color);
  background: var(--bomaos-background-color);
}

.review-sheet__footer :deep(.n-button) {
  flex: 1;
}

.rf-product {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  margin-bottom: 18px;
  border-radius: 8px;
  background: var(--bomaos-surface-soft);

  &__image {
    flex: none;
    border-radius: 6px;
    overflow: hidden;
  }

  &__meta {
    min-width: 0;
  }

  &__name {
    font-size: 14px;
    font-weight: 500;
    color: var(--bomaos-text-color);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__order {
    margin-top: 4px;
    font-size: 12px;
    color: var(--bomaos-text-color-2);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.rf-field {
  & + & {
    margin-top: 18px;
  }
}

.rf-label {
  margin-bottom: 8px;
  font-size: 14px;
  font-weight: 500;
  color: var(--bomaos-text-color);

  span {
    font-size: 12px;
    font-weight: 400;
    color: var(--bomaos-text-color-2);
  }
}

.rf-upload {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;

  &__item {
    position: relative;
    width: 74px;
    height: 74px;
  }

  &__image {
    width: 74px;
    height: 74px;
    border-radius: 6px;
    overflow: hidden;
  }

  &__remove {
    position: absolute;
    top: -6px;
    right: -6px;
    width: 20px;
    height: 20px;
    border: none;
    border-radius: 50%;
    background: rgba(0, 0, 0, 0.62);
    color: #fff;
    font-size: 14px;
    line-height: 18px;
    cursor: pointer;
    padding: 0;
  }

  &__add {
    width: 74px;
    height: 74px;
    border: 1px dashed var(--bomaos-border-color);
    border-radius: 6px;
    background: transparent;
    color: var(--bomaos-text-color-2);
    cursor: pointer;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2px;

    &:disabled {
      cursor: not-allowed;
      opacity: 0.65;
    }
  }

  &__plus {
    font-size: 22px;
    line-height: 1;
    color: var(--bomaos-color-primary);
  }

  &__hint {
    font-size: 11px;
  }
}

.rf-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}
</style>
