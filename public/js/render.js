/**
 * 漫游志 ROAMLY — 结果页渲染
 * version: 0.1.2
 */

import {
  $,
  $$,
  TYPE_META,
  durationLabel,
  escapeHtml,
  formatCompactMoney,
  formatDateRange,
  formatMoney,
  formatShortDate,
  icon,
  safeHttpUrl,
  sourceShortLabel,
  weatherIcon,
  weatherSourceLabel,
} from './utils.js?v=0.1.2';
import { amapUri, buildMapImageUrl, projectCoordinate } from './map-utils.js?v=0.1.2';

const BUDGET_COLORS = {
  transport: '#1e4b3d',
  stay: '#d06f50',
  food: '#c89a49',
  activities: '#557b9f',
  local: '#8a6d92',
  other: '#938f83',
};

const TIP_ICON_SET = new Set([
  'i-calendar',
  'i-train',
  'i-sun',
  'i-food',
  'i-heart',
  'i-shield',
  'i-info',
  'i-map-pin',
  'i-wallet',
]);

function windowShell({ id, index, english, title, iconName, tone = 'green', bodyClass, body }) {  return `
    <section class="window" data-window="${id}" aria-labelledby="${id}-title">
      <header class="window-bar" data-drag-handle title="按住标题栏拖动窗口">
        <span class="drag-grip" aria-hidden="true">${icon('i-grip')}</span>
        <span class="window-title-icon ${tone === 'green' ? '' : `is-${tone}`}">${icon(iconName)}</span>
        <div class="window-title-group">
          <span class="window-index">${index} / ${escapeHtml(english)}</span>
          <h2 id="${id}-title">${escapeHtml(title)}</h2>
        </div>
        <div class="window-actions">
          <button
            class="window-action"
            type="button"
            data-collapse
            aria-label="收起${escapeHtml(title)}"
            aria-expanded="true"
            title="收起窗口"
          >${icon('i-chevron-up')}</button>
        </div>
      </header>
      <div class="window-body ${bodyClass}" id="${id}-body">${body}</div>
    </section>`;
}

function renderBudgetWindow(plan) {
  const budget = plan.budget || {};
  const breakdown = Array.isArray(budget.breakdown) ? budget.breakdown : [];
  const total = Number(budget.total) || 0;
  const visible = breakdown.filter((item) => Number(item.amount) > 0);

  let cursor = 0;
  const segments = [];
  visible.forEach((item, index) => {
    const amount = Math.max(0, Number(item.amount) || 0);
    const end =
      index === visible.length - 1 ? 100 : Math.min(100, cursor + (total ? (amount / total) * 100 : 0));
    segments.push(`${BUDGET_COLORS[item.key] || '#938f83'} ${cursor.toFixed(2)}% ${end.toFixed(2)}%`);
    cursor = end;
  });
  const donutBackground = visible.length
    ? `conic-gradient(${segments.join(', ')})`
    : 'conic-gradient(#e6e0d5 0 100%)';

  const statusText =
    budget.status === 'over' ? '超出预算' : budget.status === 'watch' ? '略超预算' : '预算内';
  const usage = Math.max(0, Math.round(Number(budget.usagePercent) || 0));
  const compareWidth = Math.min(100, usage);
  const delta = Number(budget.delta) || 0;
  const compareCopy =
    delta > 0
      ? `较你的预算多出 ${formatMoney(delta)}`
      : delta < 0
        ? `较你的预算结余 ${formatMoney(Math.abs(delta))}`
        : '与你给出的预算正好贴合';

  const legend = visible
    .map(
      (item) => `
      <li title="${escapeHtml(item.label)} ${formatMoney(item.amount)}">
        <span class="legend-dot" style="background:${BUDGET_COLORS[item.key] || '#938f83'}"></span>
        <span class="legend-label">${escapeHtml(item.label)}</span>
        <span class="legend-value">${escapeHtml(formatMoney(item.amount))}<span class="legend-percent">${Number(
          item.percent,
        ).toFixed(0)}%</span></span>
      </li>`,
    )
    .join('');

  const body = `
    <div class="budget-top">
      <div>
        <span class="budget-label">预计总花费 · TOTAL</span>
        <div class="budget-total"><span class="currency">¥</span><strong>${escapeHtml(
          new Intl.NumberFormat('zh-CN').format(total),
        )}</strong></div>
        <p class="budget-perperson">人均 ${escapeHtml(formatMoney(budget.perPerson))} · ${
          plan.request.travelers
        } 人同行</p>
      </div>
      <span class="budget-status-badge ${
        budget.status === 'over' ? 'is-over' : budget.status === 'watch' ? 'is-watch' : ''
      }">${statusText}</span>
    </div>
    <div class="budget-donut-row">
      <div class="budget-donut" style="background:${donutBackground}" role="img" aria-label="预算构成：${escapeHtml(
        statusText,
      )}">
        <div class="donut-center">
          <span>总计</span>
          <strong>${escapeHtml(formatCompactMoney(total))}</strong>
        </div>
      </div>
      <ul class="budget-legend">
        ${legend || '<li><span class="legend-dot"></span><span class="legend-label">暂无分类</span></li>'}
      </ul>
    </div>
    <div class="budget-compare ${budget.status === 'over' ? 'is-over' : ''}">
      <div class="budget-compare-head">
        <span>预算使用</span>
        <strong>${usage}%</strong>
      </div>
      <div class="compare-track"><span style="width:${compareWidth}%"></span></div>
      <p class="budget-perperson" style="margin-top:6px">${escapeHtml(compareCopy)} · 预算 ${escapeHtml(
        formatMoney(budget.userBudget),
      )}</p>
    </div>
    <p class="budget-advice">${escapeHtml(budget.advice || '建议保留一部分机动预算，给临时起意的小店和交通变化。')}</p>`;

  return windowShell({
    id: 'budget',
    index: '01',
    english: 'MONEY MAP',
    title: '预算盘',
    iconName: 'i-wallet',
    tone: 'clay',
    bodyClass: 'budget-body',
    body,
  });
}

function typeMeta(type) {
  return TYPE_META[type] || TYPE_META.free;
}

function dayWeatherChip(weather) {
  if (!weather) return '';
  return `<span class="day-weather-chip">${icon(weatherIcon(weather.icon))}${escapeHtml(
    weather.condition,
  )} ${weather.high ?? '—'}°</span>`;
}

function renderDayMarkup(plan, index) {
  const day = plan.itinerary[index];
  if (!day) return '<div class="empty-state">这一天还没有内容。</div>';

  const items = (day.items || [])
    .map((item) => {
      const meta = typeMeta(item.type);
      const hasMap = Boolean(item.mapPointId);
      return `
        <article class="timeline-item">
          <span class="time-label">${escapeHtml(item.time)}</span>
          <span class="timeline-rail"><span class="timeline-dot is-${meta.className}"></span></span>
          <div class="timeline-card">
            <div class="item-topline">
              <span class="type-pill is-${meta.className}">${meta.label}</span>
              <span class="item-duration">${escapeHtml(item.duration || '')}</span>
            </div>
            <h4>${escapeHtml(item.name)}</h4>
            <p class="item-description">${escapeHtml(item.description || '')}</p>
            ${
              item.tip
                ? `<div class="item-tip">${icon('i-info')}<span>${escapeHtml(item.tip)}</span></div>`
                : ''
            }
            ${
              hasMap
                ? `<button class="map-jump" type="button" data-map-point="${escapeHtml(
                    item.mapPointId,
                  )}">${icon('i-map-pin')}在地图中查看</button>`
                : ''
            }
          </div>
        </article>`;
    })
    .join('');

  return `
    <div class="day-head">
      <div class="day-heading">
        <span class="day-number">DAY ${String(day.day).padStart(2, '0')}</span>
        <h3>${escapeHtml(day.title)}</h3>
      </div>
      ${dayWeatherChip(day.weather)}
    </div>
    <p class="day-summary">${escapeHtml(day.monthDay || formatShortDate(day.date))} ${
      day.weekday
    } · ${escapeHtml(day.theme || '')} · ${escapeHtml(day.summary || '')}</p>
    <div class="timeline">${items || '<p class="day-summary">这一天留给临时起意。</p>'}</div>
    <div class="day-nav">
      <button class="day-nav-button" type="button" data-day-step="-1" ${
        index === 0 ? 'disabled' : ''
      }>${icon('i-chevron-left')}上一天</button>
      <span class="day-nav-progress">${String(index + 1).padStart(2, '0')} / ${String(
        plan.itinerary.length,
      ).padStart(2, '0')}</span>
      <button class="day-nav-button" type="button" data-day-step="1" ${
        index === plan.itinerary.length - 1 ? 'disabled' : ''
      }>下一天${icon('i-chevron-right')}</button>
    </div>`;
}

function renderItineraryWindow(plan) {
  const tabs = plan.itinerary
    .map(
      (day, index) => `
      <button
        class="day-tab ${index === 0 ? 'is-active' : ''}"
        type="button"
        role="tab"
        aria-selected="${index === 0 ? 'true' : 'false'}"
        data-day-tab="${index}"
      >D${index + 1}</button>`,
    )
    .join('');

  const body = `
    <div class="day-tabs" id="itineraryTabs" role="tablist" aria-label="选择行程日期">${tabs}</div>
    <div class="itinerary-scroll" id="itineraryScroll">${renderDayMarkup(plan, 0)}</div>`;

  return windowShell({
    id: 'itinerary',
    index: '02',
    english: 'DAY BY DAY',
    title: '行程概览',
    iconName: 'i-route',
    tone: 'green',
    bodyClass: 'itinerary-body',
    body,
  });
}

function renderMapWindow(plan) {
  const map = plan.map || {};
  const points = Array.isArray(map.points) ? map.points : [];
  const center = map.center || null;
  const imageAvailable = Boolean(map.imageAvailable && center);
  const days = [...new Set(points.map((point) => Number(point.day)).filter(Boolean))].sort(
    (a, b) => a - b,
  );

  const filterButtons = [
    `<button class="map-filter-chip is-active" type="button" data-map-filter="all">全部</button>`,
    ...days.map(
      (day) =>
        `<button class="map-filter-chip" type="button" data-map-filter="${day}">D${day}</button>`,
    ),
  ].join('');

  const initialUrl = imageAvailable ? buildMapImageUrl(center, map.zoom) : '';
  const fallbackTitle = !center
    ? '暂时没有景点坐标'
    : imageAvailable
      ? '底图加载中'
      : '示意地图';
  const fallbackNote = !center
    ? '配置目的地后可生成地图'
    : imageAvailable
      ? '景点位置正在落图'
      : '配置高德 Key 后显示真实底图';

  const zoomButtons = imageAvailable
    ? `<button type="button" data-map-zoom="in" aria-label="放大地图" title="放大">${icon('i-plus')}</button>
       <button type="button" data-map-zoom="out" aria-label="缩小地图" title="缩小">${icon('i-minus')}</button>`
    : `<button type="button" disabled aria-label="放大地图">${icon('i-plus')}</button>
       <button type="button" disabled aria-label="缩小地图">${icon('i-minus')}</button>`;

  const body = `
    <div class="map-toolbar">
      <div class="map-day-filter" id="mapDayFilter" aria-label="按天筛选景点">${filterButtons}</div>
      <div class="map-zoom-controls">${zoomButtons}</div>
    </div>
    <div class="map-frame" id="mapFrame">
      ${
        initialUrl
          ? `<img class="map-image" id="mapImage" src="${escapeHtml(
              initialUrl,
            )}" alt="${escapeHtml(plan.destination.displayName)}景点地图" decoding="async" />`
          : ''
      }
      <div class="map-fallback" aria-hidden="true">
        <div class="map-fallback-copy">
          ${icon(center ? 'i-map' : 'i-map-off')}
          <span>${escapeHtml(fallbackTitle)}</span>
          <small>${escapeHtml(fallbackNote)}</small>
        </div>
      </div>
      <div class="map-overlay" id="mapOverlay"></div>
      <span class="map-brand" id="mapBrand">${imageAvailable ? '© 高德地图' : ''}</span>
      <div class="map-popover" id="mapPopover" aria-live="polite"></div>
    </div>
    <div class="map-footer">
      <span class="map-legend">
        <span class="map-legend-dot"></span> 景点
        <span class="map-legend-dot alt"></span> 当日地点
        <span class="map-warning" id="mapWarning">${imageAvailable ? '' : '示意模式'}</span>
      </span>
      <span id="mapPointCount">${points.length} 个地点</span>
    </div>`;

  return windowShell({
    id: 'map',
    index: '03',
    english: 'PLACES',
    title: '景点地图',
    iconName: 'i-map',
    tone: 'gold',
    bodyClass: 'map-body',
    body,
  });
}

function weatherDetailMarkup(day, sourceLabel) {
  if (!day) return '<div class="weather-detail"><span class="weather-detail-copy">暂无天气信息</span></div>';
  const precipitation =
    day.precipitationProbability !== null && day.precipitationProbability !== undefined
      ? `降水概率 ${day.precipitationProbability}%`
      : day.precipitationMm !== null && day.precipitationMm !== undefined
        ? `历史降水 ${day.precipitationMm} mm`
        : '降水信息待确认';
  const sourceNote =
    day.source === 'forecast'
      ? '来自天气预报，出发前 1–2 天再确认一次会更稳。'
      : day.source === 'historical'
        ? '这是去年同期的天气，用来感受季节体感，不代表当天实况。'
        : '这是根据季节规律生成的估算，仅用于打包与行程安排参考。';

  return `
    <div class="weather-detail">
      <div class="weather-detail-copy">
        <span class="weather-detail-icon">${icon(weatherIcon(day.icon))}</span>
        <span>
          <strong>${escapeHtml(day.monthDay || '')} ${escapeHtml(day.weekday || '')} · ${escapeHtml(
            day.condition,
          )} ${day.high ?? '—'}° / ${day.low ?? '—'}°</strong>
          <small>${escapeHtml(sourceNote)}</small>
        </span>
      </div>
      <div class="weather-metrics">
        <span class="weather-metric">${icon('i-droplet')}${escapeHtml(precipitation)}</span>
        <span class="weather-metric">${icon('i-wind')}${
          day.windSpeed !== null && day.windSpeed !== undefined ? `${day.windSpeed} km/h` : '风速待确认'
        }</span>
      </div>
    </div>
    <p class="weather-note">数据：${escapeHtml(sourceLabel)} · ${
      day.source === 'forecast' ? '实时预报' : '参考数据'
    }</p>`;
}

function renderWeatherWindow(plan) {
  const weather = plan.weather || { days: [], summary: '暂无天气数据', source: 'estimate' };
  const days = Array.isArray(weather.days) ? weather.days : [];
  const cards = days
    .map(
      (day, index) => `
      <button
        class="weather-day ${index === 0 ? 'is-active' : ''}"
        type="button"
        data-weather-day="${index}"
        aria-pressed="${index === 0 ? 'true' : 'false'}"
        title="${escapeHtml(day.date)} ${escapeHtml(day.condition)}"
      >
        <span class="weather-weekday">${escapeHtml(day.weekday)}</span>
        ${icon(weatherIcon(day.icon))}
        <span class="weather-temp">${day.high ?? '—'}°<span class="low">${day.low ?? '—'}°</span></span>
        <span class="weather-rain">${icon('i-droplet')}${
          day.precipitationProbability !== null && day.precipitationProbability !== undefined
            ? `${day.precipitationProbability}%`
            : day.precipitationMm
              ? `${day.precipitationMm}mm`
              : '—'
        }</span>
      </button>`,
    )
    .join('');

  const body = `
    <div class="weather-summary">
      <div>
        <span class="eyebrow">DAILY WEATHER / 每日天气</span>
        <p>${escapeHtml(weather.summary || '出发前请确认临近天气预报。')}</p>
      </div>
      <span class="weather-source">${icon('i-info')}${escapeHtml(weatherSourceLabel(weather))}</span>
    </div>
    <div class="weather-strip" id="weatherStrip">${cards || '<span class="empty-state">暂无天气数据</span>'}</div>
    <div id="weatherDetail">${weatherDetailMarkup(days[0], weatherSourceLabel(weather))}</div>`;

  return windowShell({
    id: 'weather',
    index: '04',
    english: 'FORECAST',
    title: '每日天气',
    iconName: 'i-sun',
    tone: 'gold',
    bodyClass: 'weather-body',
    body,
  });
}

function renderTipsWindow(plan) {
  const heroUrl = safeHttpUrl(plan.hero?.url) || '/assets/hero-landscape.svg';
  const tagline = plan.destination?.tagline || plan.trip?.tagline || '把假期过成一段好故事';
  const tips = Array.isArray(plan.tips) ? plan.tips : [];
  const packing = Array.isArray(plan.packing) ? plan.packing : [];

  const tipsHtml = tips
    .map((tip, index) => {
      const iconId = TIP_ICON_SET.has(`i-${tip.icon}`) ? `i-${tip.icon}` : TIP_ICON_SET.has(tip.icon) ? tip.icon : 'i-info';
      return `
        <div class="tip-row">
          <span class="tip-row-icon">${icon(iconId)}</span>
          <div><strong>${escapeHtml(tip.title)}</strong><p>${escapeHtml(tip.body)}</p></div>
        </div>`;
    })
    .join('');

  const packingHtml = packing
    .map(
      (item, index) => `
      <label class="packing-item">
        <input type="checkbox" name="packing-${index}" />
        <span class="packing-check" aria-hidden="true"></span>
        <span>${escapeHtml(item)}</span>
      </label>`,
    )
    .join('');

  const body = `
    <div class="tips-media">
      <img src="${escapeHtml(heroUrl)}" alt="${escapeHtml(plan.destination.displayName)}目的地氛围" loading="lazy" />
      <div class="tips-media-copy">
        <span>FIELD NOTES / 行前手记</span>
        <strong>${escapeHtml(tagline)}</strong>
      </div>
    </div>
    <div class="tips-scroll">
      <div class="tips-block">
        <div class="tips-block-title">${icon('i-sparkles')}当地小贴士</div>
        <div class="tip-list">${tipsHtml || '<p class="day-summary">把行程排得松一点，给意外留位置。</p>'}</div>
      </div>
      <div class="tips-block">
        <div class="tips-block-title">${icon('i-check')}打包清单</div>
        <div class="packing-list">${packingHtml}</div>
      </div>
    </div>`;

  return windowShell({
    id: 'tips',
    index: '05',
    english: 'FIELD NOTES',
    title: '行前手记',
    iconName: 'i-sparkles',
    tone: 'clay',
    bodyClass: 'tips-body',
    body,
  });
}

function bindItinerary(plan) {
  const tabs = $('#itineraryTabs');
  const scroll = $('#itineraryScroll');
  if (!tabs || !scroll) return;

  let activeIndex = 0;

  const updateTabs = () => {
    $$('[data-day-tab]', tabs).forEach((tab) => {
      const index = Number(tab.dataset.dayTab);
      const active = index === activeIndex;
      tab.classList.toggle('is-active', active);
      tab.setAttribute('aria-selected', String(active));
      if (active) {
        const left = tab.offsetLeft - tabs.clientWidth / 2 + tab.clientWidth / 2;
        tabs.scrollTo({ left: Math.max(0, left), behavior: 'smooth' });
      }
    });
  };

  const selectDay = (index, { notifyMap = true } = {}) => {
    const next = Math.max(0, Math.min(plan.itinerary.length - 1, Number(index)));
    activeIndex = next;
    scroll.innerHTML = renderDayMarkup(plan, next);
    scroll.scrollTop = 0;
    updateTabs();
    if (notifyMap) {
      window.dispatchEvent(
        new CustomEvent('roam:day-change', {
          detail: { day: next + 1 },
        }),
      );
    }
  };

  tabs.addEventListener('click', (event) => {
    const button = event.target.closest('[data-day-tab]');
    if (!button) return;
    selectDay(Number(button.dataset.dayTab));
  });

  scroll.addEventListener('click', (event) => {
    const stepButton = event.target.closest('[data-day-step]');
    if (stepButton) {
      selectDay(activeIndex + Number(stepButton.dataset.dayStep));
      return;
    }

    const mapButton = event.target.closest('[data-map-point]');
    if (mapButton) {
      const pointId = mapButton.dataset.mapPoint;
      window.dispatchEvent(new CustomEvent('roam:focus-point', { detail: { pointId } }));
      window.dispatchEvent(new CustomEvent('roam:focus-window', { detail: 'map' }));
      return;
    }

    const tab = event.target.closest('[data-day-tab]');
    if (tab) selectDay(Number(tab.dataset.dayTab));
  });
}

function bindMap(plan, signal) {
  const frame = $('#mapFrame');
  const overlay = $('#mapOverlay');
  const popover = $('#mapPopover');
  const image = $('#mapImage');
  const filterRoot = $('#mapDayFilter');
  const countNode = $('#mapPointCount');
  const warningNode = $('#mapWarning');
  const fallbackCopy = frame ? $('.map-fallback-copy', frame) : null;

  if (!frame || !overlay || !popover) return;

  const points = Array.isArray(plan.map?.points) ? plan.map.points : [];
  const center = plan.map?.center || null;
  const imageAvailable = Boolean(plan.map?.imageAvailable && center);
  const minZoom = 8;
  const maxZoom = 17;
  let zoom = Number(plan.map?.zoom) || 11;
  let filter = 'all';
  let selectedPointId = null;
  let imageFailed = false;

  const activePoints = () => points.filter((point) => filter === 'all' || Number(point.day) === Number(filter));

  const bounds = points.reduce(
    (acc, point) => {
      if (!point.location) return acc;
      const lat = Number(point.location.lat);
      const lng = Number(point.location.lng);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return acc;
      if (!acc) return { minLat: lat, maxLat: lat, minLng: lng, maxLng: lng };
      return {
        minLat: Math.min(acc.minLat, lat),
        maxLat: Math.max(acc.maxLat, lat),
        minLng: Math.min(acc.minLng, lng),
        maxLng: Math.max(acc.maxLng, lng),
      };
    },
    null,
  );

  const offlineProject = (point) => {
    if (!point.location) return null;
    if (!bounds) return { x: 50, y: 50, visible: true };
    const lngSpan = bounds.maxLng - bounds.minLng;
    const latSpan = bounds.maxLat - bounds.minLat;
    const xNorm =
      lngSpan > 0.00001 ? (Number(point.location.lng) - bounds.minLng) / lngSpan : 0.5;
    const yNorm = latSpan > 0.00001 ? (bounds.maxLat - Number(point.location.lat)) / latSpan : 0.5;
    const angle = ((point.index || 1) * 137.5 * Math.PI) / 180;
    const jitterX = lngSpan > 0.00001 ? 0 : Math.cos(angle) * 4;
    const jitterY = latSpan > 0.00001 ? 0 : Math.sin(angle) * 4;
    return {
      x: Math.max(9, Math.min(91, 12 + xNorm * 76 + jitterX)),
      y: Math.max(16, Math.min(84, 18 + yNorm * 64 + jitterY)),
      visible: true,
    };
  };

  const updateCount = () => {
    const count = activePoints().length;
    if (countNode) countNode.textContent = `${count} 个地点`;
  };

  const renderFilters = () => {
    if (!filterRoot) return;
    $$('[data-map-filter]', filterRoot).forEach((button) => {
      button.classList.toggle('is-active', button.dataset.mapFilter === String(filter));
    });
  };

  const hidePopover = () => {
    selectedPointId = null;
    popover.classList.remove('is-visible');
    $$('.map-marker', overlay).forEach((marker) => marker.classList.remove('is-active'));
  };

  const showPopover = (point) => {
    if (!point) return;
    selectedPointId = point.id;
    $$('.map-marker', overlay).forEach((marker) => {
      marker.classList.toggle('is-active', marker.dataset.pointId === point.id);
    });
    const link =
      plan.map?.provider === 'amap' && point.location
        ? `<a class="map-popover-close" href="${escapeHtml(
            amapUri(point),
          )}" target="_blank" rel="noopener noreferrer" aria-label="在高德地图中打开" title="在高德地图中打开">${icon(
            'i-external',
          )}</a>`
        : '';
    popover.innerHTML = `
      <span class="map-popover-index">${point.index}</span>
      <span class="map-popover-copy">
        <strong>${escapeHtml(point.name)}</strong>
        <small>DAY ${point.day} · ${escapeHtml(point.time || '')} ${
          point.address ? `· ${escapeHtml(point.address)}` : ''
        }</small>
      </span>
      ${link}
      <button class="map-popover-close" type="button" data-close-map-popover aria-label="关闭地点信息">${icon(
        'i-x',
      )}</button>`;
    popover.classList.add('is-visible');
    $('[data-close-map-popover]', popover)?.addEventListener('click', (event) => {
      event.stopPropagation();
      hidePopover();
    });
  };

  const renderMarkers = () => {
    if (!center) {
      overlay.innerHTML = '';
      updateCount();
      return;
    }

    const visible = activePoints()
      .map((point) => {
        const projected =
          !imageAvailable || imageFailed
            ? offlineProject(point)
            : projectCoordinate(point.location, center, zoom);
        if (!projected || !projected.visible) return '';
        return `<button
          class="map-marker"
          type="button"
          style="left:${projected.x.toFixed(2)}%;top:${projected.y.toFixed(2)}%"
          data-point-id="${escapeHtml(point.id)}"
          data-day="${Number(point.day) || 1}"
          aria-label="${escapeHtml(point.name)}，第${Number(point.day) || 1}天"
          title="${escapeHtml(point.name)}"
        ><span>${point.index}</span></button>`;
      })
      .join('');

    overlay.innerHTML = visible;
    updateCount();

    if (selectedPointId) {
      const selected = points.find((point) => point.id === selectedPointId);
      if (selected && (filter === 'all' || Number(selected.day) === Number(filter))) {
        showPopover(selected);
      } else {
        hidePopover();
      }
    }
  };

  const setFallbackCopy = (title, note) => {
    if (!fallbackCopy) return;
    const titleNode = $('span', fallbackCopy);
    const noteNode = $('small', fallbackCopy);
    if (titleNode) titleNode.textContent = title;
    if (noteNode) noteNode.textContent = note;
  };

  const loadImage = () => {
    if (!image || !center || !imageAvailable) return;
    image.classList.remove('is-loaded');
    image.src = buildMapImageUrl(center, zoom);
  };

  const updateZoomButtons = () => {
    const zoomIn = $('[data-map-zoom="in"]');
    const zoomOut = $('[data-map-zoom="out"]');
    if (zoomIn) zoomIn.disabled = !imageAvailable || zoom >= maxZoom;
    if (zoomOut) zoomOut.disabled = !imageAvailable || zoom <= minZoom;
  };

  const applyFilter = (nextFilter, { silent = false } = {}) => {
    filter = String(nextFilter);
    selectedPointId = null;
    popover.classList.remove('is-visible');
    if (filter !== 'all' && !points.some((point) => Number(point.day) === Number(filter))) {
      filter = 'all';
    }
    renderFilters();
    renderMarkers();
    if (!silent && filter === 'all') {
      // 选择“全部”时保留当前缩放即可。
    }
  };

  filterRoot?.addEventListener('click', (event) => {
    const button = event.target.closest('[data-map-filter]');
    if (!button) return;
    applyFilter(button.dataset.mapFilter);
  });

  overlay.addEventListener('click', (event) => {
    const marker = event.target.closest('[data-point-id]');
    if (!marker) return;
    const point = points.find((item) => item.id === marker.dataset.pointId);
    if (point) showPopover(point);
  });

  frame.addEventListener('click', (event) => {
    if (!event.target.closest('.map-marker') && !event.target.closest('.map-popover')) {
      hidePopover();
    }
  });

  $('[data-map-zoom="in"]')?.addEventListener('click', () => {
    if (!imageAvailable) return;
    zoom = Math.min(maxZoom, zoom + 1);
    updateZoomButtons();
    loadImage();
    renderMarkers();
    hidePopover();
  });

  $('[data-map-zoom="out"]')?.addEventListener('click', () => {
    if (!imageAvailable) return;
    zoom = Math.max(minZoom, zoom - 1);
    updateZoomButtons();
    loadImage();
    renderMarkers();
    hidePopover();
  });

  if (image) {
    const onLoaded = () => {
      imageFailed = false;
      image.style.opacity = '';
      image.classList.add('is-loaded');
      if (warningNode) warningNode.textContent = '';
      renderMarkers();
    };
    const onError = () => {
      imageFailed = true;
      image.classList.add('is-loaded');
      image.style.opacity = '0';
      if (warningNode) warningNode.textContent = '底图暂不可用';
      setFallbackCopy('底图暂时未加载', '景点标记仍可查看，稍后再试');
      $$('.map-zoom-controls button').forEach((button) => {
        button.disabled = true;
      });
      renderMarkers();
    };
    image.addEventListener('load', onLoaded);
    image.addEventListener('error', onError);
    if (image.complete && image.naturalWidth > 0) onLoaded();
    else if (image.complete && image.naturalWidth === 0) onError();
  } else if (warningNode) {
    warningNode.textContent = imageAvailable ? '底图加载中' : '示意模式';
  }

  if (imageAvailable && !image) loadImage();

  window.addEventListener(
    'roam:day-change',
    (event) => {
      const day = Number(event.detail?.day);
      if (!day) return;
      if (points.some((point) => Number(point.day) === day)) {
        applyFilter(day, { silent: true });
      }
    },
    { signal },
  );

  window.addEventListener(
    'roam:focus-point',
    (event) => {
      const point = points.find((item) => item.id === event.detail?.pointId);
      if (!point) return;
      if (filter !== 'all' && Number(filter) !== Number(point.day)) {
        filter = String(point.day);
        renderFilters();
      }
      renderMarkers();
      showPopover(point);
      if (imageFailed) {
        // 底图失败不影响标记与地点卡片。
      }
    },
    { signal },
  );

  renderFilters();
  renderMarkers();
  updateZoomButtons();
  if (warningNode && !imageAvailable) warningNode.textContent = '示意模式';
}

function bindWeather(plan) {
  const strip = $('#weatherStrip');
  const detailRoot = $('#weatherDetail');
  if (!strip || !detailRoot) return;
  const days = Array.isArray(plan.weather?.days) ? plan.weather.days : [];
  if (!days.length) return;

  const sourceLabel = weatherSourceLabel(plan.weather);

  const select = (index) => {
    const day = days[index];
    if (!day) return;
    $$('[data-weather-day]', strip).forEach((button) => {
      const active = Number(button.dataset.weatherDay) === index;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    detailRoot.innerHTML = weatherDetailMarkup(day, sourceLabel);
  };

  strip.addEventListener('click', (event) => {
    const button = event.target.closest('[data-weather-day]');
    if (!button) return;
    select(Number(button.dataset.weatherDay));
  });
}

export function renderResult(plan) {
  const hero = plan.hero || {};
  const rules = new AbortController();

  document.title = `${plan.trip.title} · 漫游志 ROAMLY`;
  $('#resultBreadcrumbCity').textContent = plan.destination.displayName;
  $('#resultBreadcrumbDates').textContent = `${formatDateRange(
    plan.trip.startDate,
    plan.trip.endDate,
  )} · ${durationLabel(plan.trip.days, plan.trip.nights)}`;

  const modeBadge = $('#resultModeBadge');
  const mode = plan.meta?.mode || 'demo';
  const modeLabel =
    mode === 'ai' ? 'AI 实时定制' : mode === 'fallback' ? '基础规划' : '演示预览';
  modeBadge.textContent = modeLabel;
  modeBadge.classList.toggle('is-demo', mode === 'demo');
  modeBadge.classList.toggle('is-fallback', mode === 'fallback');
  modeBadge.title = (plan.meta?.warnings || []).join('\n');

  $('#briefTitle').textContent = plan.trip.title;
  $('#briefSummary').textContent = plan.trip.summary;
  $('#briefTagline').textContent = plan.trip.tagline || plan.destination.tagline;
  $('#briefStamp').textContent = `${plan.trip.days} DAYS · ${plan.trip.nights} NIGHTS`;
  $('#factDates').textContent = `${formatDateRange(plan.trip.startDate, plan.trip.endDate)} · ${
    plan.trip.days
  }天${plan.trip.nights}晚`;
  $('#factBudget').textContent = `${formatMoney(plan.budget.total)} · 人均 ${formatMoney(
    plan.budget.perPerson,
  )}`;
  $('#factTravelers').textContent = `${plan.request.travelers} 人`;
  $('#factPace').textContent = plan.request.paceLabel;

  const briefImage = $('#briefImage');
  const photoCredit = $('#photoCredit');
  const heroUrl = safeHttpUrl(hero.url);
  if (briefImage) {
    briefImage.onerror = () => {
      briefImage.onerror = null;
      briefImage.src = '/assets/hero-landscape.svg';
      if (photoCredit) photoCredit.hidden = true;
    };
    briefImage.src = heroUrl || '/assets/hero-landscape.svg';
    briefImage.alt = hero.alt
      ? `${plan.destination.displayName} · ${hero.alt}`
      : `${plan.destination.displayName}目的地风景`;
  }
  if (photoCredit) {
    if (heroUrl) {
      photoCredit.hidden = false;
      photoCredit.href = hero.photoUrl || hero.authorUrl || 'https://unsplash.com';
      photoCredit.textContent = `Photo by ${hero.author || 'Unsplash'} / Unsplash`;
      photoCredit.title = `${hero.author || 'Unsplash'} on Unsplash`;
    } else {
      photoCredit.hidden = true;
    }
  }

  const footerMeta = [
    'ROAMLY',
    `v${plan.version || '0.1.2'}`,
    plan.weather?.source ? `天气 · ${sourceShortLabel(plan.weather.source)}` : '',
    plan.map?.imageAvailable ? '地图 · 高德' : '地图 · 示意',
  ]
    .filter(Boolean)
    .join(' · ');
  $('#resultFooterMeta').textContent = footerMeta;

  const desk = $('#desk');
  desk.classList.remove('windows-ready');
  desk.dataset.planId = plan.id || '';
  desk.innerHTML = [
    renderBudgetWindow(plan),
    renderItineraryWindow(plan),
    renderMapWindow(plan),
    renderWeatherWindow(plan),
    renderTipsWindow(plan),
  ].join('');

  bindItinerary(plan);
  bindMap(plan, rules.signal);
  bindWeather(plan);

  const tipsImage = $('.tips-media img');
  if (tipsImage) {
    tipsImage.addEventListener(
      'error',
      () => {
        tipsImage.src = '/assets/hero-landscape.svg';
      },
      { once: true },
    );
  }

  return () => rules.abort();
}
