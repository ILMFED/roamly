/**
 * 漫游志 ROAMLY — Unsplash 目的地照片
 * version: 0.1.2
 */

import { config } from '../env.js';
import { fetchJson, HttpError, safeHttpUrl, cleanOneLine } from '../utils.js';

const photoCache = new Map();
const CACHE_TTL = 45 * 60 * 1000;

const CITY_QUERIES = {
  杭州: 'Hangzhou China',
  成都: 'Chengdu China',
  西安: "Xi'an China",
  大理: 'Dali Yunnan China',
  厦门: 'Xiamen China',
  北京: 'Beijing China',
  上海: 'Shanghai China',
  苏州: 'Suzhou China',
};

function cached(query) {
  const hit = photoCache.get(query);
  if (!hit) return null;
  if (Date.now() - hit.time > CACHE_TTL) {
    photoCache.delete(query);
    return null;
  }
  return hit.value;
}

async function search(query, signal) {
  const url = new URL('https://api.unsplash.com/search/photos');
  url.searchParams.set('query', query);
  url.searchParams.set('per_page', '8');
  url.searchParams.set('orientation', 'landscape');
  url.searchParams.set('content_filter', 'high');

  const data = await fetchJson(
    url,
    {
      headers: {
        Authorization: `Client-ID ${config.unsplashKey}`,
        'Accept-Version': 'v1',
        'User-Agent': 'RoamlyTravelPlanner/0.1.2',
      },
    },
    { timeoutMs: Math.min(9000, config.requestTimeoutMs), signal },
  );

  const results = Array.isArray(data.results) ? data.results : [];
  const photo = results.find((item) => item?.urls?.regular && item?.width >= item?.height) || results[0];
  if (!photo?.urls?.regular) return null;

  const authorLink = safeHttpUrl(photo.user?.links?.html);
  const photoLink = safeHttpUrl(photo.links?.html);
  const imageUrl = safeHttpUrl(photo.urls.regular);

  if (!imageUrl) return null;

  return {
    url: imageUrl,
    smallUrl: safeHttpUrl(photo.urls.small) || imageUrl,
    alt: cleanOneLine(photo.alt_description || photo.description || `${query} travel view`, 120),
    color: /^#[0-9a-f]{6}$/i.test(photo.color || '') ? photo.color : '#d8c6ac',
    author: cleanOneLine(photo.user?.name || 'Unsplash 摄影师', 60),
    authorUrl: authorLink
      ? `${authorLink}${authorLink.includes('?') ? '&' : '?'}utm_source=roamly&utm_medium=referral`
      : 'https://unsplash.com/?utm_source=roamly&utm_medium=referral',
    photoUrl: photoLink
      ? `${photoLink}${photoLink.includes('?') ? '&' : '?'}utm_source=roamly&utm_medium=referral`
      : 'https://unsplash.com/?utm_source=roamly&utm_medium=referral',
    source: 'unsplash',
  };
}

export async function findDestinationPhoto(city, signal) {
  if (!config.unsplashKey) return null;

  const query = CITY_QUERIES[city] || `${city} China travel`;
  const hit = cached(query);
  if (hit) return hit;

  try {
    let result = await search(`${query} travel`, signal);
    if (!result) result = await search(query, signal);
    if (result) photoCache.set(query, { time: Date.now(), value: result });
    return result;
  } catch (error) {
    if (error.code === 'ABORTED') throw error;
    if (error instanceof HttpError && error.code === 'ABORTED') throw error;
    return null;
  }
}
