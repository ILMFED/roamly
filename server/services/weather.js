/**
 * 漫游志 ROAMLY — 每日天气
 * 优先使用 Open-Meteo 预报；超出预报窗口时读取去年同期的历史数据；
 * 网络不可用时生成标注清楚的季节估算，保证页面永远有可用的信息。
 * version: 0.1.2
 */

import { config } from '../env.js';
import {
  HttpError,
  addDays,
  dateToUtc,
  diffDays,
  fetchJson,
  monthDayCN,
  todayDateString,
  weekdayCN,
} from '../utils.js';

const WEATHER_CODES = {
  0: ['晴', 'sun'],
  1: ['晴间多云', 'partly'],
  2: ['多云', 'cloud'],
  3: ['阴', 'cloud'],
  45: ['有雾', 'fog'],
  48: ['雾凇', 'fog'],
  51: ['毛毛雨', 'rain'],
  53: ['小雨', 'rain'],
  55: ['细雨', 'rain'],
  56: ['冻毛毛雨', 'rain'],
  57: ['冻雨', 'rain'],
  61: ['小雨', 'rain'],
  63: ['中雨', 'rain'],
  65: ['大雨', 'rain'],
  66: ['冻雨', 'rain'],
  67: ['强冻雨', 'rain'],
  71: ['小雪', 'snow'],
  73: ['中雪', 'snow'],
  75: ['大雪', 'snow'],
  77: ['雪粒', 'snow'],
  80: ['阵雨', 'rain'],
  81: ['强阵雨', 'rain'],
  82: ['暴雨', 'rain'],
  85: ['阵雪', 'snow'],
  86: ['强阵雪', 'snow'],
  95: ['雷阵雨', 'storm'],
  96: ['雷暴伴冰雹', 'storm'],
  99: ['强雷暴', 'storm'],
};

const ESTIMATE_PATTERN = [
  { label: '晴', icon: 'sun', chance: 5 },
  { label: '多云', icon: 'partly', chance: 15 },
  { label: '晴间多云', icon: 'partly', chance: 10 },
  { label: '阴', icon: 'cloud', chance: 20 },
  { label: '阵雨', icon: 'rain', chance: 55 },
];

function weatherMeta(code) {
  return WEATHER_CODES[Number(code)] || ['天气变化', 'cloud'];
}

function groupConsecutive(dates) {
  const groups = [];
  for (const date of dates) {
    const last = groups[groups.length - 1];
    if (!last || diffDays(last[last.length - 1], date) === 1) {
      if (!last) groups.push([date]);
      else last.push(date);
    } else {
      groups.push([date]);
    }
  }
  return groups;
}

function dateWithinForecast(date) {
  const today = todayDateString();
  return date >= today && date <= addDays(today, 15);
}

function previousYearDate(dateString) {
  const [y, m, d] = dateString.split('-').map(Number);
  const candidate = new Date(Date.UTC(y - 1, m - 1, d));
  if (candidate.getUTCMonth() !== m - 1 || candidate.getUTCDate() !== d) {
    return `${y - 1}-02-28`;
  }
  return [
    candidate.getUTCFullYear(),
    String(candidate.getUTCMonth() + 1).padStart(2, '0'),
    String(candidate.getUTCDate()).padStart(2, '0'),
  ].join('-');
}

function buildForecastUrl(group, location, signal, archive = false) {
  const base = archive
    ? 'https://archive-api.open-meteo.com/v1/archive'
    : 'https://api.open-meteo.com/v1/forecast';
  const url = new URL(base);
  url.searchParams.set('latitude', String(location.lat));
  url.searchParams.set('longitude', String(location.lng));
  url.searchParams.set('timezone', 'auto');

  if (archive) {
    url.searchParams.set('start_date', previousYearDate(group[0]));
    url.searchParams.set('end_date', previousYearDate(group[group.length - 1]));
    url.searchParams.set(
      'daily',
      'weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,wind_speed_10m_max',
    );
  } else {
    url.searchParams.set('start_date', group[0]);
    url.searchParams.set('end_date', group[group.length - 1]);
    url.searchParams.set(
      'daily',
      'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,wind_speed_10m_max',
    );
  }

  return fetchJson(
    url,
    { headers: { 'User-Agent': 'RoamlyTravelPlanner/0.1.2' } },
    { timeoutMs: Math.min(9000, config.requestTimeoutMs), signal },
  );
}

function numberOrNull(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function indexDateMap(data, targetDates, archive) {
  const daily = data?.daily;
  if (!daily || !Array.isArray(daily.time)) return new Map();

  const sourceDates = daily.time.map(String);
  const targetBySource = new Map();
  targetDates.forEach((target) => {
    targetBySource.set(archive ? previousYearDate(target) : target, target);
  });

  const map = new Map();
  sourceDates.forEach((sourceDate, index) => {
    const targetDate = targetBySource.get(sourceDate);
    if (!targetDate) return;

    const code = numberOrNull(daily.weather_code?.[index]) ?? 2;
    const [condition, icon] = weatherMeta(code);
    const precipProbability = numberOrNull(daily.precipitation_probability_max?.[index]);
    const precipitationMm = numberOrNull(daily.precipitation_sum?.[index]);

    map.set(targetDate, {
      code,
      condition,
      icon,
      high: numberOrNull(daily.temperature_2m_max?.[index]),
      low: numberOrNull(daily.temperature_2m_min?.[index]),
      precipitationProbability:
        precipProbability === null ? null : Math.max(0, Math.min(100, Math.round(precipProbability))),
      precipitationMm,
      windSpeed: numberOrNull(daily.wind_speed_10m_max?.[index]),
      source: archive ? 'historical' : 'forecast',
    });
  });

  return map;
}

function syntheticWeather(date, latitude, index) {
  const dateObj = dateToUtc(date);
  const month = dateObj.getUTCMonth() + 1;
  const seasonal = Math.cos(((month - 7) / 12) * Math.PI * 2);
  const lat = Number.isFinite(latitude) ? Math.abs(latitude) : 30;
  const tropical = lat < 20 ? 10 : lat < 24 ? 7 : lat < 28 ? 3 : 0;
  const base = 19 + 11 * seasonal + tropical - Math.max(0, lat - 30) * 0.28;
  const pattern = ESTIMATE_PATTERN[index % ESTIMATE_PATTERN.length];

  return {
    code: pattern.icon === 'rain' ? 80 : pattern.icon === 'partly' ? 2 : 0,
    condition: pattern.label,
    icon: pattern.icon,
    high: Math.round(base + 5),
    low: Math.round(base - 3),
    precipitationProbability: pattern.chance,
    precipitationMm: pattern.chance >= 50 ? 3.2 : 0,
    windSpeed: 12 + (index % 4) * 3,
    source: 'estimate',
  };
}

function labelForSources(forecastCount, historicalCount, estimateCount) {
  if (forecastCount && historicalCount && !estimateCount) {
    return { source: 'mixed', sourceLabel: '预报 + 历史同期参考' };
  }
  if (forecastCount && (historicalCount || estimateCount)) {
    return { source: 'mixed', sourceLabel: '部分预报 + 参考数据' };
  }
  if (forecastCount) return { source: 'forecast', sourceLabel: 'Open-Meteo 天气预报' };
  if (historicalCount && !estimateCount) {
    return { source: 'historical', sourceLabel: '去年同期的历史天气' };
  }
  if (historicalCount && estimateCount) {
    return { source: 'mixed', sourceLabel: '历史同期 + 季节估算' };
  }
  return { source: 'estimate', sourceLabel: '季节气候估算' };
}

function summarize(days, sourceLabel, source) {
  if (!days.length) return '暂无天气数据。';
  const highs = days.map((day) => day.high).filter(Number.isFinite);
  const lows = days.map((day) => day.low).filter(Number.isFinite);
  const rainDays = days.filter(
    (day) => (day.precipitationProbability ?? 0) >= 45 || (day.precipitationMm ?? 0) >= 1,
  ).length;
  const conditions = days.map((day) => day.condition);
  const frequency = new Map();
  conditions.forEach((condition) => frequency.set(condition, (frequency.get(condition) || 0) + 1));
  const mainCondition = [...frequency.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || '多云';

  const range =
    highs.length && lows.length
      ? `气温约 ${Math.min(...lows)}–${Math.max(...highs)}°C`
      : '气温变化较大';
  const rain = rainDays ? `，其中 ${rainDays} 天有降水可能` : '，整体以干爽为主';

  if (source === 'estimate') {
    return `以${mainCondition}为主，${range}${rain}。这是季节性估算，出发前请再确认临近预报。`;
  }
  return `${sourceLabel}显示，旅程以${mainCondition}为主，${range}${rain}。`;
}

export async function fetchDailyWeather({ dates, location, signal }) {
  const requestedDates = Array.isArray(dates) ? dates.filter(Boolean) : [];
  const resultMap = new Map();

  const forecastDates = location ? requestedDates.filter(dateWithinForecast) : [];
  const historicalDates = location
    ? requestedDates.filter((date) => !dateWithinForecast(date))
    : [];
  const tasks = [];

  for (const group of groupConsecutive(forecastDates)) {
    tasks.push({ type: 'forecast', group });
  }
  for (const group of groupConsecutive(historicalDates)) {
    if (!location) continue;
    tasks.push({ type: 'historical', group });
  }

  const settled = await Promise.allSettled(
    tasks.map(async (task) => {
      const data = await buildForecastUrl(
        task.group,
        { lat: location.lat, lng: location.lng },
        signal,
        task.type === 'historical',
      );
      const mapped = indexDateMap(data, task.group, task.type === 'historical');
      for (const [date, value] of mapped) resultMap.set(date, value);
    }),
  );

  if (signal?.aborted) throw new HttpError(499, '本次规划已取消', 'ABORTED');
  for (const result of settled) {
    if (result.status === 'rejected' && result.reason?.code === 'ABORTED') throw result.reason;
    if (result.status === 'rejected') {
      console.warn('[roamly] weather request failed:', result.reason?.message || result.reason);
    }
  }

  const latitude = Number.isFinite(location?.lat) ? location.lat : 30;
  let forecastCount = 0;
  let historicalCount = 0;
  let estimateCount = 0;

  const days = requestedDates.map((date, index) => {
    let day = resultMap.get(date);
    if (!day) {
      day = syntheticWeather(date, latitude, index);
      estimateCount += 1;
    } else if (day.source === 'forecast') {
      forecastCount += 1;
    } else {
      historicalCount += 1;
    }

    return {
      date,
      weekday: weekdayCN(date),
      monthDay: monthDayCN(date),
      code: day.code,
      condition: day.condition,
      icon: day.icon,
      high: Number.isFinite(day.high) ? Math.round(day.high) : null,
      low: Number.isFinite(day.low) ? Math.round(day.low) : null,
      precipitationProbability:
        day.precipitationProbability === null
          ? null
          : Math.max(0, Math.min(100, Math.round(day.precipitationProbability))),
      precipitationMm:
        Number.isFinite(day.precipitationMm)
          ? Math.max(0, Math.round(day.precipitationMm * 10) / 10)
          : null,
      windSpeed: Number.isFinite(day.windSpeed) ? Math.round(day.windSpeed) : null,
      source: day.source,
    };
  });

  const { source, sourceLabel } = labelForSources(
    forecastCount,
    historicalCount,
    estimateCount,
  );

  return {
    ...labelForSources(forecastCount, historicalCount, estimateCount),
    summary: summarize(days, sourceLabel, source),
    days,
    updatedAt: new Date().toISOString(),
    location: location
      ? { lat: location.lat, lng: location.lng, name: location.name || '' }
      : null,
  };
}
