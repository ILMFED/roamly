/**
 * 漫游志 ROAMLY — 无 Key 的地理编码兜底
 * version: 0.1.2
 */

import { config } from '../env.js';
import { fetchJson, cleanOneLine } from '../utils.js';

export async function geocodeWithOpenMeteo(city, signal) {
  const query = String(city || '').trim();
  if (!query) return null;

  const url = new URL('https://geocoding-api.open-meteo.com/v1/search');
  url.searchParams.set('name', query);
  url.searchParams.set('count', '5');
  url.searchParams.set('language', 'zh');
  url.searchParams.set('format', 'json');

  const data = await fetchJson(
    url,
    { headers: { 'User-Agent': 'RoamlyTravelPlanner/0.1.2' } },
    { timeoutMs: Math.min(8000, config.requestTimeoutMs), signal },
  );

  const results = Array.isArray(data.results) ? data.results : [];
  if (!results.length) return null;

  const normalizedQuery = query.replace(/(市|县|区)$/u, '').toLowerCase();
  const match =
    results.find((item) => String(item.name || '').toLowerCase() === normalizedQuery) ||
    results.find((item) => String(item.name || '').toLowerCase().includes(normalizedQuery)) ||
    results[0];

  if (!Number.isFinite(match.latitude) || !Number.isFinite(match.longitude)) return null;

  return {
    name: cleanOneLine(match.name, 60),
    city: cleanOneLine(match.name, 60),
    province: cleanOneLine(match.admin1, 60),
    country: cleanOneLine(match.country, 60),
    location: { lat: match.latitude, lng: match.longitude },
    source: 'open-meteo',
    coordinateSystem: 'WGS-84',
  };
}
