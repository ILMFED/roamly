/**
 * 漫游志 ROAMLY — 前端 API 客户端
 * version: 0.1.2
 */

export class ApiError extends Error {
  constructor(message, { code = 'REQUEST_FAILED', status = 0, fields = [] } = {}) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
    this.fields = fields;
  }
}

export function isAbortError(error) {
  return error?.name === 'AbortError' || error?.code === 'ABORTED';
}

async function parseErrorResponse(response) {
  let data = null;
  try {
    data = await response.json();
  } catch {
    // ignore
  }
  return new ApiError(data?.error || `请求失败（${response.status}）`, {
    code: data?.code || 'HTTP_ERROR',
    status: response.status,
    fields: Array.isArray(data?.fields) ? data.fields : [],
  });
}

export async function fetchServiceStatus(signal) {
  const response = await fetch('/api/status', {
    headers: { Accept: 'application/json' },
    signal,
  });
  if (!response.ok) throw await parseErrorResponse(response);
  return response.json();
}

export async function streamPlan(payload, { onProgress, onComplete, signal } = {}) {
  let response;
  try {
    response = await fetch('/api/plan', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/x-ndjson, application/json',
      },
      body: JSON.stringify(payload),
      signal,
    });
  } catch (error) {
    if (isAbortError(error)) throw error;
    throw new ApiError('连不上规划服务，请确认后端已经启动。', { code: 'NETWORK_ERROR' });
  }

  if (!response.ok) throw await parseErrorResponse(response);

  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    // 正常情况下规划接口返回 NDJSON；JSON 代表服务端直接返回了错误。
    const data = await response.json().catch(() => null);
    throw new ApiError(data?.error || '规划服务没有返回可用的数据。', {
      code: data?.code || 'BAD_RESPONSE',
      status: response.status,
    });
  }

  if (!response.body) {
    throw new ApiError('当前浏览器不支持流式读取，请更换新版浏览器。', {
      code: 'NO_STREAM',
    });
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let completedPlan = null;
  let streamError = null;

  const handleLine = (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    let event;
    try {
      event = JSON.parse(trimmed);
    } catch {
      return;
    }

    if (event.type === 'progress') {
      onProgress?.(event);
    } else if (event.type === 'complete' && event.plan) {
      completedPlan = event.plan;
      onComplete?.(event.plan, event.elapsedMs);
    } else if (event.type === 'error') {
      streamError = new ApiError(event.message || '规划没有完成，请稍后再试。', {
        code: event.code || 'PLAN_FAILED',
      });
    }
  };

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let newlineIndex = buffer.indexOf('\n');
      while (newlineIndex !== -1) {
        const line = buffer.slice(0, newlineIndex);
        buffer = buffer.slice(newlineIndex + 1);
        handleLine(line);
        newlineIndex = buffer.indexOf('\n');
      }
    }
    buffer += decoder.decode();
    if (buffer.trim()) handleLine(buffer);
  } catch (error) {
    if (isAbortError(error)) throw error;
    throw new ApiError('规划数据在传输中断开了，请重试。', { code: 'STREAM_INTERRUPTED' });
  } finally {
    reader.releaseLock();
  }

  if (streamError) throw streamError;
  if (!completedPlan) {
    throw new ApiError('规划服务没有给出完整结果，请再试一次。', { code: 'INCOMPLETE_PLAN' });
  }
  return completedPlan;
}
