<template>
  <canvas ref="canvasRef" class="download-hero-grid" aria-hidden="true"></canvas>
</template>

<script setup lang="ts">
import {onBeforeUnmount, onMounted, ref} from 'vue';

interface Trail {
  axis: 'h' | 'v';
  line: number;
  start: number;
  progress: number;
  length: number;
  speed: number;
  direction: 1 | -1;
  color: string;
}

interface HoverCell {
  col: number;
  row: number;
  color: string;
  life: number;
}

const canvasRef = ref<HTMLCanvasElement | null>(null);

const CELL = 10;
const MAX_TRAILS = 3;
const HOVER_LIFE = 0.72;
const MAX_HOVER_CELLS = 90;

let ctx: CanvasRenderingContext2D | null = null;
let width = 0;
let height = 0;
let dpr = 1;
let frameId = 0;
let lastFrame = 0;
let elapsed = 0;
let spawnTimer = 0;
let reducedMotion = false;
let isDark = false;
let resizeObserver: ResizeObserver | null = null;
let themeObserver: MutationObserver | null = null;

const trails: Trail[] = [];
const hoverCells = new Map<string, HoverCell>();
let hoverActive = false;
let hoverX = 0;
let hoverY = 0;
let lastHover: {col: number; row: number} | null = null;

let lightColors = ['#409eff', '#111827', '#6b7280', '#9ca3af'];
let darkColors = ['#409eff', '#f3f4f6', '#9ca3af', '#4b5563'];

const cornerPalette = {
  light: {
    left: ['#111827', '#409eff', '#9ca3af', '#bfdbfe'],
    right: ['#409eff', '#111827', '#6b7280', '#93c5fd']
  },
  dark: {
    left: ['#f3f4f6', '#409eff', '#9ca3af', '#93c5fd'],
    right: ['#409eff', '#f3f4f6', '#6b7280', '#60a5fa']
  }
};

const cornerLayout = [
  {x: 0, y: 0, animate: false, color: 0},
  {x: 1, y: 0, animate: true, color: 1},
  {x: 0, y: 1, animate: true, color: 2},
  {x: 1, y: 1, animate: false, color: 3}
];

const pickColor = () =>
  (isDark ? darkColors : lightColors)[
    Math.floor(Math.random() * (isDark ? darkColors : lightColors).length)
  ];

const hexToRgba = (hex: string, alpha: number) => {
  const value = hex.replace('#', '');
  const r = parseInt(value.slice(0, 2), 16);
  const g = parseInt(value.slice(2, 4), 16);
  const b = parseInt(value.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
};

const normalizeHex = (raw: string) => {
  const value = raw.trim();
  if (/^#[0-9a-f]{6}$/i.test(value)) {
    return value.toLowerCase();
  }
  if (/^#[0-9a-f]{3}$/i.test(value)) {
    return (
      '#' +
      value
        .slice(1)
        .split('')
        .map((char) => char + char)
        .join('')
    ).toLowerCase();
  }
  const rgb = value.match(/rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/i);
  if (rgb) {
    return (
      '#' +
      [1, 2, 3]
        .map((index) => Number(rgb[index]).toString(16).padStart(2, '0'))
        .join('')
    );
  }
  return '#409eff';
};

const mixHex = (a: string, b: string, weight: number) => {
  const parse = (hex: string) => {
    const value = normalizeHex(hex).slice(1);
    return [
      parseInt(value.slice(0, 2), 16),
      parseInt(value.slice(2, 4), 16),
      parseInt(value.slice(4, 6), 16)
    ];
  };
  const first = parse(a);
  const second = parse(b);
  return (
    '#' +
    first
      .map((channel, index) =>
        Math.round(channel + (second[index] - channel) * weight)
          .toString(16)
          .padStart(2, '0')
      )
      .join('')
  );
};

const readPrimaryHex = () => {
  if (!canvasRef.value) {
    return '#409eff';
  }
  const styles = getComputedStyle(canvasRef.value);
  return normalizeHex(styles.getPropertyValue('--bomaos-color-primary'));
};

const cellColor = (col: number, row: number) => {
  const palette = isDark ? darkColors : lightColors;
  return palette[Math.abs(col * 13 + row * 7) % palette.length];
};

const addHoverCell = (col: number, row: number) => {
  if (col < 0 || row < 0 || col * CELL > width || row * CELL > height) {
    return;
  }
  const key = `${col}:${row}`;
  const existing = hoverCells.get(key);
  if (existing) {
    existing.life = HOVER_LIFE;
    return;
  }
  if (hoverCells.size >= MAX_HOVER_CELLS) {
    const oldest = hoverCells.keys().next().value;
    if (oldest !== undefined) {
      hoverCells.delete(oldest);
    }
  }
  hoverCells.set(key, {
    col,
    row,
    color: cellColor(col, row),
    life: HOVER_LIFE
  });
};

const addHoverPath = (
  from: {col: number; row: number},
  to: {col: number; row: number}
) => {
  const dx = to.col - from.col;
  const dy = to.row - from.row;
  const steps = Math.min(40, Math.max(Math.abs(dx), Math.abs(dy)));
  for (let i = 1; i <= steps; i++) {
    addHoverCell(
      Math.round(from.col + (dx * i) / steps),
      Math.round(from.row + (dy * i) / steps)
    );
  }
};

const updateHoverCells = (delta: number) => {
  for (const [key, cell] of hoverCells) {
    cell.life -= delta * 0.016;
    if (cell.life <= 0) {
      hoverCells.delete(key);
    }
  }
};

const drawHoverCells = () => {
  if (!ctx) {
    return;
  }
  hoverCells.forEach((cell) => {
    const ratio = Math.max(0, Math.min(1, cell.life / HOVER_LIFE));
    const x = cell.col * CELL;
    const y = cell.row * CELL;
    ctx!.fillStyle = hexToRgba(cell.color, 0.08 * ratio);
    ctx!.fillRect(x, y, CELL, CELL);
    const size = 2.5 + 3.5 * ratio;
    ctx!.fillStyle = hexToRgba(cell.color, 0.85 * ratio);
    ctx!.fillRect(x + (CELL - size) / 2, y + (CELL - size) / 2, size, size);
  });

  if (hoverActive) {
    const col = Math.floor(hoverX / CELL);
    const row = Math.floor(hoverY / CELL);
    const color = cellColor(col, row);
    const x = col * CELL;
    const y = row * CELL;
    ctx.strokeStyle = hexToRgba(color, 0.5);
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, CELL - 1, CELL - 1);
    const size = 6;
    ctx.fillStyle = hexToRgba(color, 0.9);
    ctx.fillRect(x + (CELL - size) / 2, y + (CELL - size) / 2, size, size);
  }
};

const onPointerMove = (event: PointerEvent) => {
  if (event.pointerType === 'touch' || reducedMotion || !canvasRef.value) {
    return;
  }
  const rect = canvasRef.value.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;
  const visibleBottom = Math.min(rect.height, height * 0.5);
  if (x < 0 || x > rect.width || y < 0 || y > visibleBottom) {
    hoverActive = false;
    lastHover = null;
    return;
  }
  hoverActive = true;
  hoverX = x;
  hoverY = y;
  const current = {
    col: Math.floor(x / CELL),
    row: Math.floor(y / CELL)
  };
  if (!lastHover) {
    addHoverCell(current.col, current.row);
  } else if (
    current.col !== lastHover.col ||
    current.row !== lastHover.row
  ) {
    addHoverPath(lastHover, current);
  }
  lastHover = current;
};

const onPointerLeave = () => {
  hoverActive = false;
  lastHover = null;
};

const resize = () => {
  const canvas = canvasRef.value;
  if (!canvas) {
    return;
  }
  const rect = canvas.getBoundingClientRect();
  width = Math.max(1, rect.width);
  height = Math.max(1, rect.height);
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(width * dpr);
  canvas.height = Math.floor(height * dpr);
  ctx = canvas.getContext('2d');
  if (!ctx) {
    return;
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  hoverCells.clear();
  lastHover = null;
  if (reducedMotion) {
    render();
  }
};

const drawGrid = () => {
  if (!ctx) {
    return;
  }
  ctx.beginPath();
  ctx.strokeStyle = isDark
    ? 'rgba(255, 255, 255, 0.075)'
    : 'rgba(31, 35, 40, 0.065)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= width; x += CELL) {
    const px = Math.round(x) + 0.5;
    ctx.moveTo(px, 0);
    ctx.lineTo(px, height);
  }
  for (let y = 0; y <= height; y += CELL) {
    const py = Math.round(y) + 0.5;
    ctx.moveTo(0, py);
    ctx.lineTo(width, py);
  }
  ctx.stroke();
};

const drawCornerDots = () => {
  if (!ctx) {
    return;
  }
  const palette = isDark ? cornerPalette.dark : cornerPalette.light;
  const origins = [
    {x: 20, y: 20, side: 'left' as const},
    {x: width - 40, y: 20, side: 'right' as const}
  ];

  origins.forEach((origin, originIndex) => {
    const colors = palette[origin.side];
    cornerLayout.forEach((dot, dotIndex) => {
      if (origin.x + dot.x * CELL > width) {
        return;
      }
      const pulse = dot.animate
        ? 0.55 + Math.sin(elapsed * 1.9 + originIndex * 2.4 + dotIndex) * 0.28
        : 0.72;
      ctx!.fillStyle = hexToRgba(colors[dot.color], Math.max(0.25, pulse));
      ctx!.fillRect(
        origin.x + dot.x * CELL + 1,
        origin.y + dot.y * CELL + 1,
        8,
        8
      );
    });
  });
};

const spawnTrail = () => {
  if (trails.length >= MAX_TRAILS || height < 120) {
    return;
  }
  const vertical = Math.random() < 0.28;
  const length = 5 + Math.floor(Math.random() * 8);
  const color = pickColor();

  if (vertical) {
    const maxColumn = Math.max(4, Math.floor((width - 60) / CELL));
    const column = 4 + Math.floor(Math.random() * Math.max(1, maxColumn - 4));
    trails.push({
      axis: 'v',
      line: column,
      start: -length,
      progress: 0,
      length,
      speed: 4 + Math.random() * 4,
      direction: 1,
      color
    });
    return;
  }

  const maxRow = Math.max(2, Math.floor(Math.min(150, height * 0.32) / CELL));
  const row = 2 + Math.floor(Math.random() * Math.max(1, maxRow - 2));
  const direction: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
  trails.push({
    axis: 'h',
    line: row,
    start: direction === 1 ? -length : Math.ceil(width / CELL) + length,
    progress: 0,
    length,
    speed: 4.5 + Math.random() * 4.5,
    direction,
    color
  });
};

const updateTrails = (delta: number) => {
  for (let index = trails.length - 1; index >= 0; index--) {
    const trail = trails[index];
    trail.progress += trail.speed * delta * 0.016;
    const head = trail.start + trail.progress * trail.direction;
    const maxHead = Math.ceil(width / CELL) + trail.length + 2;
    const maxVertical = Math.ceil(height / CELL) + trail.length + 2;
    if (
      (trail.axis === 'h' && head > maxHead && trail.direction === 1) ||
      (trail.axis === 'h' && head < -trail.length * 2 && trail.direction === -1) ||
      (trail.axis === 'v' && head > maxVertical)
    ) {
      trails.splice(index, 1);
    }
  }
};

const drawTrails = () => {
  if (!ctx) {
    return;
  }
  for (const trail of trails) {
    const head = Math.round(trail.start + trail.progress * trail.direction);
    for (let offset = 0; offset < trail.length; offset++) {
      const cell = head - offset * trail.direction;
      const alpha = (1 - offset / trail.length) * 0.85;
      if (alpha <= 0.02) {
        continue;
      }
      if (trail.axis === 'h') {
        const x = cell * CELL + CELL / 2;
        const y = trail.line * CELL + CELL / 2;
        if (x < -CELL || x > width + CELL) {
          continue;
        }
        const size = offset === 0 ? 4.5 : 3;
        ctx.fillStyle = hexToRgba(trail.color, alpha);
        ctx.fillRect(x - size / 2, y - size / 2, size, size);
      } else {
        const x = trail.line * CELL + CELL / 2;
        const y = cell * CELL + CELL / 2;
        if (y < -CELL || y > height + CELL) {
          continue;
        }
        const size = offset === 0 ? 4.5 : 3;
        ctx.fillStyle = hexToRgba(trail.color, alpha);
        ctx.fillRect(x - size / 2, y - size / 2, size, size);
      }
    }
  }
};

const applyFade = () => {
  if (!ctx) {
    return;
  }
  // 与 GitHub 组件的渐变一致：顶部完全可见，到一半时完全透明
  ctx.globalCompositeOperation = 'destination-in';
  const fade = ctx.createLinearGradient(0, 0, 0, height);
  fade.addColorStop(0, 'rgba(0, 0, 0, 1)');
  fade.addColorStop(0.5, 'rgba(0, 0, 0, 0)');
  fade.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, width, height);
  ctx.globalCompositeOperation = 'source-over';
};

const render = () => {
  if (!ctx) {
    return;
  }
  ctx.clearRect(0, 0, width, height);
  drawGrid();
  drawCornerDots();
  drawTrails();
  drawHoverCells();
  applyFade();
};

const animate = (now: number) => {
  frameId = requestAnimationFrame(animate);
  if (document.hidden) {
    lastFrame = now;
    return;
  }
  const delta = lastFrame ? Math.min(2.5, (now - lastFrame) / 16.667) : 1;
  lastFrame = now;
  elapsed += delta * 0.016;

  spawnTimer += delta * 0.016;
  if (spawnTimer > 1.8 + Math.random() * 1.6) {
    spawnTimer = 0;
    spawnTrail();
  }
  updateTrails(delta);
  updateHoverCells(delta);
  render();
};

const onVisibilityChange = () => {
  lastFrame = 0;
};

const applyTheme = () => {
  isDark = document.documentElement.classList.contains('van-theme-dark');
  const primary = readPrimaryHex();
  const soft = mixHex(primary, '#ffffff', 0.62);
  lightColors = [primary, '#111827', '#6b7280', '#9ca3af'];
  darkColors = [primary, '#f3f4f6', '#9ca3af', '#4b5563'];
  cornerPalette.light.left = ['#111827', primary, '#9ca3af', soft];
  cornerPalette.light.right = [primary, '#111827', '#6b7280', soft];
  cornerPalette.dark.left = ['#f3f4f6', primary, '#9ca3af', soft];
  cornerPalette.dark.right = [primary, '#f3f4f6', '#6b7280', soft];
  hoverCells.clear();
  if (reducedMotion) {
    render();
  }
};

onMounted(() => {
  const canvas = canvasRef.value;
  if (!canvas) {
    return;
  }
  reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  applyTheme();
  resize();

  themeObserver = new MutationObserver(() => applyTheme());
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['class', 'style']
  });

  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => resize());
    resizeObserver.observe(canvas);
  } else {
    window.addEventListener('resize', resize);
  }

  document.addEventListener('visibilitychange', onVisibilityChange);
  window.addEventListener('pointermove', onPointerMove, {passive: true});
  window.addEventListener('blur', onPointerLeave);
  document.addEventListener('mouseleave', onPointerLeave);

  if (reducedMotion) {
    render();
    return;
  }
  // 首帧先出现两组静态像素，再开始随机光点移动
  spawnTrail();
  spawnTrail();
  lastFrame = 0;
  frameId = requestAnimationFrame(animate);
});

onBeforeUnmount(() => {
  cancelAnimationFrame(frameId);
  document.removeEventListener('visibilitychange', onVisibilityChange);
  window.removeEventListener('pointermove', onPointerMove);
  window.removeEventListener('blur', onPointerLeave);
  document.removeEventListener('mouseleave', onPointerLeave);
  if (resizeObserver) {
    resizeObserver.disconnect();
    resizeObserver = null;
  } else {
    window.removeEventListener('resize', resize);
  }
  if (themeObserver) {
    themeObserver.disconnect();
    themeObserver = null;
  }
  ctx = null;
});
</script>

<style scoped lang="less">
.download-hero-grid {
  position: absolute;
  inset: 0;
  z-index: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}
</style>
