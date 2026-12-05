/**
 * 漫游志 ROAMLY — 高德地图 Web 服务
 * 仅使用「Web 服务」Key，不把 Key 暴露给浏览器。
 * version: 0.1.2
 */

import { config } from '../env.js';
import { fetchJson, HttpError, cleanOneLine, uniqueBy } from '../utils.js';

const AMAP_BASE = 'https://restapi.amap.com/v3';
const attractionCache = new Map();
const geocodeCache = new Map();
const CACHE_TTL = 10 * 60 * 1000;

function cacheGet(cache, key) {
  const hit = cache.get(key);
  if (!hit) return null;
  if (Date.now() - hit.time > CACHE_TTL) {
    cache.delete(key);
    return null;
  }
  return hit.value;
}

function cacheSet(cache, key, value) {
  cache.set(key, { time: Date.now(), value });
}

async function amapGet(path, params, signal) {
  if (!config.amapKey) throw new HttpError(503, '尚未配置高德地图 Key', 'AMAP_NOT_CONFIGURED');

  const url = new URL(`${AMAP_BASE}${path}`);
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      url.searchParams.set(key, String(value));
    }
  }
  url.searchParams.set('key', config.amapKey);

  const data = await fetchJson(
    url,
    {
      headers: {
        'User-Agent': 'RoamlyTravelPlanner/0.1.2',
      },
    },
    { timeoutMs: config.requestTimeoutMs, signal },
  );

  if (String(data.status) !== '1') {
    throw new HttpError(502, `高德服务返回错误：${data.info || '未知错误'}`, 'AMAP_ERROR');
  }
  return data;
}

function parseLocation(value) {
  const [lngRaw, latRaw] = String(value || '').split(',');
  const lng = Number(lngRaw);
  const lat = Number(latRaw);
  if (!Number.isFinite(lng) || !Number.isFinite(lat)) return null;
  return { lat, lng };
}

function pickString(value) {
  if (Array.isArray(value)) return value.filter(Boolean).join('');
  return typeof value === 'string' ? value : '';
}

export async function geocodeDestination(city, signal) {
  const normalized = String(city || '').trim();
  if (!normalized) return null;

  const cached = cacheGet(geocodeCache, normalized);
  if (cached) return cached;

  const data = await amapGet(
    '/geocode/geo',
    {
      address: normalized,
      output: 'json',
    },
    signal,
  );

  const geocode = Array.isArray(data.geocodes) ? data.geocodes[0] : null;
  if (!geocode) return null;

  const location = parseLocation(geocode.location);
  if (!location) return null;

  const result = {
    name: cleanOneLine(geocode.formatted_address || normalized, 100),
    city: cleanOneLine(pickString(geocode.city) || pickString(geocode.province) || normalized, 60),
    province: cleanOneLine(pickString(geocode.province), 60),
    adcode: pickString(geocode.adcode),
    location,
    source: 'amap',
    coordinateSystem: 'GCJ-02',
  };

  cacheSet(geocodeCache, normalized, result);
  return result;
}

function categoryFromType(type, typecode) {
  const raw = pickString(type);
  const last = raw.split(';').filter(Boolean).pop() || '';
  if (last) return cleanOneLine(last, 20);
  if (String(typecode).startsWith('140')) return '博物馆';
  if (String(typecode).startsWith('1101')) return '公园';
  return '景点';
}

function normalizeName(name) {
  return String(name || '').replace(/[\s·•—\-（）()]/g, '').toLowerCase();
}

function isUsablePoi(poi) {
  const name = cleanOneLine(poi?.name, 80);
  if (!name || !parseLocation(poi?.location)) return false;
  if (/(停车场|售票处|游客中心|服务中心|出入口|卫生间|厕所|医疗点|派出所|公交站|地铁站)/.test(name)) {
    return false;
  }
  return true;
}

function mapPoi(poi, index) {
  const addressParts = [poi.pname, poi.cityname, poi.adname, pickString(poi.address)]
    .map(pickString)
    .filter(Boolean);
  const rating = Number.parseFloat(poi.biz_ext?.rating);
  const photo = Array.isArray(poi.photos) ? poi.photos.find((item) => item?.url)?.url : '';

  return {
    id: `poi-${index + 1}`,
    sourceId: cleanOneLine(poi.id, 40),
    name: cleanOneLine(poi.name, 60),
    category: categoryFromType(poi.type, poi.typecode),
    address: cleanOneLine([...new Set(addressParts)].join(''), 110) || '地址暂无',
    location: parseLocation(poi.location),
    rating: Number.isFinite(rating) && rating > 0 ? Math.min(5, rating) : null,
    photo: /^https?:\/\//.test(String(photo)) ? String(photo) : '',
    source: 'amap',
  };
}

export async function findAttractions(city, signal) {
  const normalized = String(city || '').trim();
  if (!normalized) return [];

  const cached = cacheGet(attractionCache, normalized);
  if (cached) return cached;

  let pois = [];

  try {
    const data = await amapGet(
      '/place/text',
      {
        city: normalized,
        citylimit: 'true',
        types: '110000|140100|140200|140300',
        offset: '25',
        page: '1',
        extensions: 'all',
      },
      signal,
    );
    pois = Array.isArray(data.pois) ? data.pois : [];
  } catch (error) {
    if (error.code === 'ABORTED') throw error;
    pois = [];
  }

  if (pois.length < 5) {
    try {
      const data = await amapGet(
        '/place/text',
        {
          keywords: '景点',
          city: normalized,
          citylimit: 'true',
          offset: '25',
          page: '1',
          extensions: 'all',
        },
        signal,
      );
      pois = [...pois, ...(Array.isArray(data.pois) ? data.pois : [])];
    } catch (error) {
      if (error.code === 'ABORTED') throw error;
      // 保留第一轮已经拿到的结果。
    }
  }

  const mapped = uniqueBy(
    pois.filter(isUsablePoi).map(mapPoi),
    (item) => normalizeName(item.name),
  )
    .filter((item) => item.location)
    .slice(0, 24)
    .map((item, index) => ({ ...item, id: `poi-${index + 1}` }));

  if (mapped.length) cacheSet(attractionCache, normalized, mapped);
  return mapped;
}
