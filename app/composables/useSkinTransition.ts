type ViewTransitionLike = {
  ready: Promise<void>;
  finished: Promise<void>;
};

type DocumentWithViewTransition = Document & {
  startViewTransition?: (
    callback: () => void | Promise<void>
  ) => ViewTransitionLike;
};

export type SkinTransitionOrigin = {
  x: number;
  y: number;
};

const DURATION = 560;
const EASING = 'cubic-bezier(0.4, 0, 0.2, 1)';

/**
 * 皮肤切换过场：使用 View Transitions API，
 * 让新皮肤以点击的皮肤选项为圆心，像日夜切换一样向外圆形扩散。
 */
export function useSkinTransition() {
  let runId = 0;

  const runSkinTransition = async (
    apply: () => void | Promise<void>,
    origin?: SkinTransitionOrigin
  ) => {
    if (import.meta.server) {
      await apply();
      return;
    }
    const doc = document as DocumentWithViewTransition;
    const reduceMotion =
      window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false;
    if (!doc.startViewTransition || reduceMotion) {
      await apply();
      return;
    }

    const root = document.documentElement;
    // 未传点击位置时（例如异步上传完成）从屏幕中心扩散
    const x = origin?.x ?? window.innerWidth / 2;
    const y = origin?.y ?? window.innerHeight / 2;
    const radius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y)
    );
    const currentRun = ++runId;
    let applied = false;
    const applyOnce = async () => {
      if (applied) {
        return;
      }
      applied = true;
      await apply();
      await nextTick();
    };
    const cleanup = () => {
      if (currentRun === runId) {
        root.classList.remove('skin-transitioning');
      }
    };

    try {
      root.classList.add('skin-transitioning');
      const transition = doc.startViewTransition(applyOnce);
      await transition.ready;
      root.classList.remove('skin-transitioning');
      const animation = root.animate(
        {
          clipPath: [
            `circle(0px at ${x}px ${y}px)`,
            `circle(${radius}px at ${x}px ${y}px)`
          ]
        },
        {
          duration: DURATION,
          easing: EASING,
          pseudoElement: '::view-transition-new(root)'
        }
      );
      animation.finished.catch(() => {}).finally(cleanup);
      transition.finished.catch(() => {}).finally(cleanup);
      await applyOnce();
    } catch {
      cleanup();
      await applyOnce();
    }
  };

  return { runSkinTransition };
}
