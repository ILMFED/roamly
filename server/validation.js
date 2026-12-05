/**
 * 漫游志 ROAMLY — 表单校验与词典
 * version: 0.1.2
 */

import { diffDays, isValidDateString } from './utils.js';

export const TRANSPORT_OPTIONS = {
  highspeed: '高铁 / 动车',
  flight: '飞机',
  drive: '自驾',
  bus: '长途客车',
};

export const STAY_OPTIONS = {
  boutique: '精品酒店',
  homestay: '特色民宿',
  economy: '经济型酒店',
  resort: '度假酒店',
};

export const PACE_OPTIONS = {
  relaxed: '松弛慢游',
  balanced: '张弛适中',
  packed: '充实紧凑',
};

export const INTEREST_OPTIONS = {
  food: '美食',
  culture: '人文历史',
  nature: '自然风光',
  photo: '摄影',
  family: '亲子',
  shopping: '购物',
  nightlife: '夜生活',
  art: '艺术建筑',
};

const MAX_DAYS = 10;

export function validatePlanInput(body = {}) {
  const errors = [];

  const destination = String(body.destination || '').replace(/\s+/g, ' ').trim();
  if (!destination) {
    errors.push({ field: 'destination', message: '请填写想去的城市' });
  } else if (destination.length > 40) {
    errors.push({ field: 'destination', message: '目的地名称请控制在 40 个字符以内' });
  }

  const startDate = String(body.startDate || '');
  const endDate = String(body.endDate || '');
  if (!isValidDateString(startDate)) {
    errors.push({ field: 'startDate', message: '请选择有效的出发日期' });
  }
  if (!isValidDateString(endDate)) {
    errors.push({ field: 'endDate', message: '请选择有效的返回日期' });
  }

  let days = 0;
  if (isValidDateString(startDate) && isValidDateString(endDate)) {
    days = diffDays(startDate, endDate) + 1;
    if (days < 1) {
      errors.push({ field: 'endDate', message: '返回日期不能早于出发日期' });
    } else if (days > MAX_DAYS) {
      errors.push({ field: 'endDate', message: `单次规划最多支持 ${MAX_DAYS} 天` });
    }
  }

  const budget = Number.parseInt(body.budget, 10);
  if (!Number.isFinite(budget) || budget < 500) {
    errors.push({ field: 'budget', message: '总预算至少为 ¥500' });
  } else if (budget > 500_000) {
    errors.push({ field: 'budget', message: '总预算请控制在 ¥500,000 以内' });
  }

  const travelers = Number.parseInt(body.travelers, 10);
  if (!Number.isFinite(travelers) || travelers < 1 || travelers > 10) {
    errors.push({ field: 'travelers', message: '同行人数需在 1–10 人之间' });
  }

  const transport = String(body.transport || 'highspeed');
  if (!TRANSPORT_OPTIONS[transport]) {
    errors.push({ field: 'transport', message: '请选择有效的交通方式' });
  }

  const stay = String(body.stay || 'boutique');
  if (!STAY_OPTIONS[stay]) {
    errors.push({ field: 'stay', message: '请选择有效的住宿偏好' });
  }

  const pace = String(body.pace || 'balanced');
  if (!PACE_OPTIONS[pace]) {
    errors.push({ field: 'pace', message: '请选择有效的行程节奏' });
  }

  const rawInterests = Array.isArray(body.interests) ? body.interests : [];
  const interests = [...new Set(rawInterests.map(String))].filter((item) => INTEREST_OPTIONS[item]);

  return {
    errors,
    value: {
      destination,
      startDate,
      endDate,
      days,
      nights: Math.max(0, days - 1),
      budget: Number.isFinite(budget) ? budget : 0,
      travelers: Number.isFinite(travelers) ? travelers : 1,
      transport,
      stay,
      pace,
      interests,
    },
  };
}

export const CATEGORY_META = {
  transport: { label: '往返交通', icon: 'plane' },
  stay: { label: '住宿', icon: 'bed' },
  food: { label: '餐饮', icon: 'food' },
  activities: { label: '门票与体验', icon: 'ticket' },
  local: { label: '市内交通', icon: 'train' },
  other: { label: '购物与机动', icon: 'shopping' },
};
