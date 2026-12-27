import { listCarousels, type CarouselItem } from '~/api/carousel';

export const MOBILE_HOME_CAROUSEL_KEY = 'mobile-home-carousel';
export const MOBILE_HOME_CAROUSEL_AVAILABLE_KEY = 'mobile-home-carousel-available';

/** 获取移动端首页轮播配置（展示端为 mobile） */
export async function fetchMobileHomeCarousels(): Promise<CarouselItem[]> {
  try {
    const items = await listCarousels('mobile');
    return Array.isArray(items) ? items : [];
  } catch {
    return [];
  }
}

export function hasDisplayableMobileCarousel(items: CarouselItem[]) {
  return items.some((item) => !!item.image || !!item.video);
}
