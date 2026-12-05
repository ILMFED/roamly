/**
 * 漫游志 ROAMLY — 可拖动窗口布局
 * version: 0.1.2
 */

import { debounce, isStackedLayout } from './utils.js?v=0.1.2';

const MIN_WINDOW_VISIBLE = 56;

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

export class WindowManager {
  constructor(desk, { storageKey = 'roamly:layout:v1', onSave } = {}) {
    this.desk = desk;
    this.storageKey = storageKey;
    this.onSave = onSave;
    this.entries = [];
    this.zCounter = 10;
    this.userMoved = false;
    this.isStacked = isStackedLayout();
    this.resizeHandler = debounce(() => this.handleResize(), 160);
    this.boundFocus = (event) => this.focus(event.detail);
    this.started = false;
  }

  init() {
    this.entries = [...this.desk.querySelectorAll('[data-window]')].map((element, index) => ({
      element,
      id: element.dataset.window,
      baseZ: index + 2,
    }));

    this.entries.forEach((entry) => {
      const header = entry.element.querySelector('[data-drag-handle]');
      const collapseButton = entry.element.querySelector('[data-collapse]');

      if (header) {
        header.addEventListener('pointerdown', (event) => this.handlePointerDown(event, entry));
      }

      collapseButton?.addEventListener('click', (event) => {
        event.preventDefault();
        event.stopPropagation();
        const collapsed = entry.element.classList.toggle('is-collapsed');
        collapseButton.setAttribute('aria-expanded', String(!collapsed));
        collapseButton.setAttribute('title', collapsed ? '展开窗口' : '收起窗口');
      });

      entry.element.addEventListener(
        'pointerdown',
        () => this.bringToFront(entry),
        { capture: true },
      );
    });

    const saved = this.readLayout();
    this.userMoved = Boolean(saved);
    this.applyLayout({ saved });
    this.started = true;

    window.addEventListener('resize', this.resizeHandler, { passive: true });
    window.matchMedia('(max-width: 1160px)').addEventListener('change', this.resizeHandler);
    window.addEventListener('roam:focus-window', this.boundFocus);
    return this;
  }

  destroy() {
    window.removeEventListener('resize', this.resizeHandler);
    window.matchMedia('(max-width: 1160px)').removeEventListener('change', this.resizeHandler);
    window.removeEventListener('roam:focus-window', this.boundFocus);
  }

  defaultLayout() {
    const width = this.desk.clientWidth;
    const height = this.desk.clientHeight;
    const pad = 16;
    const gap = 14;
    const leftWidth = clamp(Math.round(width * 0.25), 288, 350);
    const rightWidth = clamp(Math.round(width * 0.32), 360, 450);
    const centerX = pad + leftWidth + gap;
    const centerWidth = Math.max(360, width - pad - rightWidth - gap - centerX);
    const budgetHeight = clamp(Math.round(height * 0.57), 340, 390);
    const mapHeight = clamp(Math.round(height * 0.47), 280, 330);

    return {
      budget: {
        x: pad,
        y: pad,
        w: leftWidth,
        h: budgetHeight,
      },
      tips: {
        x: pad,
        y: pad + budgetHeight + gap,
        w: leftWidth,
        h: Math.max(226, height - (pad + budgetHeight + gap) - pad),
      },
      itinerary: {
        x: centerX,
        y: pad,
        w: centerWidth,
        h: Math.max(420, height - pad * 2),
      },
      map: {
        x: width - pad - rightWidth,
        y: pad,
        w: rightWidth,
        h: mapHeight,
      },
      weather: {
        x: width - pad - rightWidth,
        y: pad + mapHeight + gap,
        w: rightWidth,
        h: Math.max(226, height - (pad + mapHeight + gap) - pad),
      },
    };
  }

  readLayout() {
    try {
      const raw = localStorage.getItem(this.storageKey);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || !parsed.windows) return null;
      return parsed.windows;
    } catch {
      return null;
    }
  }

  writeLayout() {
    if (this.isStacked) return;
    const windows = {};
    for (const entry of this.entries) {
      const x = Number.parseFloat(entry.element.style.left);
      const y = Number.parseFloat(entry.element.style.top);
      if (Number.isFinite(x) && Number.isFinite(y)) windows[entry.id] = { x, y };
    }
    try {
      localStorage.setItem(
        this.storageKey,
        JSON.stringify({ version: '0.1.2', windows, savedAt: Date.now() }),
      );
      this.onSave?.();
    } catch {
      // 隐私模式下 localStorage 可能不可写，不影响拖动。
    }
  }

  applyLayout({ saved = null } = {}) {
    this.isStacked = isStackedLayout();
    this.desk.classList.toggle('is-stacked', this.isStacked);
    this.desk.classList.add('windows-ready');

    if (this.isStacked) return;

    const defaults = this.defaultLayout();
    const width = this.desk.clientWidth;
    const height = this.desk.clientHeight;

    this.entries.forEach((entry, index) => {
      const rect = defaults[entry.id];
      if (!rect) return;
      const element = entry.element;

      const currentX = Number.parseFloat(element.style.left);
      const currentY = Number.parseFloat(element.style.top);
      const stored = saved?.[entry.id];

      let x = rect.x;
      let y = rect.y;

      if (saved && Number.isFinite(stored?.x) && Number.isFinite(stored?.y)) {
        x = stored.x;
        y = stored.y;
      } else if (this.userMoved && Number.isFinite(currentX) && Number.isFinite(currentY)) {
        x = currentX;
        y = currentY;
      }

      const w = Math.min(rect.w, width - 16);
      const h = Math.min(rect.h, Math.max(120, height - 16));
      x = clamp(x, 4, Math.max(4, width - w - 4));
      y = clamp(y, 4, Math.max(4, height - MIN_WINDOW_VISIBLE));

      element.style.width = `${w}px`;
      element.style.height = `${h}px`;
      element.style.left = `${x}px`;
      element.style.top = `${y}px`;
      if (!element.style.zIndex) element.style.zIndex = String(entry.baseZ);
      if (index === 0) this.zCounter = Math.max(this.zCounter, entry.baseZ);
    });
  }

  handleResize() {
    const wasStacked = this.isStacked;
    const nextStacked = isStackedLayout();
    this.isStacked = nextStacked;

    if (nextStacked) {
      this.desk.classList.add('is-stacked');
      return;
    }

    this.desk.classList.remove('is-stacked');
    this.applyLayout({ saved: this.userMoved ? null : this.readLayout() });
    if (wasStacked) {
      window.setTimeout(() => this.applyLayout({ saved: null }), 60);
    }
  }

  bringToFront(entry) {
    this.zCounter += 1;
    entry.element.style.zIndex = String(this.zCounter);
  }

  focus(id) {
    const entry = this.entries.find((item) => item.id === id);
    if (!entry) return;
    this.bringToFront(entry);

    if (this.isStacked) {
      entry.element.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } else {
      this.desk.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }

    entry.element.animate?.(
      [
        { boxShadow: '0 0 0 3px rgba(208, 111, 80, 0.28), 0 20px 54px rgba(40,45,32,.13)' },
        { boxShadow: '0 0 0 3px rgba(208, 111, 80, 0), 0 20px 54px rgba(40,45,32,.13)' },
      ],
      { duration: 1100, easing: 'ease-out' },
    );
  }

  handlePointerDown(event, entry) {
    if (isStackedLayout()) {
      this.isStacked = true;
      this.desk.classList.add('is-stacked');
      return;
    }
    if (event.button !== 0) return;
    if (event.target.closest('button, a, input, summary, label')) return;

    event.preventDefault();
    this.bringToFront(entry);
    this.userMoved = true;

    const element = entry.element;
    const header = event.currentTarget;
    const startX = event.clientX;
    const startY = event.clientY;
    const startLeft = element.offsetLeft;
    const startTop = element.offsetTop;
    const deskWidth = this.desk.clientWidth;
    const deskHeight = this.desk.clientHeight;
    const width = element.offsetWidth;
    const height = element.offsetHeight;

    element.classList.add('is-dragging');
    header.setPointerCapture?.(event.pointerId);

    const onMove = (moveEvent) => {
      const maxX = Math.max(4, deskWidth - width - 4);
      const maxY = Math.max(4, deskHeight - Math.min(height, MIN_WINDOW_VISIBLE) - 4);
      const x = clamp(startLeft + moveEvent.clientX - startX, 4, maxX);
      const y = clamp(startTop + moveEvent.clientY - startY, 4, maxY);
      element.style.left = `${x}px`;
      element.style.top = `${y}px`;
    };

    const finish = () => {
      element.classList.remove('is-dragging');
      header.removeEventListener('pointermove', onMove);
      header.removeEventListener('pointerup', finish);
      header.removeEventListener('pointercancel', finish);
      try {
        header.releasePointerCapture?.(event.pointerId);
      } catch {
        // pointer capture 可能已经失效。
      }
      this.writeLayout();
    };

    header.addEventListener('pointermove', onMove);
    header.addEventListener('pointerup', finish);
    header.addEventListener('pointercancel', finish);
  }

  reset() {
    this.userMoved = false;
    try {
      localStorage.removeItem(this.storageKey);
    } catch {
      // ignore
    }
    this.applyLayout({ saved: null });
    this.onSave?.();
  }

  save() {
    this.writeLayout();
  }
}
