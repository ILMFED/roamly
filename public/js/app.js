/**
 * 漫游志 ROAMLY — 应用入口
 * version: 0.1.2
 */

import { fetchServiceStatus, isAbortError, streamPlan } from './api.js?v=0.1.2';
import { renderResult } from './render.js?v=0.1.2';
import { WindowManager } from './windows.js?v=0.1.2';
import { exportJson, exportMarkdown, exportPdf } from './export.js?v=0.1.2';
import {
  $,
  $$,
  addDays,
  diffDays,
  formatDateRange,
  formatMoney,
  todayISO,
  toast,
} from './utils.js?v=0.1.2';

const PACE_SHORT = {
  relaxed: '松弛',
  balanced: '适中',
  packed: '紧凑',
};

const state = {
  status: null,
  statusAbort: null,
  plan: null,
  controller: null,
  lastPayload: null,
  resultCleanup: null,
  windowManager: null,
  elapsedTimer: null,
  startedAt: 0,
  travelers: 2,
};

let els = {};

function cacheElements() {
  els = {
    landing: $('#landingView'),
    planning: $('#planningView'),
    result: $('#resultView'),
    form: $('#planForm'),
    formErrorBanner: $('#formErrorBanner'),
    planButton: $('#planButton'),
    destination: $('#destination'),
    startDate: $('#startDate'),
    endDate: $('#endDate'),
    budget: $('#budget'),
    dateSummary: $('#dateSummary span'),
    perPersonHint: $('#perPersonHint'),
    travelerValue: $('#travelerValue'),
    travelerMinus: $('#travelerMinus'),
    travelerPlus: $('#travelerPlus'),
    statusButton: $('#statusButton'),
    statusText: $('#statusText'),
    formModeLabel: $('#formModeLabel'),
    formModeText: $('#formModeText'),
    configDialog: $('#configDialog'),
    configLink: $('#configLink'),
    planningCity: $('#planningCity'),
    planningDetail: $('#planningDetail'),
    progressFill: $('#progressFill'),
    progressPercent: $('#progressPercent'),
    progressStage: $('#progressStage'),
    progressTrack: $('#progressTrack'),
    progressElapsed: $('#progressElapsed'),
    planningError: $('#planningError'),
    planningErrorMessage: $('#planningErrorMessage'),
    passCode: $('#passCode'),
    passCity: $('#passCity'),
    passCityShort: $('#passCityShort'),
    passDates: $('#passDates'),
    passTravelers: $('#passTravelers'),
    passBudget: $('#passBudget'),
    passPace: $('#passPace'),
    exportMenu: $('#exportMenu'),
    layoutSavedHint: $('#layoutSavedHint'),
  };
}

function setView(name) {
  els.landing.hidden = name !== 'landing';
  els.planning.hidden = name !== 'planning';
  els.result.hidden = name !== 'result';
  document.body.dataset.view = name;
  if (name === 'landing') {
    els.landing.scrollLeft = 0;
    els.planning.scrollLeft = 0;
  }
}

function scrollTop() {
  window.scrollTo({ top: 0, behavior: 'auto' });
}

function defaultDates() {
  const start = addDays(todayISO(), 7);
  const end = addDays(start, 3);
  els.startDate.value = start;
  els.endDate.value = end;
  els.startDate.min = todayISO();
  els.endDate.min = start;
  els.startDate.max = addDays(todayISO(), 365);
  els.endDate.max = addDays(todayISO(), 375);
}

function currentDays() {
  const start = els.startDate.value;
  const end = els.endDate.value;
  if (!start || !end) return 0;
  return diffDays(start, end) + 1;
}

function updateDateSummary() {
  const start = els.startDate.value;
  const end = els.endDate.value;
  if (!start || !end || !els.startDate.checkValidity() || !els.endDate.checkValidity()) {
    els.dateSummary.textContent = '选择日期后，这里会显示行程长度';
    return;
  }
  const days = currentDays();
  if (days < 1) {
    els.dateSummary.textContent = '返回日期需要晚于出发日期';
    return;
  }
  if (days > 10) {
    els.dateSummary.textContent = `${days} 天 · 单次最多规划 10 天`;
    return;
  }
  els.dateSummary.textContent =
    days === 1 ? '1 天 · 当日往返' : `${days} 天 ${days - 1} 晚`;
}

function updateBudgetHints() {
  const budget = Number.parseInt(els.budget.value, 10) || 0;
  const perPerson = Math.round(budget / Math.max(1, state.travelers));
  els.perPersonHint.textContent = budget ? `人均 ${formatMoney(perPerson)}` : '人均 —';
  els.travelerValue.textContent = String(state.travelers);
  els.travelerMinus.disabled = state.travelers <= 1;
  els.travelerPlus.disabled = state.travelers >= 10;

  $$('[data-budget]').forEach((button) => {
    button.classList.toggle('is-selected', Number(button.dataset.budget) === budget);
  });
}

function setTravelers(value) {
  state.travelers = Math.max(1, Math.min(10, Number(value) || 1));
  updateBudgetHints();
}

function clearFieldError(field) {
  if (!field) return;
  const wrapper = document.querySelector(`.form-field[data-field="${field}"]`);
  if (!wrapper) return;
  wrapper.classList.remove('has-error');
  const node = wrapper.querySelector('.inline-error');
  if (node) node.textContent = '';
}

function clearFormErrors() {
  $$('.form-field.has-error').forEach((field) => field.classList.remove('has-error'));
  $$('.inline-error').forEach((node) => {
    node.textContent = '';
  });
  els.formErrorBanner.hidden = true;
  els.formErrorBanner.textContent = '';
}

function markFieldError(field, message) {
  const wrapper = document.querySelector(`.form-field[data-field="${field}"]`);
  if (!wrapper) return;
  wrapper.classList.add('has-error');
  const node = wrapper.querySelector('.inline-error');
  if (node) node.textContent = message;
}

function getFormData() {
  return {
    destination: els.destination.value.trim(),
    startDate: els.startDate.value,
    endDate: els.endDate.value,
    budget: Number.parseInt(els.budget.value, 10),
    travelers: state.travelers,
    transport: document.querySelector('input[name="transport"]:checked')?.value || 'highspeed',
    stay: document.querySelector('input[name="stay"]:checked')?.value || 'boutique',
    pace: document.querySelector('input[name="pace"]:checked')?.value || 'balanced',
    interests: $$('input[name="interests"]:checked').map((input) => input.value),
  };
}

function validateForm(data) {
  const errors = {};
  if (!data.destination) errors.destination = '请填写想去的城市';
  else if (data.destination.length > 40) errors.destination = '目的地名称请控制在 40 个字符以内';

  if (!data.startDate) errors.startDate = '请选择出发日期';
  if (!data.endDate) errors.endDate = '请选择返回日期';

  if (data.startDate && data.endDate) {
    if (data.startDate < todayISO()) {
      errors.startDate = '出发日期不能早于今天';
    }
    const days = diffDays(data.startDate, data.endDate) + 1;
    if (days < 1) {
      errors.endDate = '返回日期不能早于出发日期';
    } else if (days > 10) {
      errors.endDate = '单次规划最多支持 10 天';
    }
  }

  if (!Number.isFinite(data.budget) || data.budget < 500) {
    errors.budget = '总预算至少为 ¥500';
  } else if (data.budget > 500_000) {
    errors.budget = '总预算请控制在 ¥500,000 以内';
  }

  if (data.travelers < 1 || data.travelers > 10) {
    errors.travelers = '同行人数需在 1–10 人之间';
  }

  return errors;
}

function showFormErrors(errors) {
  clearFormErrors();
  const entries = Object.entries(errors);
  if (!entries.length) return false;

  entries.forEach(([field, message]) => markFieldError(field, message));
  els.formErrorBanner.hidden = false;
  els.formErrorBanner.textContent = '还有几项信息需要确认，检查一下标红的字段。';

  const order = ['destination', 'startDate', 'endDate', 'budget', 'travelers'];
  const first = order.find((field) => errors[field]);
  const wrapper = first
    ? document.querySelector(`.form-field[data-field="${first}"]`)
    : null;
  const focusTarget =
    wrapper?.querySelector('input, button') || (first === 'travelers' ? els.travelerMinus : null);
  wrapper?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  window.setTimeout(() => focusTarget?.focus({ preventScroll: true }), 260);
  return true;
}

/* ------------------------------- 状态 ------------------------------- */

function setFormMode(text, mode = '') {
  els.formModeText.textContent = text;
  els.formModeLabel.classList.remove('is-ready', 'is-demo');
  if (mode) els.formModeLabel.classList.add(mode);
}

function renderServiceStatus(status) {
  const rows = {
    llm: status?.capabilities?.llm,
    map: status?.capabilities?.map,
    photo: status?.capabilities?.photo,
  };

  Object.entries(rows).forEach(([key, configured]) => {
    const row = document.querySelector(`[data-service-row="${key}"] .service-status`);
    if (!row) return;
    row.classList.remove('is-ready', 'is-missing');
    if (status === null) {
      row.textContent = '待连接';
    } else if (configured) {
      row.textContent = '已就绪';
      row.classList.add('is-ready');
    } else {
      row.textContent = '未配置';
      row.classList.add('is-missing');
    }
  });
}

function applyStatus(status) {
  state.status = status;
  const caps = status?.capabilities;
  if (!caps) return;

  const allReady = caps.llm && caps.map && caps.photo;
  const partial = caps.llm && (!caps.map || !caps.photo);

  els.statusButton.classList.remove('is-checking', 'is-ready', 'is-partial', 'is-demo');

  if (allReady) {
    els.statusText.textContent = '实时服务已就绪';
    els.statusButton.classList.add('is-ready');
    setFormMode('实时服务已就绪', 'is-ready');
  } else if (partial) {
    els.statusText.textContent = '部分服务未配置';
    els.statusButton.classList.add('is-partial');
    setFormMode('部分实时服务未配置');
  } else if (caps.map && !caps.llm) {
    els.statusText.textContent = '基础模式';
    els.statusButton.classList.add('is-demo');
    setFormMode('基础模式 · AI 尚未配置', 'is-demo');
  } else {
    els.statusText.textContent = '演示模式';
    els.statusButton.classList.add('is-demo');
    setFormMode('演示模式 · 配置密钥启用 AI', 'is-demo');
  }

  els.statusButton.title = [
    `AI 行程：${caps.llm ? '已配置' : '未配置'}`,
    `高德地图：${caps.map ? '已配置' : '未配置'}`,
    `Unsplash：${caps.photo ? '已配置' : '未配置'}`,
  ].join(' · ');

  renderServiceStatus(status);
}

function applyStatusFailure() {
  state.status = null;
  els.statusButton.classList.remove('is-checking', 'is-ready', 'is-partial');
  els.statusButton.classList.add('is-demo');
  els.statusText.textContent = '后端未连接';
  els.statusButton.title = '无法连接 /api/status，请确认服务是否已启动';
  setFormMode('后端未连接，请先启动服务', 'is-demo');
  renderServiceStatus(null);
}

async function refreshStatus() {
  state.statusAbort?.abort();
  const controller = new AbortController();
  state.statusAbort = controller;
  try {
    const data = await fetchServiceStatus(controller.signal);
    applyStatus(data);
  } catch (error) {
    if (!isAbortError(error)) applyStatusFailure();
  } finally {
    if (state.statusAbort === controller) state.statusAbort = null;
  }
}

function openConfig() {
  if (!els.configDialog.open) els.configDialog.showModal();
  refreshStatus();
}

function closeConfig() {
  if (els.configDialog.open) els.configDialog.close();
}

/* ------------------------------- 规划流程 ------------------------------- */

function stopElapsedTimer() {
  if (state.elapsedTimer) {
    window.clearInterval(state.elapsedTimer);
    state.elapsedTimer = null;
  }
}

function startElapsedTimer() {
  stopElapsedTimer();
  state.startedAt = Date.now();
  els.progressElapsed.textContent = '刚刚开始';
  state.elapsedTimer = window.setInterval(() => {
    const seconds = Math.max(1, Math.round((Date.now() - state.startedAt) / 1000));
    if (seconds < 60) {
      els.progressElapsed.textContent = `${seconds} 秒`;
    } else {
      const minutes = Math.floor(seconds / 60);
      const remain = seconds % 60;
      els.progressElapsed.textContent = `${minutes} 分 ${remain} 秒`;
    }
  }, 500);
}

function setProgress(value, stage, detail = '') {
  const percent = Math.max(0, Math.min(100, Math.round(Number(value) || 0)));
  els.progressFill.style.width = `${percent}%`;
  els.progressPercent.textContent = `${percent}%`;
  els.progressTrack.setAttribute('aria-valuenow', String(percent));
  if (stage) els.progressStage.textContent = stage;
  if (detail) els.planningDetail.textContent = detail;

  const thresholds = [5, 24, 52, 91];
  const activeIndex = thresholds.reduce(
    (found, threshold, index) => (percent >= threshold ? index : found),
    -1,
  );

  $$('.planning-steps li').forEach((item, index) => {
    const isDone = percent >= 100 || (thresholds[index + 1] && percent >= thresholds[index + 1]);
    const isActive = !isDone && index === activeIndex;
    item.classList.toggle('is-done', Boolean(isDone));
    item.classList.toggle('is-active', Boolean(isActive));
  });
}

function preparePlanningView(payload) {
  const days = diffDays(payload.startDate, payload.endDate) + 1;
  const nights = Math.max(0, days - 1);
  const code = String(Math.floor(Math.random() * 900) + 100);

  els.planningCity.textContent = payload.destination;
  els.planningDetail.textContent = '先读一遍你的旅行偏好，再去找合适的景点和天气。';
  els.passCode.textContent = `NO. ${code}`;
  els.passCity.textContent = payload.destination;
  els.passCityShort.textContent = payload.destination;
  els.passDates.textContent = `${formatDateRange(payload.startDate, payload.endDate)} · ${days}天${nights}晚`;
  els.passTravelers.textContent = `${payload.travelers} 人`;
  els.passBudget.textContent = formatMoney(payload.budget);
  els.passPace.textContent = PACE_SHORT[payload.pace] || '适中';
  els.progressElapsed.textContent = '刚刚开始';
  els.planningError.hidden = true;
  els.planning.classList.remove('has-error');
  els.progressPercent.textContent = '0%';
  els.progressFill.style.width = '0%';
  els.progressTrack.setAttribute('aria-valuenow', '0');
  els.progressStage.textContent = '正在读取旅行简报';
  setProgress(3, '正在读取旅行简报', '把目的地、日期和预算整理成一份清楚的旅行请求。');
  setView('planning');
  scrollTop();
  startElapsedTimer();
  document.title = `正在规划 ${payload.destination} · 漫游志`;
}

function showPlanningError(error) {
  stopElapsedTimer();
  els.planning.classList.add('has-error');
  els.planningError.hidden = false;
  els.planningErrorMessage.textContent =
    error?.message || '规划过程中遇到一点问题，请稍后重试。';
  els.progressStage.textContent = '规划暂停了一下';
  els.progressElapsed.textContent = '已暂停';
  if (Number(els.progressPercent.textContent.replace('%', '')) >= 99) {
    els.progressPercent.textContent = '99%';
    els.progressFill.style.width = '99%';
  }
}

async function runPlanning(payload) {
  if (state.controller) return;
  const controller = new AbortController();
  state.controller = controller;
  state.lastPayload = payload;
  preparePlanningView(payload);

  let plan = null;
  const startedAt = Date.now();
  const minimumDuration = new Promise((resolve) => window.setTimeout(resolve, 1800));

  try {
    const result = await streamPlan(payload, {
      signal: controller.signal,
      onProgress: (event) => setProgress(event.progress, event.stage, event.detail),
      onComplete: (completedPlan) => {
        plan = completedPlan;
        setProgress(100, '规划完成', '正在把旅行手账铺开。');
      },
    });

    plan = plan || result;
    const remaining = Math.max(0, 1800 - (Date.now() - startedAt));
    await Promise.all([minimumDuration, remaining ? new Promise((resolve) => window.setTimeout(resolve, remaining)) : Promise.resolve()]);

    if (controller.signal.aborted) return;
    if (!plan) throw new Error('没有拿到完整的行程，请再试一次。');
    await showResult(plan);
  } catch (error) {
    if (controller.signal.aborted || isAbortError(error)) return;
    showPlanningError(error);
  } finally {
    stopElapsedTimer();
    if (state.controller === controller) state.controller = null;
  }
}

async function showResult(plan) {
  stopElapsedTimer();
  state.plan = plan;

  state.resultCleanup?.();
  state.resultCleanup = null;
  state.windowManager?.destroy();
  state.windowManager = null;

  els.planning.hidden = true;
  els.landing.hidden = true;
  els.result.hidden = false;
  els.result.style.visibility = 'hidden';
  document.body.dataset.view = 'result';
  scrollTop();

  try {
    state.resultCleanup = renderResult(plan);
  } catch (error) {
    console.error('[roamly] result render failed:', error);
    state.resultCleanup = null;
    els.result.hidden = true;
    els.result.style.visibility = '';
    els.planning.hidden = false;
    document.body.dataset.view = 'planning';
    showPlanningError(new Error('行程已经生成，但结果页渲染遇到问题。请再试一次。'));
    return;
  }

  try {
    state.windowManager = new WindowManager($('#desk'), {
      onSave: () => {
        els.layoutSavedHint.textContent = '布局已自动保存';
        window.setTimeout(() => {
          els.layoutSavedHint.textContent = '布局会自动保存';
        }, 1800);
      },
    }).init();
  } catch (error) {
    console.error('[roamly] window layout failed:', error);
    $('#desk')?.classList.add('windows-ready');
  }

  els.result.style.visibility = '';
  scrollTop();

  if (plan.meta?.mode === 'fallback') {
    toast('AI 这次没有完成规划，已先给你一份基础版行程。', { duration: 5200 });
  } else if (plan.meta?.mode === 'demo') {
    toast('当前是演示模式。在 .env 填好密钥并重启后，可生成实时 AI 行程。', {
      duration: 5600,
    });
  }
}

function returnToLanding({ prefill = false } = {}) {
  state.controller?.abort();
  state.controller = null;
  stopElapsedTimer();
  state.resultCleanup?.();
  state.resultCleanup = null;
  state.windowManager?.destroy();
  state.windowManager = null;

  if (prefill && state.plan?.request) {
    prefillForm(state.plan.request);
  }

  els.planning.classList.remove('has-error');
  els.planningError.hidden = true;
  setView('landing');
  document.title = '漫游志 ROAMLY · AI 旅行规划工作台';
  scrollTop();
}

function prefillForm(request) {
  if (!request) return;
  els.destination.value = request.destination || '';
  els.startDate.value = request.startDate || els.startDate.value;
  els.endDate.value = request.endDate || els.endDate.value;
  els.startDate.min = todayISO();
  els.endDate.min = els.startDate.value;
  els.budget.value = String(request.budget || 8000);
  setTravelers(request.travelers || 1);

  $$('input[name="transport"]').forEach((input) => {
    input.checked = input.value === request.transport;
  });
  $$('input[name="stay"]').forEach((input) => {
    input.checked = input.value === request.stay;
  });
  $$('input[name="pace"]').forEach((input) => {
    input.checked = input.value === request.pace;
  });
  $$('input[name="interests"]').forEach((input) => {
    input.checked = Array.isArray(request.interests) && request.interests.includes(input.value);
  });

  clearFormErrors();
  updateDateSummary();
  updateBudgetHints();
}

/* ------------------------------- 交互绑定 ------------------------------- */

function bindFormInteractions() {
  els.destination.addEventListener('input', () => {
    clearFieldError('destination');
    $$('.city-chips .text-chip').forEach((chip) => chip.classList.remove('is-selected'));
    els.formErrorBanner.hidden = true;
  });

  $$('.city-chips [data-city]').forEach((button) => {
    button.addEventListener('click', () => {
      els.destination.value = button.dataset.city;
      clearFieldError('destination');
      $$('.city-chips .text-chip').forEach((chip) => {
        chip.classList.toggle('is-selected', chip === button);
      });
      els.destination.focus();
      els.formErrorBanner.hidden = true;
    });
  });

  els.startDate.addEventListener('change', () => {
    if (!els.startDate.value) return;
    els.endDate.min = els.startDate.value;
    if (!els.endDate.value || els.endDate.value < els.startDate.value) {
      els.endDate.value = addDays(els.startDate.value, 3);
    }
    clearFieldError('startDate');
    clearFieldError('endDate');
    updateDateSummary();
  });

  els.endDate.addEventListener('change', () => {
    clearFieldError('endDate');
    updateDateSummary();
  });

  els.budget.addEventListener('input', () => {
    clearFieldError('budget');
    updateBudgetHints();
  });

  $$('[data-budget]').forEach((button) => {
    button.addEventListener('click', () => {
      els.budget.value = button.dataset.budget;
      clearFieldError('budget');
      updateBudgetHints();
      els.formErrorBanner.hidden = true;
    });
  });

  els.travelerMinus.addEventListener('click', () => {
    setTravelers(state.travelers - 1);
    clearFieldError('travelers');
  });

  els.travelerPlus.addEventListener('click', () => {
    setTravelers(state.travelers + 1);
    clearFieldError('travelers');
  });

  els.form.addEventListener('input', (event) => {
    const field = event.target.closest('[name]')?.closest('.form-field')?.dataset.field;
    if (field) clearFieldError(field);
    els.formErrorBanner.hidden = true;
  });

  els.form.addEventListener('change', (event) => {
    const field = event.target.closest('[name]')?.closest('.form-field')?.dataset.field;
    if (field) clearFieldError(field);
  });

  els.form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (state.controller) return;

    const data = getFormData();
    const errors = validateForm(data);
    if (showFormErrors(errors)) return;

    clearFormErrors();
    await runPlanning(data);
  });
}

function bindPlanningActions() {
  $('#cancelPlanButton').addEventListener('click', () => {
    const controller = state.controller;
    state.controller = null;
    controller?.abort();
    stopElapsedTimer();
    setView('landing');
    document.title = '漫游志 ROAMLY · AI 旅行规划工作台';
    scrollTop();
    toast('已取消这次规划，需求还在。', { duration: 2600 });
  });

  $('#retryPlanButton').addEventListener('click', () => {
    if (state.controller) return;
    els.planningError.hidden = true;
    els.planning.classList.remove('has-error');
    const data = state.lastPayload || getFormData();
    runPlanning(data);
  });

  $('#editPlanButton').addEventListener('click', () => {
    returnToLanding();
  });
}

function bindResultActions() {
  $('#backHomeButton').addEventListener('click', () => returnToLanding({ prefill: true }));
  $('#replanButton').addEventListener('click', () => returnToLanding({ prefill: true }));

  const resetLayout = () => {
    state.windowManager?.reset();
    toast('窗口已经回到初始布局。', { type: 'success', duration: 2400 });
  };
  $('#resetLayoutButton').addEventListener('click', resetLayout);
  $('#resetLayoutTextButton').addEventListener('click', resetLayout);

  $$('[data-export]').forEach((button) => {
    button.addEventListener('click', async () => {
      if (!state.plan) return;
      if (els.exportMenu?.open) els.exportMenu.open = false;
      const type = button.dataset.export;
      if (type === 'pdf') await exportPdf(state.plan);
      else if (type === 'markdown') exportMarkdown(state.plan);
      else if (type === 'json') exportJson(state.plan);
    });
  });

  document.addEventListener('click', (event) => {
    if (els.exportMenu?.open && !els.exportMenu.contains(event.target)) {
      els.exportMenu.open = false;
    }
  });
}

function bindDialog() {
  els.statusButton.addEventListener('click', openConfig);
  els.configLink.addEventListener('click', openConfig);

  $$('[data-close-dialog]', els.configDialog).forEach((button) => {
    button.addEventListener('click', closeConfig);
  });

  els.configDialog.addEventListener('click', (event) => {
    if (event.target === els.configDialog) closeConfig();
  });

  els.configDialog.addEventListener('close', () => {
    els.statusButton.focus({ preventScroll: true });
  });
}

function init() {
  cacheElements();
  defaultDates();
  updateDateSummary();
  updateBudgetHints();
  setProgress(0, '正在读取旅行简报');

  bindFormInteractions();
  bindPlanningActions();
  bindResultActions();
  bindDialog();

  els.planningError.hidden = true;
  els.formErrorBanner.hidden = true;
  refreshStatus();
}

init();
