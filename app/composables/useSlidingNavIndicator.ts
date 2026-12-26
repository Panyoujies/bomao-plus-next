import type { CSSProperties } from "vue";

/**
 * 首页左侧分类导航的滑动选中条。
 * 通过测量当前 .nav-item.active 的位置，让选中条平滑移动到目标分类。
 */
export function useSlidingNavIndicator() {
  const listRef = ref<HTMLElement | null>(null);
  const indicatorStyle = ref<CSSProperties>({ opacity: "0" });
  let frame: number | null = null;
  let observer: ResizeObserver | null = null;
  let classObserver: MutationObserver | null = null;

  const updateIndicator = async () => {
    await nextTick();
    const list = listRef.value;
    const active = list?.querySelector<HTMLElement>(".nav-item.active");
    if (!list || !active) {
      indicatorStyle.value = { opacity: "0" };
      return;
    }
    const listRect = list.getBoundingClientRect();
    const activeRect = active.getBoundingClientRect();
    indicatorStyle.value = {
      top: `${activeRect.top - listRect.top + activeRect.height / 2}px`,
      height: `${Math.max(activeRect.height * 0.3, 12)}px`,
      opacity: "1"
    };
  };

  const scheduleUpdate = () => {
    if (import.meta.server) {
      return;
    }
    if (frame != null) {
      cancelAnimationFrame(frame);
    }
    frame = requestAnimationFrame(() => {
      frame = null;
      updateIndicator().catch(() => {});
    });
  };

  const observeList = (element: HTMLElement | null) => {
    classObserver?.disconnect();
    classObserver = null;
    if (element && typeof MutationObserver !== "undefined") {
      classObserver = new MutationObserver(scheduleUpdate);
      classObserver.observe(element, {
        subtree: true,
        attributes: true,
        attributeFilter: ["class"],
        childList: true
      });
    }
  };

  watch(
      listRef,
      (element) => {
        observer?.disconnect();
        if (element) {
          observer?.observe(element);
        }
        observeList(element);
        scheduleUpdate();
      },
      { flush: "post" }
  );

  onMounted(() => {
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(scheduleUpdate);
      if (listRef.value) {
        observer.observe(listRef.value);
      }
    }
    observeList(listRef.value);
    window.addEventListener("resize", scheduleUpdate);
    scheduleUpdate();
  });

  onBeforeUnmount(() => {
    if (frame != null) {
      cancelAnimationFrame(frame);
      frame = null;
    }
    observer?.disconnect();
    observer = null;
    classObserver?.disconnect();
    classObserver = null;
    window.removeEventListener("resize", scheduleUpdate);
  });

  return { listRef, indicatorStyle, updateIndicator, scheduleUpdate };
}
