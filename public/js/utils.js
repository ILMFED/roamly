/**
 * 漫游志 ROAMLY — 前端小工具
 * version: 0.1.2
 */

export function $(selector, root = document) {
  return root.querySelector(selector);
}

export function $$(selector, root = document) {
  return [...root.querySelectorAll(selector)];
}

export function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function formatNumber(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return '0';
  return new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 0 }).format(number);
}

export function formatMoney(value) {
  return `¥${formatNumber(value)}`;
}

export function formatCompactMoney(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return '¥0';
  if (Math.abs(number) >= 10_000) {
    return `¥${new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 1 }).format(number / 10_000)}万`;
  }
  if (Math.abs(number) >= 1_000) {
    return `¥${new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 1 }).format(number / 1000)}k`;
  }
  return `¥${formatNumber(number)}`;
}

export function parseDateOnly(dateString) {
  const [year, month, day] = String(dateString).split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day, 12));
}

export function formatDateISO(date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
}

export function addDays(dateString, amount) {
  const date = parseDateOnly(dateString);
  date.setUTCDate(date.getUTCDate() + amount);
  return [
    date.getUTCFullYear(),
    String(date.getUTCMonth() + 1).padStart(2, '0'),
    String(date.getUTCDate()).padStart(2, '0'),
  ].join('-');
}

export function diffDays(start, end) {
  return Math.round((parseDateOnly(end) - parseDateOnly(start)) / 86_400_000);
}

export function todayISO() {
  return formatDateISO(new Date());
}

export function formatShortDate(dateString) {
  if (!dateString) return '—';
  const date = parseDateOnly(dateString);
  return `${String(date.getUTCMonth() + 1).padStart(2, '0')}.${String(date.getUTCDate()).padStart(2, '0')}`;
}

export function formatDateRange(start, end) {
  if (!start || !end) return '待定';
  return `${formatShortDate(start)} — ${formatShortDate(end)}`;
}

export function formatLongDateRange(start, end) {
  if (!start || !end) return '待定';
  const first = parseDateOnly(start);
  const last = parseDateOnly(end);
  return `${first.getUTCFullYear()}.${String(first.getUTCMonth() + 1).padStart(2, '0')}.${String(
    first.getUTCDate(),
  ).padStart(2, '0')} — ${last.getUTCFullYear()}.${String(last.getUTCMonth() + 1).padStart(
    2,
    '0',
  )}.${String(last.getUTCDate()).padStart(2, '0')}`;
}

export function formatMonthDay(dateString) {
  if (!dateString) return '';
  const date = parseDateOnly(dateString);
  return `${date.getUTCMonth() + 1}月${date.getUTCDate()}日`;
}

export function durationLabel(days, nights) {
  return `${days} 天 ${nights} 晚`;
}

export function debounce(fn, wait = 120) {
  let timer = 0;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), wait);
  };
}

export function safeHttpUrl(url) {
  try {
    const parsed = new URL(String(url));
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') return parsed.toString();
  } catch {
    // ignore
  }
  return '';
}

export const TYPE_META = {
  sight: { label: '景点', className: 'sight' },
  food: { label: '餐饮', className: 'food' },
  experience: { label: '体验', className: 'experience' },
  transport: { label: '交通', className: 'transport' },
  hotel: { label: '入住', className: 'hotel' },
  free: { label: '自由活动', className: 'free' },
};

export const WEATHER_ICONS = {
  sun: 'i-sun',
  partly: 'i-partly',
  cloud: 'i-cloud',
  rain: 'i-rain',
  snow: 'i-snow',
  storm: 'i-storm',
  fog: 'i-fog',
};

export function weatherIcon(iconKey) {
  return WEATHER_ICONS[iconKey] || 'i-cloud';
}

export function weatherSourceLabel(weather) {
  if (!weather) return '天气数据';
  const map = {
    forecast: '天气预报',
    historical: '历史同期',
    mixed: '混合参考',
    estimate: '气候估算',
  };
  return map[weather.source] || '天气数据';
}

export function sourceShortLabel(source) {
  return (
    {
      forecast: '预报',
      historical: '历史',
      mixed: '混合',
      estimate: '估算',
    }[source] || '参考'
  );
}

export function icon(id, className = 'icon') {
  return `<svg class="${className}" aria-hidden="true"><use href="#${id}"></use></svg>`;
}

export function toast(message, { type = 'info', duration = 3600 } = {}) {
  const root = document.getElementById('toastRoot');
  if (!root) return;
  const iconId = type === 'success' ? 'i-check' : type === 'error' ? 'i-info' : 'i-info';
  const element = document.createElement('div');
  element.className = 'toast';
  element.setAttribute('role', 'status');

  const iconNode = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  iconNode.setAttribute('class', 'icon');
  iconNode.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  use.setAttribute('href', `#${iconId}`);
  iconNode.append(use);

  const text = document.createElement('span');
  text.textContent = message;

  element.append(iconNode, text);
  root.append(element);

  while (root.children.length > 3) root.firstElementChild?.remove();

  window.setTimeout(() => {
    element.classList.add('is-leaving');
    window.setTimeout(() => element.remove(), 260);
  }, duration);
}

export function downloadTextFile(content, filename, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function slugifyFilename(value) {
  return String(value || 'trip')
    .replace(/[\\/:*?"<>|\n\r]+/g, '-')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);
}

export function isStackedLayout() {
  return window.matchMedia('(max-width: 1160px)').matches;
}

export function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
