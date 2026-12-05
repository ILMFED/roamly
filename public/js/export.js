/**
 * 漫游志 ROAMLY — 导出 PDF / Markdown / JSON
 * version: 0.1.2
 */

import {
  downloadTextFile,
  escapeHtml,
  formatLongDateRange,
  formatMoney,
  formatShortDate,
  safeHttpUrl,
  slugifyFilename,
  toast,
} from './utils.js?v=0.1.2';
import { buildMapImageUrl, projectCoordinate } from './map-utils.js?v=0.1.2';

function itemTypeLabel(type) {
  return (
    {
      sight: '景点',
      food: '餐饮',
      experience: '体验',
      transport: '交通',
      hotel: '入住',
      free: '自由活动',
    }[type] || '安排'
  );
}

function buildPrintReport(plan) {
  const heroUrl = safeHttpUrl(plan.hero?.url);
  const city = plan.destination.displayName;
  const weatherLabel = plan.weather?.sourceLabel || '天气参考';
  const interests = plan.request.interestLabels?.length
    ? plan.request.interestLabels.join(' · ')
    : '城市漫游';

  const heroHtml = heroUrl
    ? `<img class="print-hero" src="${escapeHtml(heroUrl)}" alt="${escapeHtml(city)}目的地" />
       <p class="print-photo-credit">封面照片：${
         plan.hero?.author ? `Photo by ${escapeHtml(plan.hero.author)} on Unsplash` : 'Unsplash'
       }</p>`
    : '';

  const budgetRows = (plan.budget.breakdown || [])
    .filter((item) => Number(item.amount) > 0)
    .map(
      (item) => `<tr>
        <td>${escapeHtml(item.label)}</td>
        <td>${escapeHtml(formatMoney(item.amount))}</td>
        <td>${Number(item.percent).toFixed(1)}%</td>
      </tr>`,
    )
    .join('');

  const map = plan.map || {};
  const imageAvailable = Boolean(map.imageAvailable && map.center);
  let mapHtml = '';
  if (imageAvailable) {
    const mapUrl = buildMapImageUrl(map.center, map.zoom, '800*500');
    const markers = (map.points || [])
      .map((point) => {
        const projected = projectCoordinate(point.location, map.center, map.zoom, 800, 500);
        if (!projected || !projected.visible) return '';
        return `<span class="print-map-marker" style="left:${projected.x.toFixed(
          2,
        )}%;top:${projected.y.toFixed(2)}%">${point.index}</span>`;
      })
      .join('');
    mapHtml = `
      <section class="print-section">
        <div class="print-section-title">景点地图 <small>PLACES AT A GLANCE</small></div>
        <div class="print-map-wrap">
          <img src="${escapeHtml(mapUrl)}" alt="${escapeHtml(city)}景点地图" />
          ${markers}
        </div>
        <p class="print-map-caption">底图 © 高德地图 · 编号对应行程中的停留点</p>
      </section>`;
  }

  const daysHtml = (plan.itinerary || [])
    .map(
      (day) => `
      <section class="print-day">
        <div class="print-day-head">
          <h3>DAY ${String(day.day).padStart(2, '0')} · ${escapeHtml(day.title)}</h3>
          <span>${escapeHtml(formatShortDate(day.date))} ${escapeHtml(day.weekday)} · ${escapeHtml(
            day.theme || '',
          )}${day.weather ? ` · ${escapeHtml(day.weather.condition)} ${day.weather.high ?? '—'}°` : ''}</span>
        </div>
        <p class="print-day-summary">${escapeHtml(day.summary || '')}</p>
        <div class="print-timeline">
          ${(day.items || [])
            .map(
              (item) => `
              <div class="print-item">
                <span class="print-item-time">${escapeHtml(item.time)}</span>
                <div class="print-item-content">
                  <strong>${escapeHtml(item.name)} <span style="font-weight:400;color:#8a8d82">· ${
                    itemTypeLabel(item.type)
                  }${item.duration ? ` · ${escapeHtml(item.duration)}` : ''}</span></strong>
                  <p>${escapeHtml(item.description || '')}</p>
                  ${item.tip ? `<p>提示：${escapeHtml(item.tip)}</p>` : ''}
                </div>
              </div>`,
            )
            .join('')}
        </div>
      </section>`,
    )
    .join('');

  const weatherRows = (plan.weather?.days || [])
    .map(
      (day) => `<tr>
        <td>${escapeHtml(formatShortDate(day.date))} ${escapeHtml(day.weekday)}</td>
        <td>${escapeHtml(day.condition)}</td>
        <td>${day.high ?? '—'}° / ${day.low ?? '—'}°</td>
        <td>${
          day.precipitationProbability !== null && day.precipitationProbability !== undefined
            ? `${day.precipitationProbability}%`
            : day.precipitationMm
              ? `${day.precipitationMm} mm`
              : '—'
        }</td>
        <td>${escapeHtml(
          { forecast: '预报', historical: '历史同期', estimate: '估算' }[day.source] || '参考',
        )}</td>
      </tr>`,
    )
    .join('');

  const tipsHtml = (plan.tips || [])
    .map(
      (tip) => `<div class="print-tip"><strong>${escapeHtml(tip.title)}</strong><p>${escapeHtml(
        tip.body,
      )}</p></div>`,
    )
    .join('');

  const packing = (plan.packing || [])
    .map((item) => `<li>${escapeHtml(item)}</li>`)
    .join('');

  return `
    <div class="print-cover">
      <div class="print-brand">
        <strong>漫游志</strong>
        <span>ROAMLY · PRIVATE TRIP NOTE</span>
      </div>
      <h1>${escapeHtml(plan.trip.title)}</h1>
      <p class="print-tagline">${escapeHtml(plan.trip.tagline || '')}</p>
      <div class="print-meta">
        <span>${escapeHtml(city)}</span>
        <span>${escapeHtml(formatLongDateRange(plan.trip.startDate, plan.trip.endDate))} · ${
          plan.trip.days
        }天${plan.trip.nights}晚</span>
        <span>${plan.request.travelers} 人同行</span>
        <span>${escapeHtml(plan.request.transportLabel)} · ${escapeHtml(plan.request.stayLabel)}</span>
      </div>
      ${heroHtml}
    </div>

    <section class="print-section">
      <div class="print-section-title">旅行速写 <small>THE BRIEF</small></div>
      <p class="print-intro">${escapeHtml(plan.trip.summary)}</p>
      <div class="print-facts">
        <span><strong>目的地：</strong>${escapeHtml(city)}</span>
        <span><strong>行程：</strong>${plan.trip.days} 天 ${plan.trip.nights} 晚</span>
        <span><strong>人数：</strong>${plan.request.travelers} 人</span>
        <span><strong>节奏：</strong>${escapeHtml(plan.request.paceLabel)}</span>
        <span><strong>兴趣：</strong>${escapeHtml(interests)}</span>
      </div>
    </section>

    <section class="print-section">
      <div class="print-section-title">预算分配 <small>BUDGET</small></div>
      <table class="print-budget-table">
        <thead><tr><th>分类</th><th>金额</th><th>占比</th></tr></thead>
        <tbody>${budgetRows}</tbody>
      </table>
      <div class="print-budget-total">
        <span>预计总花费（${plan.request.travelers} 人）</span>
        <span>${escapeHtml(formatMoney(plan.budget.total))} · 人均 ${escapeHtml(
          formatMoney(plan.budget.perPerson),
        )}</span>
      </div>
      <p class="print-day-summary" style="margin-top:5px">${escapeHtml(
        plan.budget.advice || '',
      )}</p>
    </section>

    ${mapHtml}

    <section class="print-section print-page-break">
      <div class="print-section-title">每日行程 <small>DAY BY DAY</small></div>
      ${daysHtml}
    </section>

    <section class="print-section">
      <div class="print-section-title">每日天气 <small>${escapeHtml(weatherLabel)}</small></div>
      <table class="print-weather-table">
        <thead><tr><th>日期</th><th>天气</th><th>最高 / 最低</th><th>降水</th><th>来源</th></tr></thead>
        <tbody>${weatherRows}</tbody>
      </table>
      <p class="print-day-summary" style="margin-top:5px">${escapeHtml(
        plan.weather?.summary || '',
      )}</p>
    </section>

    <section class="print-section">
      <div class="print-section-title">行前手记 <small>FIELD NOTES</small></div>
      <div class="print-tips">${tipsHtml}</div>
    </section>

    <section class="print-section">
      <div class="print-section-title">打包清单 <small>PACKING</small></div>
      <ul class="print-packing">${packing}</ul>
    </section>

    <div class="print-footer">
      <span>由 漫游志 ROAMLY v${escapeHtml(plan.version || '0.1.2')} 生成 · 行程为智能规划参考，出行前请核对开放时间与预约信息。</span>
      <span>${escapeHtml(city)} · ${plan.trip.days} DAYS</span>
    </div>`;
}

export function populatePrintReport(plan) {
  const root = document.getElementById('printReport');
  if (!root) return null;
  root.innerHTML = buildPrintReport(plan);
  return root;
}

function waitForImages(root, timeout = 2500) {
  const images = [...(root?.querySelectorAll('img') || [])];
  const waits = images.map(
    (image) =>
      new Promise((resolve) => {
        if (image.complete) {
          resolve();
          return;
        }
        image.addEventListener('load', resolve, { once: true });
        image.addEventListener('error', resolve, { once: true });
      }),
  );
  return Promise.race([
    Promise.allSettled(waits),
    new Promise((resolve) => window.setTimeout(resolve, timeout)),
  ]);
}

export async function exportPdf(plan) {
  const root = populatePrintReport(plan);
  if (!root) return;
  toast('正在准备打印版，请在打印窗口选择「另存为 PDF」。', { duration: 2800 });

  const previousTitle = document.title;
  document.title = `${plan.destination.displayName}-${plan.trip.days}天旅行手账`;
  await waitForImages(root);

  let restoreTimer = 0;
  const restore = () => {
    window.clearTimeout(restoreTimer);
    document.title = previousTitle;
  };
  window.addEventListener('afterprint', restore, { once: true });
  restoreTimer = window.setTimeout(restore, 60_000);

  try {
    window.print();
  } catch {
    toast('当前浏览器不支持直接打印，请使用浏览器的打印功能。', { type: 'error' });
    restore();
  }
}

export function exportMarkdown(plan) {
  const lines = [];
  const destination = plan.destination.displayName;
  const tagline = plan.trip.tagline ? `> ${plan.trip.tagline}` : '';
  lines.push(`# ${plan.trip.title}`);
  if (tagline) lines.push('', tagline);
  lines.push(
    '',
    `- 目的地：${destination}`,
    `- 日期：${plan.trip.startDate} 至 ${plan.trip.endDate}（${plan.trip.days}天${plan.trip.nights}晚）`,
    `- 同行：${plan.request.travelers} 人`,
    `- 总预算：${formatMoney(plan.budget.total)}（人均 ${formatMoney(plan.budget.perPerson)}）`,
    `- 交通 / 住宿：${plan.request.transportLabel} / ${plan.request.stayLabel}`,
    '',
    plan.trip.summary,
    '',
    '## 每日行程',
  );

  for (const day of plan.itinerary) {
    lines.push(
      '',
      `### Day ${day.day} · ${day.title}`,
      `${day.date} ${day.weekday} · ${day.theme}${day.weather ? ` · ${day.weather.condition} ${day.weather.high}°/${day.weather.low}°` : ''}`,
      '',
      day.summary,
      '',
    );
    for (const item of day.items) {
      lines.push(
        `- **${item.time} ${item.name}**（${itemTypeLabel(item.type)}${item.duration ? ` · ${item.duration}` : ''}）`,
        `  - ${item.description}`,
      );
      if (item.tip) lines.push(`  - 提示：${item.tip}`);
    }
  }

  lines.push('', '## 预算', '', '| 分类 | 金额 | 占比 |', '| --- | ---: | ---: |');
  for (const item of plan.budget.breakdown.filter((entry) => Number(entry.amount) > 0)) {
    lines.push(`| ${item.label} | ${formatMoney(item.amount)} | ${Number(item.percent).toFixed(1)}% |`);
  }
  lines.push(
    `| **合计** | **${formatMoney(plan.budget.total)}** | 100% |`,
    '',
    plan.budget.advice,
    '',
    '## 每日天气',
    '',
    `数据来源：${plan.weather.sourceLabel || '天气参考'}`,
    '',
    '| 日期 | 天气 | 温度 | 降水 |',
    '| --- | --- | --- | --- |',
  );
  for (const day of plan.weather.days) {
    const precipitation =
      day.precipitationProbability !== null && day.precipitationProbability !== undefined
        ? `${day.precipitationProbability}%`
        : day.precipitationMm
          ? `${day.precipitationMm} mm`
          : '—';
    lines.push(
      `| ${day.date} ${day.weekday} | ${day.condition} | ${day.high}° / ${day.low}° | ${precipitation} |`,
    );
  }

  lines.push('', '## 行前贴士', '');
  for (const tip of plan.tips) {
    lines.push(`### ${tip.title}`, '', tip.body, '');
  }

  lines.push('## 打包清单', '');
  for (const item of plan.packing) lines.push(`- [ ] ${item}`);

  if (plan.hero?.photoUrl) {
    lines.push(
      '',
      `> 封面照片：Photo by ${plan.hero.author || 'Unsplash'} on [Unsplash](${plan.hero.photoUrl})`,
    );
  }

  lines.push(
    '',
    '---',
    `由 漫游志 ROAMLY v${plan.version || '0.1.2'} 生成 · 行程为智能规划参考，出行前请核对开放时间与预约信息。`,
  );

  const filename = `${slugifyFilename(`${destination}-${plan.trip.days}日-旅行手账`)}.md`;
  downloadTextFile(`\uFEFF${lines.join('\n')}`, filename, 'text/markdown;charset=utf-8');
  toast('Markdown 行程单已下载。', { type: 'success' });
}

export function exportJson(plan) {
  const filename = `${slugifyFilename(
    `${plan.destination.displayName}-${plan.trip.days}日-旅行手账`,
  )}.json`;
  downloadTextFile(JSON.stringify(plan, null, 2), filename, 'application/json;charset=utf-8');
  toast('JSON 数据已下载。', { type: 'success' });
}
