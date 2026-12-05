/**
 * 漫游志 ROAMLY — 服务入口
 * version: 0.1.2
 */

import path from 'node:path';
import express from 'express';
import { config, getCapabilities } from './env.js';
import { validatePlanInput } from './validation.js';
import { generatePlan } from './services/planner.js';
import { fetchResponse, HttpError } from './utils.js';

const app = express();
const PORT = config.port;

app.disable('x-powered-by');
if (config.trustProxy) app.set('trust proxy', 1);

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'geolocation=(), camera=(), microphone=()');
  res.setHeader(
    'Content-Security-Policy',
    [
      "default-src 'self'",
      "img-src 'self' data: blob: https:",
      "style-src 'self' 'unsafe-inline'",
      "script-src 'self'",
      "connect-src 'self'",
      "font-src 'self' data:",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'none'",
    ].join('; '),
  );
  next();
});

app.use(express.json({ limit: '32kb' }));

/* ---------------------------- 简易速率限制 ---------------------------- */

function createRateLimiter({ windowMs, max }) {
  const buckets = new Map();

  const cleanup = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of buckets) {
      if (now - entry.start > windowMs * 2) buckets.delete(key);
    }
  }, Math.max(windowMs, 60_000));
  cleanup.unref?.();

  return (req, res, next) => {
    const now = Date.now();
    const key = req.ip || req.socket.remoteAddress || 'unknown';
    let entry = buckets.get(key);
    if (!entry || now - entry.start > windowMs) {
      entry = { start: now, count: 0 };
      buckets.set(key, entry);
    }
    entry.count += 1;

    if (entry.count > max) {
      res.setHeader('Retry-After', String(Math.ceil((windowMs - (now - entry.start)) / 1000)));
      return res.status(429).json({
        error: '请求有点频繁，请稍微休息一下再试。',
        code: 'RATE_LIMITED',
      });
    }
    return next();
  };
}

const planLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 30 });
const mapLimiter = createRateLimiter({ windowMs: 60 * 1000, max: 90 });

/* -------------------------------- API -------------------------------- */

app.get('/api/health', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json({
    ok: true,
    service: 'roamly',
    version: config.version,
    time: new Date().toISOString(),
  });
});

app.get('/api/status', (req, res) => {
  const capabilities = getCapabilities();
  res.setHeader('Cache-Control', 'no-store');
  res.json({
    ok: true,
    version: config.version,
    capabilities,
    services: {
      llm: {
        configured: capabilities.llm,
        label: 'AI 行程引擎',
      },
      map: {
        configured: capabilities.map,
        label: '高德地图',
      },
      photo: {
        configured: capabilities.photo,
        label: 'Unsplash 图库',
      },
    },
    demo: capabilities.demo,
  });
});

app.post('/api/plan', planLimiter, async (req, res) => {
  const { errors, value } = validatePlanInput(req.body || {});
  if (errors.length) {
    return res.status(400).json({
      error: '请检查旅行信息后重试。',
      code: 'INVALID_INPUT',
      fields: errors,
    });
  }

  res.status(200);
  res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('X-Accel-Buffering', 'no');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  let open = true;
  const controller = new AbortController();

  res.on('close', () => {
    if (!res.writableEnded) {
      open = false;
      controller.abort();
    }
  });

  const send = (event) => {
    if (!open || res.writableEnded) return;
    try {
      res.write(`${JSON.stringify(event)}\n`);
    } catch {
      open = false;
      controller.abort();
    }
  };

  const startedAt = Date.now();
  try {
    const plan = await generatePlan(value, {
      signal: controller.signal,
      onProgress: (progress, stage, detail) => {
        send({ type: 'progress', progress, stage, detail });
      },
    });

    send({
      type: 'complete',
      plan,
      elapsedMs: Date.now() - startedAt,
    });
  } catch (error) {
    if (controller.signal.aborted || error?.code === 'ABORTED') {
      // 用户已经关闭页面或取消，无需再写响应。
    } else {
      console.error('[roamly] plan failed:', error?.message || error);
      send({
        type: 'error',
        code: error?.code || 'PLAN_FAILED',
        message:
          error?.status && error.status < 500
            ? error.message
            : '规划过程中遇到一点问题，请稍后重试。',
      });
    }
  } finally {
    open = false;
    if (!res.writableEnded) res.end();
  }
});

app.get('/api/map-image', mapLimiter, async (req, res) => {
  if (!config.amapKey) {
    return res.status(503).json({ error: '尚未配置高德地图 Key', code: 'MAP_NOT_CONFIGURED' });
  }

  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  const zoom = Number(req.query.zoom);
  const size = String(req.query.size || '600*375');

  if (!Number.isFinite(lat) || lat < -85 || lat > 85) {
    return res.status(400).json({ error: '无效的纬度', code: 'INVALID_LAT' });
  }
  if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
    return res.status(400).json({ error: '无效的经度', code: 'INVALID_LNG' });
  }
  if (!Number.isInteger(zoom) || zoom < 3 || zoom > 18) {
    return res.status(400).json({ error: '无效的缩放级别', code: 'INVALID_ZOOM' });
  }
  const sizeMatch = size.match(/^(\d{2,4})\*(\d{2,4})$/);
  if (
    !sizeMatch ||
    Number(sizeMatch[1]) < 120 ||
    Number(sizeMatch[2]) < 100 ||
    Number(sizeMatch[1]) > 1024 ||
    Number(sizeMatch[2]) > 1024
  ) {
    return res.status(400).json({ error: '无效的地图尺寸', code: 'INVALID_SIZE' });
  }

  const upstream = new URL('https://restapi.amap.com/v3/staticmap');
  upstream.searchParams.set('location', `${lng},${lat}`);
  upstream.searchParams.set('zoom', String(zoom));
  upstream.searchParams.set('size', size);
  upstream.searchParams.set('scale', '2');
  upstream.searchParams.set('key', config.amapKey);

  try {
    const response = await fetchResponse(
      upstream,
      { headers: { 'User-Agent': 'RoamlyTravelPlanner/0.1.2' } },
      { timeoutMs: config.requestTimeoutMs },
    );

    if (!response.ok) {
      throw new HttpError(502, '高德静态地图暂时不可用', 'MAP_UPSTREAM_ERROR');
    }

    const contentType = response.headers.get('content-type') || 'image/png';
    if (contentType.includes('application/json')) {
      throw new HttpError(502, '高德静态地图返回了错误', 'MAP_UPSTREAM_ERROR');
    }

    const image = Buffer.from(await response.arrayBuffer());
    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'public, max-age=86400, immutable');
    res.setHeader('Content-Length', image.length);
    return res.end(image);
  } catch (error) {
    if (error instanceof HttpError) {
      return res.status(error.status === 504 ? 504 : 502).json({
        error: error.message,
        code: error.code,
      });
    }
    return res.status(502).json({ error: '地图加载失败', code: 'MAP_PROXY_ERROR' });
  }
});

/* ------------------------------ 静态前端 ------------------------------ */

app.use(
  express.static(config.publicDir, {
    index: 'index.html',
    etag: true,
    maxAge: 0,
    setHeaders(res, filePath) {
      if (/\.(html|js|css)$/i.test(filePath)) {
        res.setHeader('Cache-Control', 'no-cache');
      }
    },
  }),
);

app.get(/^\/api\/.*/, (req, res) => {
  res.status(404).json({ error: '接口不存在', code: 'NOT_FOUND' });
});

app.get('*', (req, res) => {
  res.sendFile(path.join(config.publicDir, 'index.html'));
});

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: '请求格式不正确', code: 'BAD_JSON' });
  }
  if (error?.type === 'entity.too.large') {
    return res.status(413).json({ error: '请求内容过大', code: 'PAYLOAD_TOO_LARGE' });
  }
  console.error('[roamly] unhandled error:', error?.message || error);
  return res.status(500).json({ error: '服务器开小差了，请稍后再试。', code: 'INTERNAL_ERROR' });
});

const server = app.listen(PORT, config.host, () => {
  const caps = getCapabilities();
  const mode = caps.llm
    ? 'AI 实时规划'
    : caps.map
      ? '高德基础规划（未配置 LLM）'
      : '演示模式（未配置 Key）';
  console.log('');
  console.log('  漫游志 ROAMLY  ·  v' + config.version);
  console.log(`  ${mode}`);
  console.log(`  http://localhost:${PORT}`);
  console.log('');
});

server.requestTimeout = 120_000;
server.headersTimeout = 125_000;

function shutdown(signal) {
  console.log(`\n[roamly] received ${signal}, shutting down...`);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 5000).unref();
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
