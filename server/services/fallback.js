/**
 * 漫游志 ROAMLY — 无 AI / AI 失败时的基础规划器
 * version: 0.1.2
 */

import { PACE_OPTIONS } from '../validation.js';

const CN_NUMBERS = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];

const TYPE_TIPS = {
  sight: '热门时段建议提前预约',
  food: '错峰用餐，避开排队高峰',
  experience: '建议提前确认场次与价格',
  free: '把这段时间交给临时起意',
  transport: '预留一点堵车与换乘时间',
  hotel: '入住前确认行李寄存安排',
};

function normalizeName(name) {
  return String(name || '').replace(/[\s·•—\-（）()]/g, '').toLowerCase();
}

function knownAttractionCopy(profile, poi) {
  if (!profile) return null;
  const key = normalizeName(poi.name);
  return (
    profile.attractions.find((item) => {
      const candidate = normalizeName(item.name);
      return key === candidate || key.includes(candidate) || candidate.includes(key);
    }) || null
  );
}

function attractionDescription(poi, profile) {
  const known = knownAttractionCopy(profile, poi);
  if (known?.description) return known.description;
  const category = poi.category || '景点';
  return `${poi.name}是${profile?.name || '这座城市'}值得停留的${category}。按自己的节奏走一圈，给拍照和发呆留一点时间。`;
}

function attractionDuration(poi, profile) {
  return knownAttractionCopy(profile, poi)?.duration || '2小时';
}

function pickAttractions(pois, count) {
  const seen = new Set();
  const list = [];
  for (const poi of pois) {
    const key = normalizeName(poi.name);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    list.push(poi);
    if (list.length >= count) break;
  }
  return list;
}

function allocateBudget(total, request) {
  const weights = { transport: 23, stay: 33, food: 18, activities: 10, local: 7, other: 9 };

  if (request.transport === 'flight') weights.transport += 5;
  if (request.transport === 'drive') weights.transport += 2;
  if (request.transport === 'bus') weights.transport -= 3;
  if (request.stay === 'resort') weights.stay += 7;
  if (request.stay === 'economy') weights.stay -= 7;
  if (request.stay === 'homestay') weights.stay -= 2;
  if (request.pace === 'packed') weights.activities += 2;
  if (request.pace === 'relaxed') {
    weights.activities -= 2;
    weights.food += 1;
  }

  const entries = Object.entries(weights).filter(([, value]) => value > 0);
  const sum = entries.reduce((acc, [, value]) => acc + value, 0);

  const breakdown = {};
  let allocated = 0;
  entries.forEach(([key, weight], index) => {
    if (index === entries.length - 1) {
      breakdown[key] = Math.max(0, total - allocated);
    } else {
      const amount = Math.round(((total * weight) / sum) / 10) * 10;
      breakdown[key] = amount;
      allocated += amount;
    }
  });

  return {
    total,
    advice: `已按 ${request.travelers} 人、${request.days} 天与所选交通住宿档位分配；给餐饮和临时起意留了一点余量。`,
    breakdown,
  };
}

function dayTitle(dayIndex, city, theme) {
  return `${city} · ${theme}`;
}

function buildDays({ request, profile, attractions, foods }) {
  const days = [];
  const maxSights = Math.min(attractions.length, request.days * 2);
  const sights = attractions.slice(0, maxSights);
  const themes = ['初见', '在地', '深入', '留白', '风物', '慢游', '回望', '再会', '拾遗', '余韵'];
  const freeIdeas = [
    ['老城街巷漫步', '不设目的地地走进旧街区，留意门头、树影和坐在门口聊天的人。'],
    ['本地市场巡游', '去一趟居民常去的市场，看看当季食材和城市最真实的早晨。'],
    ['河岸或公园发呆', '找一处临水或有大树的地方坐下来，把行程表暂时合上。'],
    ['独立书店与咖啡馆', '挑一间小店消磨午后，顺便整理这几天的照片与心情。'],
  ];

  let cursor = 0;
  for (let i = 0; i < request.days; i += 1) {
    const date = addDaysLocal(request.startDate, i);
    const first = sights[cursor] || null;
    if (first) cursor += 1;
    const isLastDay = i === request.days - 1;
    const second = !isLastDay ? sights[cursor] || null : null;
    if (second) cursor += 1;

    const foodA = foods[i % foods.length] || '本地招牌菜';
    const foodB = foods[(i + 2) % foods.length] || '街边小吃';
    const freeIdea = freeIdeas[i % freeIdeas.length];
    const items = [];

    items.push({
      time: '09:00',
      period: '上午',
      type: first ? 'sight' : 'free',
      name: first?.name || freeIdea[0],
      poiId: first?.id || null,
      description: first
        ? attractionDescription(first, profile)
        : freeIdea[1],
      duration: first ? attractionDuration(first, profile) : '2小时',
      tip: first ? TYPE_TIPS.sight : TYPE_TIPS.free,
    });

    items.push({
      time: '12:30',
      period: '中午',
      type: 'food',
      name: `午餐 · 尝一口${foodA}`,
      poiId: null,
      description: `找一家人气稳定的小馆，点一份${foodA}。正午不必赶路，留一小时慢慢吃。`,
      duration: '1.5小时',
      tip: TYPE_TIPS.food,
    });

    if (second) {
      items.push({
        time: '14:30',
        period: '下午',
        type: 'sight',
        name: second.name,
        poiId: second.id || null,
        description: attractionDescription(second, profile),
        duration: attractionDuration(second, profile),
        tip: TYPE_TIPS.sight,
      });
    } else {
      items.push({
        time: '14:30',
        period: '下午',
        type: 'free',
        name: freeIdea[0],
        poiId: null,
        description: freeIdea[1],
        duration: '2小时',
        tip: TYPE_TIPS.free,
      });
    }

    if (isLastDay) {
      items.push({
        time: '17:00',
        period: '傍晚',
        type: 'transport',
        name: '返程准备 · 留出机动时间',
        poiId: null,
        description: '回酒店取行李，给前往车站或机场的路上留出余量。顺路买一点伴手礼。',
        duration: '机动',
        tip: '提前确认返程检票与交通时间',
      });
    } else {
      items.push({
        time: '18:30',
        period: '夜晚',
        type: 'food',
        name: `晚餐 · ${foodB}`,
        poiId: null,
        description: `在夜色里找一家有烟火气的小店，试试${foodB}。饭后沿街走一小段，再回住处。`,
        duration: '2小时',
        tip: TYPE_TIPS.food,
      });
    }

    const summary = first
      ? `把${first.name}${second ? `与${second.name}` : '和一顿好饭'}串成一线，中间留足散步与休息的空白。`
      : '这一天不赶路，去街巷里找一座城市真实的日常。';

    days.push({
      day: i + 1,
      title: dayTitle(i + 1, profile?.name || request.destination, themes[i % themes.length]),
      theme: `${themes[i % themes.length]} · ${isLastDay ? '收尾' : '慢游'}`,
      summary,
      items,
    });
  }

  return days;
}

function addDaysLocal(dateString, amount) {
  const [y, m, d] = dateString.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  date.setUTCDate(date.getUTCDate() + amount);
  return [
    date.getUTCFullYear(),
    String(date.getUTCMonth() + 1).padStart(2, '0'),
    String(date.getUTCDate()).padStart(2, '0'),
  ].join('-');
}

function buildTips({ request, profile, weather, hasMap }) {
  const tips = [
    {
      title: '把热门景点约在前面',
      body: '博物馆、热门景区常需实名预约。确定日期后先锁预约，再围绕它安排每天的路线。',
    },
    {
      title: '交通留一点余地',
      body: `${request.destination}内建议以公共交通加步行为主，跨区移动时避开早晚高峰，给换乘留 20 分钟。`,
    },
    {
      title: '按天气打包',
      body: weather?.summary || '出发前三天再确认一次临近预报，雨具和一件薄外套通常用得上。',
    },
    {
      title: '吃得像本地人',
      body: `别只盯着榜单，绕进居民区找排队的小店。${(profile?.foods || []).slice(0, 3).join('、')}都值得一试。`,
    },
    {
      title: '给行程留白',
      body: PACE_OPTIONS[request.pace] === '松弛慢游'
        ? '每天只安排一个必去项，其余交给当天的体力和心情。'
        : '再满的行程也要留出一段没有目的地的散步时间，旅行往往在那里发生。',
    },
  ];

  if (!hasMap) {
    tips.push({
      title: '地图稍后更完整',
      body: '当前为演示地图。配置高德 Web 服务 Key 后，景点会落到真实地图上并显示更精确的位置。',
    });
  }

  return tips.slice(0, 6);
}

function buildPacking(weather) {
  const items = [
    '身份证件与预订确认单',
    '手机、充电器与充电宝',
    '舒适好走的鞋',
    '轻便雨伞或雨衣',
    '常用药品与创可贴',
    '换洗衣物与睡衣',
    '防晒霜与润唇膏',
    '小容量水杯',
    '纸巾与湿巾',
    '环保购物袋',
    '相机或备用存储卡',
  ];

  const lows = (weather?.days || []).map((day) => day.low).filter(Number.isFinite);
  if (lows.length && Math.min(...lows) <= 10) {
    items.splice(3, 0, '保暖中层或轻羽绒');
  }
  return [...new Set(items)].slice(0, 12);
}

export function buildFallbackRaw({ request, profile, pois, weather, hasMap }) {
  const attractions = pickAttractions(pois, Math.min(20, request.days * 2));
  const foods = profile?.foods?.length ? profile.foods : ['本地招牌菜', '街边小吃', '当季甜点'];
  const city = profile?.name || request.destination;
  const dayWord = CN_NUMBERS[request.days] || String(request.days);
  const title = `${city} · ${dayWord}日慢游`;
  const budget = allocateBudget(request.budget, request);

  return {
    tripTitle: title,
    tagline: profile?.tagline || '去一座城，慢慢走',
    summary: `${profile?.intro || `${city}适合把步子放慢。`}这份 ${request.days} 天行程把经典与日常交替安排，尽量少换乘、多留白，适合 ${request.travelers} 人结伴出发。`,
    destinationIntro:
      profile?.intro || `${city}的故事，往往不在清单上。留一点空白给街巷、市场与临时起意的小店，旅程会更像你自己。`,
    budget,
    itinerary: buildDays({ request, profile, attractions, foods }),
    tips: buildTips({ request, profile, weather, hasMap }),
    packing: buildPacking(weather),
  };
}
