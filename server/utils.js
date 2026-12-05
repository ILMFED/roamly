/**
 * 漫游志 ROAMLY — 通用工具
 * version: 0.1.2
 */

export class HttpError extends Error {
  constructor(status, message, code = 'UPSTREAM_ERROR') {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.code = code;
  }
}

/**
 * fetch + 超时 + 外部取消信号。
 */
export async function fetchResponse(url, options = {}, { timeoutMs = 15000, signal } = {}) {
  const controller = new AbortController();
  let timedOut = false;

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const forwardAbort = () => controller.abort(signal?.reason);
  if (signal) {
    if (signal.aborted) forwardAbort();
    else signal.addEventListener('abort', forwardAbort, { once: true });
  }

  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } catch (error) {
    if (timedOut) {
      throw new HttpError(504, '外部服务响应超时，请稍后重试', 'TIMEOUT');
    }
    if (signal?.aborted) {
      throw new HttpError(499, '本次规划已取消', 'ABORTED');
    }
    throw new HttpError(502, '无法连接外部服务，请检查网络后重试', 'NETWORK_ERROR');
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', forwardAbort);
  }
}

export async function fetchJson(url, options = {}, opts = {}) {
  const response = await fetchResponse(
    url,
    {
      ...options,
      headers: {
        Accept: 'application/json',
        ...(options.headers || {}),
      },
    },
    opts,
  );

  const raw = await response.text();
  let data = null;
  try {
    data = raw ? JSON.parse(raw) : null;
  } catch {
    // 上游偶尔返回 HTML 错误页，下面统一处理。
  }

  if (!response.ok) {
    const detail = data?.error?.message || data?.message || raw.slice(0, 160);
    throw new HttpError(
      response.status >= 500 ? 502 : 400,
      `外部服务请求失败（${response.status}）${detail ? `：${detail}` : ''}`,
      'UPSTREAM_HTTP_ERROR',
    );
  }

  if (data === null) {
    throw new HttpError(502, '外部服务返回了无法识别的数据', 'BAD_UPSTREAM_DATA');
  }

  return data;
}

export function createId(prefix = 'trip') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function clampText(value, max = 300) {
  return String(value ?? '')
    .replace(/\u0000/g, '')
    .replace(/\r\n/g, '\n')
    .trim()
    .slice(0, max);
}

export function cleanOneLine(value, max = 120) {
  return clampText(value, max).replace(/\s+/g, ' ').trim();
}

export function safeHttpUrl(value) {
  try {
    const url = new URL(String(value || ''));
    if (url.protocol === 'http:' || url.protocol === 'https:') return url.toString();
  } catch {
    // ignore invalid URL
  }
  return '';
}

export function uniqueBy(items, getKey) {
  const seen = new Set();
  return items.filter((item) => {
    const key = getKey(item);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/* ------------------------------ 日期工具 ------------------------------ */

export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidDateString(value) {
  if (!DATE_RE.test(String(value || ''))) return false;
  const [y, m, d] = value.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return (
    date.getUTCFullYear() === y &&
    date.getUTCMonth() === m - 1 &&
    date.getUTCDate() === d
  );
}

export function dateToUtc(value) {
  const [y, m, d] = value.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function formatUtcDate(date) {
  return [
    date.getUTCFullYear(),
    String(date.getUTCMonth() + 1).padStart(2, '0'),
    String(date.getUTCDate()).padStart(2, '0'),
  ].join('-');
}

export function addDays(dateString, amount) {
  const date = dateToUtc(dateString);
  date.setUTCDate(date.getUTCDate() + amount);
  return formatUtcDate(date);
}

export function diffDays(start, end) {
  return Math.round((dateToUtc(end) - dateToUtc(start)) / 86_400_000);
}

export function listDates(start, end) {
  const dates = [];
  const total = diffDays(start, end);
  for (let i = 0; i <= total; i += 1) dates.push(addDays(start, i));
  return dates;
}

export function weekdayCN(dateString) {
  return new Intl.DateTimeFormat('zh-CN', {
    weekday: 'short',
    timeZone: 'UTC',
  }).format(dateToUtc(dateString));
}

export function monthDayCN(dateString) {
  const date = dateToUtc(dateString);
  return `${date.getUTCMonth() + 1}月${date.getUTCDate()}日`;
}

export function shortMonthDay(dateString) {
  const date = dateToUtc(dateString);
  return `${String(date.getUTCMonth() + 1).padStart(2, '0')}.${String(date.getUTCDate()).padStart(2, '0')}`;
}

export function todayDateString() {
  const now = new Date();
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
  ].join('-');
}
