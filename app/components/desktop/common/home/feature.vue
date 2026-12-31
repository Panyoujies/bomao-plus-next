<script setup lang="ts">
// 用户评论数据
import {ref} from "vue";
import {resolveHomeReviews} from "~/utils/home-reviews";
import {useSettingStore} from "~/store/useSettingStore";

// 轮播图当前索引
const carouselActiveIndex = ref(0);
// 轮播图引用
const carousel = ref<any>(null);

const settingStore = useSettingStore();
const reviews = computed(() =>
  resolveHomeReviews(settingStore.setting?.homeReviewConfig)
);

// 生成星级评分显示
const getRatingStars = (rating: number) => {
  return Array(5).fill(0).map((_, index) => index < rating);
};

// 轮播图切换处理函数
const handleCarouselChange = (currentIndex: number) => {
  carouselActiveIndex.value = currentIndex;
};

// 点击指示点切换轮播图
const handleDotClick = (index: number) => {
  carouselActiveIndex.value = index;
  // 通过ref调用轮播图的to方法切换幻灯片
  if (carousel.value) {
    carousel.value.to(index);
  }
};

// 上一张轮播图
const prevSlide = () => {
  if (carousel.value) {
    carousel.value.prev();
  }
};

// 下一张轮播图
const nextSlide = () => {
  if (carousel.value) {
    carousel.value.next();
  }
};
</script>

<template>
  <!-- Features -->
  <div v-if="reviews.length" class="features-section">
    <div class="container">
      <h2 class="reviews-title">客户的评价</h2>
      <div class="carousel-container">
        <n-carousel
            ref="carousel"
            :slides-per-view="3"
            :space-between="20"
            :loop="true"
            draggable
            autoplay
            @update:current-index="handleCarouselChange"
            :show-dots="false"
            class="reviews-carousel"
        >
          <div v-for="review in reviews" :key="review.id" class="review-card">
            <div class="review-header">
              <div class="user-info">
                <img
                    :src="review.avatar || '/assets/images/avatar.svg'"
                    :alt="review.username"
                    class="user-avatar"
                >
                <div class="user-details">
                  <h3 class="user-name">{{ review.username }}</h3>
                  <div class="rating">
                      <span
                          v-for="(isFilled, index) in getRatingStars(review.rating)"
                          :key="index"
                          :class="['star', isFilled ? 'filled' : 'empty']"
                      >
                        ★
                      </span>
                  </div>
                </div>
              </div>
              <div v-if="review.date" class="review-date">{{ review.date }}</div>
            </div>
            <p class="review-comment">{{ review.comment }}</p>
          </div>
        </n-carousel>
        
        <!-- 左侧按钮 -->
        <div class="carousel-arrow carousel-arrow-prev" @click="prevSlide">
          <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M15 19L8 12L15 5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </div>
        
        <!-- 右侧按钮 -->
        <div class="carousel-arrow carousel-arrow-next" @click="nextSlide">
          <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M9 5L16 12L9 19" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </div>
      </div>
      
      <!-- 轮播指示点 -->
      <div v-if="reviews.length > 3" class="carousel-dots-container">
        <div class="n-carousel__dots n-carousel__dots--line">
          <div
              class="n-carousel__dot"
              v-for="index of (reviews.length - 2)"
              :key="index"
              :class="{ ['n-carousel__dot--active']: carouselActiveIndex === index - 1 }"
              @click="handleDotClick(index - 1)"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped lang="less">

/* Features section */
.features-section {
  padding: 38px 0 42px;
  border-top: 1px solid color-mix(in srgb, var(--bomaos-text-color) 5%, transparent);
  background-color: var(--bomaos-background-color);
}

.reviews-title {
  position: relative;
  margin: 0 0 30px;
  padding-bottom: 14px;
  color: var(--bomaos-color-dark);
  font-size: 25px;
  font-weight: 700;
  line-height: 1.3;
  text-align: center;
  letter-spacing: 0.2px;

  &::after {
    content: "";
    position: absolute;
    left: 50%;
    bottom: 0;
    width: 32px;
    height: 3px;
    border-radius: 999px;
    background: linear-gradient(90deg, var(--bg-gradient-from), var(--bg-gradient-to));
    transform: translateX(-50%);
  }
}

.reviews-carousel {
  padding: 10px 0;

  /*
   * n-carousel 的 slides-per-view 依赖客户端测量容器宽度后才写入行内宽度。
   * SSR 阶段没有行内宽度，slide 默认 width:100%，会出现“一张卡片占满整行，
   * 水合后才变成三张”的跳动。这里按同样的公式给 CSS 兜底宽度，
   * 水合后 Naive 写入的行内宽度会覆盖它（两者数值一致）。
   */
  :deep(.n-carousel__slide) {
    width: calc((100% - 40px) / 3);
    margin-right: 20px;
  }
}

.review-card {
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  height: 100%;
  padding: 20px;
  border: var(--bomaos-pc-card-border, var(--bomaos-border-color));
  border-radius: var(--bomaos-pc-card-radius, 16px);
  background-color: var(--bomaos-background-color);
  box-shadow: var(--bomaos-pc-card-shadow, 0 2px 10px rgba(0, 0, 0, 0.03));
  transition: transform 0.2s ease, box-shadow 0.2s ease;

  &:hover {
    transform: translateY(-2px);
    box-shadow: var(--bomaos-pc-card-shadow-hover, 0 12px 28px -16px rgba(15, 23, 42, 0.2));
  }
}

.review-header {
  display: flex;
  justify-content: space-between;
  margin-bottom: 15px;
}

.user-info {
  display: flex;
  align-items: center;
}

.user-avatar {
  width: 46px;
  height: 46px;
  border: 2px solid var(--bomaos-color-1);
  border-radius: 50%;
  object-fit: cover;
}

.user-details {
  margin-left: 12px;
}

.user-name {
  margin: 0 0 4px;
  color: var(--bomaos-color-dark);
  font-size: 15px;
  font-weight: 600;
}

.rating {
  display: flex;
}

.star {
  color: var(--bomaos-gray-4);
  font-size: 16px;

  &.filled {
    color: var(--bomaos-edg-color-7);
  }
}

.review-date {
  color: var(--bomaos-text-color-2);
  font-size: 12px;
}

.review-comment {
  color: var(--bomaos-text-color-2);
  font-size: 14px;
  line-height: 1.7;
  overflow: hidden;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 4;
  flex-grow: 1;
}

/* 轮播指示点容器 */
.carousel-dots-container {
  display: flex;
  justify-content: center;
  width: 100%;
  margin-top: 25px;
}

/* 修改现有轮播指示点样式 */
.n-carousel__dots {
  position: relative;
  transform: none;
  display: flex;
  flex-wrap: nowrap;

  &.n-carousel__dots--line .n-carousel__dot {
    border-radius: 9999px;
    width: 16px;
    height: 4px;
    background-color: hsla(0, 0%, 24%, 0.3);
    cursor: pointer;
    transition: width .3s cubic-bezier(.4, 0, .2, 1), box-shadow .3s cubic-bezier(.4, 0, .2, 1), background-color .3s cubic-bezier(.4, 0, .2, 1);
    outline: none;
    margin: 0 4px;

    &.n-carousel__dot--active {
      width: 24px;
      background-color: var(--bomaos-color-primary) !important;
    }
  }
}

/* 轮播容器样式 */
.carousel-container {
  position: relative;
}

/* 轮播箭头按钮样式 */
.carousel-arrow {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border: var(--bomaos-pc-card-border, var(--bomaos-border-color));
  border-radius: 50%;
  background-color: var(--bomaos-background-color);
  box-shadow: 0 8px 20px -10px rgba(15, 23, 42, 0.28);
  cursor: pointer;
  z-index: 10;
  transition: border-color 0.2s ease, background-color 0.2s ease, transform 0.2s ease;

  svg {
    width: 19px;
    height: 19px;
    color: var(--bomaos-text-color-2);
  }

  &:hover {
    border-color: var(--bomaos-color-primary-border);
    background-color: var(--bomaos-color-2);
    transform: translateY(-50%) scale(1.04);

    svg {
      color: var(--bomaos-color-primary);
    }
  }
}

.carousel-arrow-prev {
  left: -20px;
}

.carousel-arrow-next {
  right: -20px;
}
</style>