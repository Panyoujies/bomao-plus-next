import request from '~/composables/request';

export type CarouselTerminal = 'pc' | 'mobile';

export interface CarouselItem {
  id?: number;
  title?: string;
  subtitle?: string;
  info?: string;
  image?: string;
  mediaType?: string;
  terminal?: CarouselTerminal | string;
  showText?: number;
  video?: string;
  link?: string;
  sortNumber?: number;
  status?: number;
}

/**
 * 查询首页轮播图
 */
export async function listCarousels(terminal?: CarouselTerminal) {
  const res = await request.get<CarouselItem[]>(
    '/carousel/list',
    terminal ? { terminal } : null,
    { server: true }
  );
  if (res.code === 0 && res.data) {
    return res.data;
  }
  return Promise.reject(new Error(res.message));
}
