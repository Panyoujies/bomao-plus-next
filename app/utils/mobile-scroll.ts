/**
 * 移动端页面滚动位置持久化。
 * 使用 sessionStorage 按 fullPath 记录滚动位置，用于刷新恢复与返回恢复。
 */
export const MOBILE_SCROLL_STORAGE_KEY = 'bomaos-mobile-scroll-positions-v1';
const MOBILE_SCROLL_BACKUP_KEY = `${MOBILE_SCROLL_STORAGE_KEY}:backup`;
const BACKUP_TTL_MS = 5 * 60 * 1000;

const positions: Record<string, number> = {};
let loaded = false;

export function normalizeMobileScrollTop(value: unknown): number {
  const num = Number(value);
  return Number.isFinite(num) && num > 0 ? Math.round(num) : 0;
}

function isReloadNavigation(): boolean {
  try {
    const entries = performance.getEntriesByType?.('navigation') as
      | PerformanceNavigationTiming[]
      | undefined;
    if (entries && entries.length > 0) {
      return entries[0].type === 'reload';
    }
    const legacyType = (performance as Performance & { navigation?: { type?: number } })
      .navigation?.type;
    return legacyType === 1;
  } catch {
    return false;
  }
}

function applyPositionMap(source: Record<string, unknown> | null | undefined) {
  if (!source || typeof source !== 'object') {
    return 0;
  }
  let count = 0;
  for (const [key, value] of Object.entries(source)) {
    const top = normalizeMobileScrollTop(value);
    if (key && top > 0) {
      positions[key] = top;
      count += 1;
    }
  }
  return count;
}

function loadPositions() {
  if (loaded || !import.meta.client) {
    return;
  }
  loaded = true;
  let loadedCount = 0;
  try {
    const raw = sessionStorage.getItem(MOBILE_SCROLL_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, unknown> | null;
      loadedCount = applyPositionMap(parsed);
    }
  } catch {
    // 忽略隐私模式或存储异常
  }
  // 某些移动浏览器刷新时会清空 sessionStorage，刷新场景下使用最近 5 分钟的 localStorage 备份兜底
  if (loadedCount === 0 && isReloadNavigation()) {
    try {
      const rawBackup = localStorage.getItem(MOBILE_SCROLL_BACKUP_KEY);
      if (!rawBackup) return;
      const backup = JSON.parse(rawBackup) as {
        savedAt?: number;
        positions?: Record<string, unknown>;
      } | null;
      if (
        !backup ||
        typeof backup.savedAt !== 'number' ||
        Date.now() - backup.savedAt > BACKUP_TTL_MS
      ) {
        return;
      }
      applyPositionMap(backup.positions);
    } catch {
      // 忽略备份读取异常
    }
  }
}

/** 获取内存中的全部滚动位置（直接返回共享对象，供路由插件同步写入） */
export function getMobileScrollPositions(): Record<string, number> {
  loadPositions();
  return positions;
}

/** 将内存中的滚动位置同步到 sessionStorage */
export function flushMobileScrollPositions() {
  if (!import.meta.client) {
    return;
  }
  const serialized = JSON.stringify(positions);
  try {
    sessionStorage.setItem(MOBILE_SCROLL_STORAGE_KEY, serialized);
  } catch {
    // 忽略隐私模式或存储超限
  }
  try {
    localStorage.setItem(
      MOBILE_SCROLL_BACKUP_KEY,
      JSON.stringify({ savedAt: Date.now(), positions })
    );
  } catch {
    // 忽略 localStorage 不可用
  }
}

/** 保存单个页面的滚动位置并立即落盘 */
export function saveMobileScrollPosition(fullPath: string, top: unknown) {
  if (!import.meta.client || !fullPath) {
    return;
  }
  loadPositions();
  positions[fullPath] = normalizeMobileScrollTop(top);
  flushMobileScrollPositions();
}

/** 读取某个页面保存的滚动位置 */
export function readMobileScrollPosition(fullPath: string): number {
  if (!import.meta.client || !fullPath) {
    return 0;
  }
  loadPositions();
  return normalizeMobileScrollTop(positions[fullPath]);
}
