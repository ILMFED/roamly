/**
 * 漫游志 ROAMLY — 规划编排与结果规范化
 * version: 0.1.2
 */

import { config, getCapabilities } from '../env.js';
import {
  CATEGORY_META,
  INTEREST_OPTIONS,
  PACE_OPTIONS,
  STAY_OPTIONS,
  TRANSPORT_OPTIONS,
} from '../validation.js';
import {
  addDays,
  cleanOneLine,
  createId,
  listDates,
  monthDayCN,
  safeHttpUrl,
  weekdayCN,
} from '../utils.js';
import {
  createGenericProfile,
  findDestinationProfile,
} from '../data/destinations.js';
import { findAttractions, geocodeDestination } from './amap.js';
import { geocodeWithOpenMeteo } from './geocoding.js';
import { fetchDailyWeather } from './weather.js';
import { findDestinationPhoto } from './unsplash.js';
import { generateAiPlan } from './llm.js';
import { buildFallbackRaw } from './fallback.js';

const TIP_ICONS = ['calendar', 'train', 'sun', 'food', 'heart', 'shield'];
const TYPE_VALUES = new Set(['sight', 'food', 'experience', 'transport', 'hotel', 'free']);

function noop() {}

function pause(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function emit(progress, value, stage, detail) {
  try {
    progress(value, stage, detail);
  } catch {
    // 流已关闭时不阻断规划。
  }
}

function withWarning(warnings, message) {
  if (message && !warnings.includes(message)) warnings.push(message);
}

function normalizeType(value, hasPoi) {
  const map = {
    景点: 'sight',
    餐饮: 'food',
    美食: 'food',
    体验: 'experience',
    活动: 'experience',
    交通: 'transport',
    返回: 'transport',
    入住: 'hotel',
    酒店: 'hotel',
    自由活动: 'free',
    休息: 'free',
  };
  if (TYPE_VALUES.has(value)) return value;
  if (map[value]) return map[value];
  return hasPoi ? 'sight' : 'free';
}

function normalizeTime(value, index) {
  const defaults = ['09:00', '12:30', '15:00', '18:30', '20:00'];
  const match = String(value || '').match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return defaults[index % defaults.length];
  const hour = Math.min(23, Math.max(0, Number(match[1])));
  const minute = Math.min(59, Math.max(0, Number(match[2])));
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

function periodForTime(time) {
  const hour = Number(time.split(':')[0]);
  if (hour < 6) return '凌晨';
  if (hour < 11) return '上午';
  if (hour < 14) return '中午';
  if (hour < 17) return '下午';
  if (hour < 19) return '傍晚';
  return '夜晚';
}

function normalizeNameKey(name) {
  return String(name || '').replace(/[\s·•—\-（）()]/g, '').toLowerCase();
}

function pickPoi(rawItem, poisById, poisByKey) {
  const byId =
    poisById.get(String(rawItem?.poiId || '')) ||
    [...poisById.values()].find((poi) => poi.sourceId && poi.sourceId === String(rawItem?.poiId || ''));
  if (byId) return byId;
  return poisByKey.get(normalizeNameKey(rawItem?.name)) || null;
}

function catalogToPois(profile) {
  if (!profile) return [];
  return profile.attractions.map((item, index) => ({
    id: `poi-${index + 1}`,
    sourceId: `catalog-${index + 1}`,
    name: item.name,
    category: item.category || '景点',
    address: item.address || `${profile.name} · 推荐地点`,
    location: { lat: item.lat, lng: item.lng },
    rating: item.rating ?? null,
    description: item.description || '',
    duration: item.duration || '2小时',
    source: 'catalog',
  }));
}

function normalizeItems(rawItems, poisById, poisByKey) {
  const items = [];
  const sourceItems = Array.isArray(rawItems) ? rawItems : [];

  sourceItems.slice(0, 7).forEach((rawItem, index) => {
    if (!rawItem || typeof rawItem !== 'object') return;
    const name = cleanOneLine(rawItem.name, 70);
    if (!name) return;

    const poi = pickPoi(rawItem, poisById, poisByKey);
    const time = normalizeTime(rawItem.time, index);
    const type = normalizeType(rawItem.type, Boolean(poi));
    const item = {
      time,
      period: cleanOneLine(rawItem.period, 8) || periodForTime(time),
      type,
      name,
      poiId: poi?.id || null,
      description: cleanOneLine(rawItem.description, 180),
      duration: cleanOneLine(rawItem.duration, 20) || '约 2 小时',
      tip: cleanOneLine(rawItem.tip, 100),
      location: poi?.location ? { ...poi.location } : null,
      address: poi?.address || '',
      category: poi?.category || '',
      mapPointId: null,
    };

    if (!item.description) {
      item.description = poi
        ? `把这里作为这一天的重点，慢慢走、慢慢看，给拍照和停下来休息留出时间。`
        : '按当天的体力和心情安排，不赶路，给临时起意留一点空间。';
    }
    items.push(item);
  });

  items.sort((a, b) => a.time.localeCompare(b.time));
  return items;
}

function buildWeatherDayMap(weather) {
  return new Map((weather?.days || []).map((day) => [day.date, day]));
}

function normalizeBudget(rawBudget, fallbackBudget, request) {
  const sourceAmounts =
    rawBudget?.breakdown && typeof rawBudget.breakdown === 'object'
      ? rawBudget.breakdown
      : rawBudget?.breakdown && Array.isArray(rawBudget.breakdown)
        ? Object.fromEntries(
            rawBudget.breakdown.map((item) => [String(item?.key || ''), item?.amount]),
          )
        : {};

  const amounts = {};
  let sum = 0;
  for (const key of Object.keys(CATEGORY_META)) {
    const raw = Number(sourceAmounts[key] ?? fallbackBudget?.breakdown?.[key] ?? 0);
    const amount = Number.isFinite(raw) ? Math.max(0, Math.round(raw)) : 0;
    amounts[key] = amount;
    sum += amount;
  }

  const tooLarge = sum <= 0 || sum > Math.max(request.budget * 3.2, request.budget + 60_000);
  if (tooLarge) {
    for (const key of Object.keys(CATEGORY_META)) {
      amounts[key] = Math.max(0, Math.round(fallbackBudget?.breakdown?.[key] || 0));
    }
    sum = Object.values(amounts).reduce((acc, value) => acc + value, 0);
  }

  if (sum <= 0) {
    const base = Math.max(500, request.budget);
    const weights = { transport: 0.24, stay: 0.33, food: 0.18, activities: 0.1, local: 0.07, other: 0.08 };
    let allocated = 0;
    const keys = Object.keys(CATEGORY_META);
    keys.forEach((key, index) => {
      if (index === keys.length - 1) {
        amounts[key] = base - allocated;
      } else {
        amounts[key] = Math.round(base * weights[key]);
        allocated += amounts[key];
      }
    });
    sum = base;
  }

  const breakdown = Object.keys(CATEGORY_META).map((key) => ({
    key,
    label: CATEGORY_META[key].label,
    icon: CATEGORY_META[key].icon,
    amount: amounts[key],
    percent: sum ? Math.round((amounts[key] / sum) * 1000) / 10 : 0,
  }));

  const delta = sum - request.budget;
  const usagePercent = request.budget ? Math.round((sum / request.budget) * 100) : 100;

  return {
    total: sum,
    perPerson: Math.round(sum / Math.max(1, request.travelers)),
    userBudget: request.budget,
    userBudgetPerPerson: Math.round(request.budget / Math.max(1, request.travelers)),
    breakdown,
    advice:
      cleanOneLine(rawBudget?.advice, 100) ||
      fallbackBudget?.advice ||
      '预算按交通、住宿、餐饮与体验分配，出门前再留一点机动金。',
    delta,
    usagePercent,
    status: usagePercent > 115 ? 'over' : usagePercent > 100 ? 'watch' : 'within',
  };
}

function normalizeTips(rawTips, fallbackTips) {
  const source = Array.isArray(rawTips) ? rawTips : [];
  const normalized = source
    .slice(0, 6)
    .map((tip, index) => {
      const title = cleanOneLine(tip?.title, 30);
      const body = cleanOneLine(tip?.body, 150);
      if (!title || !body) return null;
      return { title, body, icon: TIP_ICONS[index % TIP_ICONS.length] };
    })
    .filter(Boolean);

  if (normalized.length >= 3) return normalized;

  return (fallbackTips || []).slice(0, 5).map((tip, index) => ({
    title: cleanOneLine(tip.title, 30),
    body: cleanOneLine(tip.body, 150),
    icon: TIP_ICONS[index % TIP_ICONS.length],
  }));
}

function normalizePacking(rawPacking, fallbackPacking) {
  const source = Array.isArray(rawPacking) ? rawPacking : [];
  const combined = [...source.map((item) => cleanOneLine(item, 40)), ...(fallbackPacking || [])]
    .filter(Boolean)
    .filter((item, index, array) => array.indexOf(item) === index);
  return combined.slice(0, 12);
}

function padWithFallbackDays(aiDays, fallbackDays) {
  return fallbackDays.map((fallbackDay, index) => {
    const candidate =
      (Array.isArray(aiDays) ? aiDays : []).find((day) => Number(day?.day) === index + 1) ||
      (Array.isArray(aiDays) ? aiDays[index] : null);
    if (!candidate || !Array.isArray(candidate.items) || candidate.items.length < 2) {
      return { source: fallbackDay, isFallback: true };
    }
    return { source: candidate, isFallback: false };
  });
}

function fitMap(points, width = 600, height = 375) {
  if (!points.length) return { center: null, zoom: 11 };

  const lats = points.map((point) => point.location.lat);
  const lngs = points.map((point) => point.location.lng);
  const center = {
    lat: (Math.min(...lats) + Math.max(...lats)) / 2,
    lng: (Math.min(...lngs) + Math.max(...lngs)) / 2,
  };

  if (points.length === 1) return { center, zoom: 13 };

  const TILE = 256;
  const lonToX = (lng, zoom) => ((lng + 180) / 360) * TILE * 2 ** zoom;
  const latToY = (lat, zoom) => {
    const rad = (Math.max(-85, Math.min(85, lat)) * Math.PI) / 180;
    return (
      ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) *
      TILE *
      2 ** zoom
    );
  };

  for (let zoom = 15; zoom >= 9; zoom -= 1) {
    const xs = points.map((point) => lonToX(point.location.lng, zoom));
    const ys = points.map((point) => latToY(point.location.lat, zoom));
    const spanX = Math.max(...xs) - Math.min(...xs);
    const spanY = Math.max(...ys) - Math.min(...ys);
    if (spanX <= width * 0.7 && spanY <= height * 0.62) {
      return { center, zoom };
    }
  }

  return { center, zoom: 9 };
}

function buildMap(points, viableAmap, fallbackCenter) {
  if (!points.length) {
    return {
      provider: viableAmap && fallbackCenter ? 'amap' : 'offline',
      imageAvailable: Boolean(viableAmap && fallbackCenter),
      center: fallbackCenter || null,
      zoom: 11,
      points: [],
      imageSize: '600*375',
    };
  }

  const { center, zoom } = fitMap(points);
  return {
    provider: viableAmap ? 'amap' : 'offline',
    imageAvailable: Boolean(viableAmap),
    center,
    zoom,
    points,
    imageSize: '600*375',
  };
}

export async function generatePlan(request, { signal, onProgress = noop }) {
  const capabilities = getCapabilities();
  const warnings = [];
  const profile = findDestinationProfile(request.destination) || createGenericProfile(request.destination);
  const dates = listDates(request.startDate, request.endDate);
  const onlineData = capabilities.llm || capabilities.map;

  emit(onProgress, 5, '读懂你的旅行偏好', '正在把目的地、日期与预算整理成一份旅行简报');

  let destination = null;
  let pois = [];
  let poiSource = 'none';

  if (capabilities.map) {
    emit(onProgress, 13, '定位目的地', '正在通过高德地图确认城市中心与周边景点');
    try {
      destination = await geocodeDestination(request.destination, signal);
    } catch (error) {
      if (signal?.aborted || error.code === 'ABORTED') throw error;
      withWarning(warnings, '高德地图暂时没有回应，景点与地图将使用备用数据。');
    }
  }

  if (!destination && onlineData) {
    try {
      destination = await geocodeWithOpenMeteo(request.destination, signal);
    } catch (error) {
      if (signal?.aborted || error.code === 'ABORTED') throw error;
      // 地理编码失败不阻断规划，天气会退回季节估算。
    }
  }

  if (!destination) {
    destination = {
      name: profile.name,
      city: profile.name,
      province: '',
      country: '',
      location: profile.center || null,
      source: 'catalog',
      coordinateSystem: profile.center ? 'GCJ-02' : '',
    };
  }

  const destinationWithProfile = { ...destination, profile };

  emit(onProgress, 24, '寻找值得停留的地方', '从真实景点与在地体验中筛选，而不是把清单塞满');

  if (capabilities.map) {
    try {
      pois = await findAttractions(destination.city || request.destination, signal);
      poiSource = pois.length ? 'amap' : 'none';
    } catch (error) {
      if (signal?.aborted || error.code === 'ABORTED') throw error;
      withWarning(warnings, '高德景点数据暂时不可用，已启用内置目的地手册。');
    }
  }

  if (!pois.length) {
    pois = catalogToPois(profile);
    poiSource = pois.length ? 'catalog' : 'none';
  }

  emit(onProgress, 37, '读取每日天气', '正在对齐你旅行期间的温度、降水与出行建议');

  let weather;
  try {
    weather = await fetchDailyWeather({
      dates,
      location: onlineData ? destination.location : null,
      signal,
    });
  } catch (error) {
    if (signal?.aborted || error.code === 'ABORTED') throw error;
    weather = await fetchDailyWeather({ dates, location: null, signal });
    withWarning(warnings, '实时天气暂时不可用，已改为季节气候参考。');
  }

  let hero = null;
  if (capabilities.photo) {
    try {
      hero = await findDestinationPhoto(destination.city || request.destination, signal);
    } catch (error) {
      if (signal?.aborted || error.code === 'ABORTED') throw error;
      // 没有照片时使用内置插画封面。
    }
  }

  const fallbackRaw = buildFallbackRaw({
    request,
    profile,
    pois,
    weather,
    hasMap: capabilities.map,
  });

  let rawPlan = fallbackRaw;
  let generatedBy = 'demo';
  let aiUsed = false;

  if (capabilities.llm) {
    emit(onProgress, 52, '编排每日动线', 'AI 正在把景点、天气与用餐节奏串成一条顺畅的路线');
    try {
      rawPlan = await generateAiPlan({
        request,
        destination: destinationWithProfile,
        pois,
        weather,
        signal,
      });
      generatedBy = 'ai';
      aiUsed = true;
    } catch (error) {
      if (signal?.aborted || error.code === 'ABORTED') throw error;
      generatedBy = 'fallback';
      withWarning(
        warnings,
        'AI 服务这次没有完成规划，已用基础引擎生成同一天的保底行程。你可以稍后重试。',
      );
    }
  } else {
    withWarning(
      warnings,
      '尚未配置 LLM_API_KEY，当前使用内置基础规划引擎；完成配置后重启服务即可启用 AI 定制。',
    );
    await pause(160);
  }

  if (!capabilities.map) {
    withWarning(warnings, '尚未配置高德地图 Web 服务 Key，地图将以示意模式呈现。');
  }
  if (!capabilities.photo) {
    withWarning(warnings, '尚未配置 Unsplash Access Key，封面使用内置旅行插画。');
  }

  emit(onProgress, 77, '核算预算与细节', '正在检查预算分配、路线顺序和每天的信息量');

  const weatherByDate = buildWeatherDayMap(weather);
  const poisById = new Map(pois.map((poi) => [poi.id, poi]));
  const poisByKey = new Map(pois.map((poi) => [normalizeNameKey(poi.name), poi]));
  const dayPlan = padWithFallbackDays(rawPlan?.itinerary, fallbackRaw.itinerary);
  const itinerary = [];
  const mapPoints = [];
  const pointByKey = new Map();

  dayPlan.forEach(({ source: rawDay, isFallback }, index) => {
    const date = addDays(request.startDate, index);
    const fallbackDay = fallbackRaw.itinerary[index];
    const items = normalizeItems(rawDay?.items, poisById, poisByKey);
    const chosenItems = items.length >= 2 ? items : normalizeItems(fallbackDay.items, poisById, poisByKey);

    const day = {
      day: index + 1,
      date,
      weekday: weekdayCN(date),
      monthDay: monthDayCN(date),
      title:
        cleanOneLine(rawDay?.title, 30) ||
        cleanOneLine(fallbackDay.title, 30) ||
        `${profile.name} · 第 ${index + 1} 天`,
      theme: cleanOneLine(rawDay?.theme, 24) || fallbackDay.theme,
      summary:
        cleanOneLine(rawDay?.summary, 100) ||
        cleanOneLine(fallbackDay.summary, 100) ||
        '按自己的节奏，慢慢认识这座城市。',
      weather: weatherByDate.get(date) || null,
      items: chosenItems,
      isFallback,
    };

    day.items.forEach((item) => {
      if (!item.location) return;
      const key = `${item.poiId || ''}|${item.location.lat.toFixed(5)},${item.location.lng.toFixed(5)}`;
      let point = pointByKey.get(key);
      if (!point) {
        point = {
          id: `map-${mapPoints.length + 1}`,
          index: mapPoints.length + 1,
          name: item.name,
          day: day.day,
          date,
          time: item.time,
          category: item.category || '',
          address: item.address || '',
          location: { ...item.location },
        };
        pointByKey.set(key, point);
        if (mapPoints.length < 30) mapPoints.push(point);
      }
      item.mapPointId = point.id;
    });

    itinerary.push(day);
  });

  const viableAmap =
    capabilities.map &&
    (poiSource === 'amap' ||
      (mapPoints.length === 0 && destination.source === 'amap'));
  const map = buildMap(mapPoints, viableAmap, destination.location);

  const budget = normalizeBudget(rawPlan?.budget, fallbackRaw.budget, request);
  const tips = normalizeTips(rawPlan?.tips, fallbackRaw.tips);
  const packing = normalizePacking(rawPlan?.packing, fallbackRaw.packing);

  const title = cleanOneLine(rawPlan?.tripTitle, 30) || fallbackRaw.tripTitle;
  const tagline = cleanOneLine(rawPlan?.tagline, 30) || fallbackRaw.tagline;

  const requestView = {
    ...request,
    transportLabel: TRANSPORT_OPTIONS[request.transport],
    stayLabel: STAY_OPTIONS[request.stay],
    paceLabel: PACE_OPTIONS[request.pace],
    interestLabels: request.interests.map((key) => INTEREST_OPTIONS[key]).filter(Boolean),
  };

  const plan = {
    id: createId('plan'),
    version: config.version,
    generatedAt: new Date().toISOString(),
    request: requestView,
    destination: {
      city: destination.city || request.destination,
      displayName: request.destination,
      province: destination.province || '',
      country: destination.country || '',
      location: destination.location || null,
      source: destination.source || 'catalog',
      tagline,
      intro:
        cleanOneLine(rawPlan?.destinationIntro, 220) ||
        fallbackRaw.destinationIntro,
    },
    hero: hero
      ? {
          url: safeHttpUrl(hero.url),
          smallUrl: safeHttpUrl(hero.smallUrl),
          alt: cleanOneLine(hero.alt, 120),
          color: hero.color,
          author: cleanOneLine(hero.author, 60),
          authorUrl: safeHttpUrl(hero.authorUrl),
          photoUrl: safeHttpUrl(hero.photoUrl),
        }
      : null,
    trip: {
      title,
      tagline,
      summary:
        cleanOneLine(rawPlan?.summary, 260) ||
        fallbackRaw.summary,
      days: request.days,
      nights: request.nights,
      startDate: request.startDate,
      endDate: request.endDate,
    },
    budget,
    itinerary,
    weather,
    map,
    tips,
    packing,
    meta: {
      mode: generatedBy,
      demo: generatedBy !== 'ai',
      aiUsed,
      generatedBy,
      generatedAt: new Date().toISOString(),
      capabilities,
      dataSources: {
        ai: aiUsed ? 'llm' : 'fallback',
        map: map.imageAvailable ? 'amap' : 'offline',
        weather: weather.source,
        photo: hero ? 'unsplash' : 'builtin',
        poi: poiSource,
      },
      warnings: [...new Set(warnings)],
      version: config.version,
    },
  };

  emit(onProgress, 91, '装订旅行手账', '正在把预算、地图、天气和每日行程装进可拖动的窗口');
  await pause(120);
  emit(onProgress, 100, '规划完成', '你的旅行手账已经准备好了');

  return plan;
}
