import { nextTick, onBeforeUnmount, onMounted, ref, watch, type Ref } from 'vue';

export interface JellyIndicatorRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface JellyIndicatorOptions {
  /** 标签按钮选择器 */
  buttonSelector?: string;
  /** 动画时长（毫秒） */
  duration?: number;
  /** 自定义指示器目标区域，例如移动端下划线固定在文字下方 */
  getRect?: (button: HTMLElement, container: HTMLElement) => JellyIndicatorRect;
}

/**
 * 为自定义标签栏提供左右切换的“果冻”选中指示器。
 * 指示器会从上一个标签滑动到当前标签，并在途中拉伸、回弹。
 */
export function useJellyIndicator(
  containerRef: Ref<HTMLElement | null>,
  indicatorRef: Ref<HTMLElement | null>,
  activeIndex: Ref<number> | (() => number),
  options: JellyIndicatorOptions = {}
) {
  const buttonSelector = options.buttonSelector ?? '[role="tab"]';
  const duration = options.duration ?? 460;
  const ready = ref(false);

  let animation: Animation | null = null;
  let resizeObserver: ResizeObserver | null = null;
  let resizeFrame = 0;

  const getIndex = () =>
    typeof activeIndex === 'function' ? activeIndex() : activeIndex.value;

  const getButtons = () => {
    const container = containerRef.value;
    if (!container) {
      return [];
    }
    return Array.from(
      container.querySelectorAll<HTMLElement>(buttonSelector)
    );
  };

  const measure = (
    button: HTMLElement,
    container: HTMLElement
  ): JellyIndicatorRect => {
    if (options.getRect) {
      return options.getRect(button, container);
    }
    const containerRect = container.getBoundingClientRect();
    const buttonRect = button.getBoundingClientRect();
    return {
      left: buttonRect.left - containerRect.left + container.scrollLeft,
      top: buttonRect.top - containerRect.top + container.scrollTop,
      width: buttonRect.width,
      height: buttonRect.height
    };
  };

  const applyRect = (rect: JellyIndicatorRect) => {
    const indicator = indicatorRef.value;
    if (!indicator) {
      return;
    }
    indicator.style.left = `${rect.left}px`;
    indicator.style.top = `${rect.top}px`;
    indicator.style.width = `${rect.width}px`;
    indicator.style.height = `${rect.height}px`;
  };

  const sync = (animate = true) => {
    const container = containerRef.value;
    const indicator = indicatorRef.value;
    if (!container || !indicator) {
      return;
    }
    const button = getButtons()[getIndex()];
    if (!button) {
      return;
    }

    const next = measure(button, container);
    if (!ready.value) {
      applyRect(next);
      ready.value = true;
      return;
    }

    // 正在播放动画时忽略尺寸观察回调，避免字体加粗等布局变化打断果冻动画
    if (!animate && animation) {
      return;
    }

    const containerRect = container.getBoundingClientRect();
    const visualRect = indicator.getBoundingClientRect();
    const previous: JellyIndicatorRect = {
      left: visualRect.left - containerRect.left + container.scrollLeft,
      top: visualRect.top - containerRect.top + container.scrollTop,
      width: visualRect.width,
      height: visualRect.height
    };

    if (animation) {
      animation.cancel();
      animation = null;
    }

    const samePosition =
      Math.abs(previous.left - next.left) < 0.5 &&
      Math.abs(previous.top - next.top) < 0.5 &&
      Math.abs(previous.width - next.width) < 0.5 &&
      Math.abs(previous.height - next.height) < 0.5;

    applyRect(next);

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (!animate || samePosition || prefersReducedMotion || typeof indicator.animate !== 'function') {
      return;
    }

    const oldCenterX = previous.left + previous.width / 2;
    const newCenterX = next.left + next.width / 2;
    const oldCenterY = previous.top + previous.height / 2;
    const newCenterY = next.top + next.height / 2;
    const deltaX = oldCenterX - newCenterX;
    const deltaY = oldCenterY - newCenterY;
    const direction = Math.sign(newCenterX - oldCenterX) || 1;
    const scaleXFrom = next.width > 0 ? previous.width / next.width : 1;
    const scaleYFrom = next.height > 0 ? previous.height / next.height : 1;
    const overshoot =
      direction * Math.min(6, Math.max(2.5, Math.abs(deltaX) * 0.055));
    const stretch = Math.min(1.2, 1 + Math.abs(deltaX) / 520);

    animation = indicator.animate(
      [
        {
          transform: `translate(${deltaX}px, ${deltaY}px) scale(${scaleXFrom}, ${scaleYFrom})`,
          offset: 0
        },
        {
          transform: `translate(${deltaX * 0.18}px, 0px) scale(${Math.max(1.14, stretch)}, 0.9)`,
          offset: 0.46
        },
        {
          transform: `translate(${overshoot}px, 0px) scale(0.93, 1.08)`,
          offset: 0.68
        },
        {
          transform: `translate(${-overshoot * 0.35}px, 0px) scale(1.05, 0.97)`,
          offset: 0.85
        },
        {
          transform: 'translate(0px, 0px) scale(1, 1)',
          offset: 1
        }
      ],
      {
        duration,
        easing: 'cubic-bezier(0.22, 0.7, 0.28, 1)'
      }
    );
    animation.onfinish = () => {
      animation = null;
      // 动画期间如果窗口尺寸发生变化，结束后按最终布局重新校准
      sync(false);
    };
  };

  const scheduleResizeSync = () => {
    if (resizeFrame) {
      return;
    }
    resizeFrame = requestAnimationFrame(() => {
      resizeFrame = 0;
      sync(false);
    });
  };

  watch(
    getIndex,
    async () => {
      await nextTick();
      sync(true);
    }
  );

  onMounted(async () => {
    await nextTick();
    sync(false);
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(scheduleResizeSync);
      if (containerRef.value) {
        resizeObserver.observe(containerRef.value);
        getButtons().forEach((button) => resizeObserver?.observe(button));
      }
    }
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready.then(() => sync(false)).catch(() => {});
    }
  });

  onBeforeUnmount(() => {
    if (resizeFrame) {
      cancelAnimationFrame(resizeFrame);
      resizeFrame = 0;
    }
    resizeObserver?.disconnect();
    resizeObserver = null;
    animation?.cancel();
    animation = null;
  });

  return { ready, sync };
}
