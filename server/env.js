/**
 * 漫游志 ROAMLY — 环境配置
 * version: 0.1.2
 */

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const rootDir = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

dotenv.config({
  path: path.join(rootDir, '.env'),
  quiet: true,
});

function value(name, fallback = '') {
  return String(process.env[name] || fallback).trim();
}

function positiveInt(name, fallback, max = Number.MAX_SAFE_INTEGER) {
  const parsed = Number.parseInt(process.env[name], 10);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return Math.min(parsed, max);
}

const llmBaseUrl = (value('LLM_BASE_URL', 'https://api.openai.com/v1') || 'https://api.openai.com/v1')
  .replace(/\/+$/, '');

export const config = {
  version: '0.1.2',
  rootDir,
  publicDir: path.join(rootDir, 'public'),
  port: positiveInt('PORT', 3000, 65535),
  host: value('HOST', '0.0.0.0'),
  trustProxy: value('TRUST_PROXY', '1') !== '0',
  llm: {
    apiKey: value('LLM_API_KEY'),
    baseUrl: llmBaseUrl,
    model: value('LLM_MODEL', 'gpt-4.1-mini'),
    timeoutMs: positiveInt('LLM_TIMEOUT_MS', 75_000, 180_000),
  },
  amapKey: value('AMAP_WEB_SERVICE_KEY') || value('AMAP_KEY'),
  unsplashKey: value('UNSPLASH_ACCESS_KEY'),
  requestTimeoutMs: positiveInt('REQUEST_TIMEOUT_MS', 12_000, 60_000),
  forceDemo: value('FORCE_DEMO').toLowerCase() === 'true',
};

export function getCapabilities() {
  const hasLlm = Boolean(config.llm.apiKey) && !config.forceDemo;
  const hasMap = Boolean(config.amapKey) && !config.forceDemo;
  const hasPhoto = Boolean(config.unsplashKey) && !config.forceDemo;

  return {
    llm: hasLlm,
    map: hasMap,
    photo: hasPhoto,
    weather: true,
    demo: !hasLlm && !hasMap && !hasPhoto,
  };
}
