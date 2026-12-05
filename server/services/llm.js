/**
 * 漫游志 ROAMLY — LLM 行程规划
 * 兼容 OpenAI Chat Completions 风格的接口（OpenAI / DeepSeek / 通义 / Kimi 等）。
 * version: 0.1.2
 */

import { config } from '../env.js';
import { HttpError, cleanOneLine, fetchResponse } from '../utils.js';
import {
  INTEREST_OPTIONS,
  PACE_OPTIONS,
  STAY_OPTIONS,
  TRANSPORT_OPTIONS,
} from '../validation.js';

const SYSTEM_PROMPT = `你是「漫游志 ROAMLY」的资深旅行策划师，擅长把真实的城市信息编排成松弛、可执行、有审美的旅程。
请只输出一个合法 JSON 对象。不要使用 Markdown 代码块，不要添加解释、注释或多余文字。
所有面向用户的文字使用简体中文。不要虚构评分、营业时间或门票价格；不确定的信息用“建议出发前确认”带过。
行程必须尊重真实地理与交通节奏，不把相距很远的景点硬塞在同一天。`;
 
function buildContext(request, destination, pois, weather) {
  const interestLabels = request.interests.map((key) => INTEREST_OPTIONS[key]).filter(Boolean);
  const weatherLines = (weather?.days || []).map(
    (day) =>
      `${day.date} ${day.weekday} ${day.condition} ${day.low ?? '?'}~${day.high ?? '?'}°C 降水${
        day.precipitationProbability ?? '?'
      }%`,
  );

  return {
    旅行请求: {
      目的地: request.destination,
      日期: `${request.startDate} 至 ${request.endDate}`,
      天数: request.days,
      晚数: request.nights,
      同行人数: request.travelers,
      总预算人民币: request.budget,
      往返交通: TRANSPORT_OPTIONS[request.transport],
      住宿偏好: STAY_OPTIONS[request.stay],
      行程节奏: PACE_OPTIONS[request.pace],
      兴趣偏好: interestLabels.length ? interestLabels : ['城市漫游'],
    },
    目的地资料: {
      标准名称: destination?.city || request.destination,
      简介参考: destination?.profile?.intro || '',
    },
    可选真实景点: (pois || []).map((poi) => ({
      poiId: poi.id,
      名称: poi.name,
      类型: poi.category,
      地址: poi.address,
      评分: poi.rating,
    })),
    每日天气: weatherLines,
  };
}

const OUTPUT_SCHEMA = `{
  "tripTitle": "不超过 16 个字，有画面感",
  "tagline": "不超过 20 个字",
  "summary": "80–130 字的行程总览",
  "destinationIntro": "60–100 字的目的地气质描述",
  "budget": {
    "total": 6800,
    "advice": "不超过 50 字的预算建议",
    "breakdown": {
      "transport": 1800,
      "stay": 2300,
      "food": 1200,
      "activities": 700,
      "local": 400,
      "other": 400
    }
  },
  "itinerary": [
    {
      "day": 1,
      "title": "不超过 12 字",
      "theme": "不超过 10 字",
      "summary": "不超过 45 字",
      "items": [
        {
          "time": "09:00",
          "period": "上午",
          "type": "sight",
          "name": "地点或体验名称",
          "poiId": "poi-1 或 null",
          "description": "不超过 45 字，具体、有画面",
          "duration": "2小时",
          "tip": "不超过 30 字的小提示"
        }
      ]
    }
  ],
  "tips": [
    { "title": "不超过 10 字", "body": "不超过 55 字" }
  ],
  "packing": ["8–12 条具体物品"]
}`;

function buildUserPrompt(request, destination, pois, weather) {
  const context = buildContext(request, destination, pois, weather);
  return `请根据下面的旅行请求，生成一份细致但克制的旅行计划。

【旅行请求与资料】
${JSON.stringify(context, null, 2)}

【输出 JSON 结构】
${OUTPUT_SCHEMA}

【硬性规则】
1. itinerary 必须正好有 ${request.days} 个 day，day 从 1 递增；日期由系统补全，不要输出日期。
2. 每天安排 3–4 个 item，时间顺序合理，至少包含一个餐饮 item；不要一天塞入超过 3 个大型景点。
3. 若使用「可选真实景点」中的地点，必须把对应的 poiId 原样填入 item.poiId；没有使用列表中的地点时填 null。绝不能编造 poiId。
4. type 只能是以下之一："sight"（景点）、"food"（餐饮）、"experience"（体验）、"transport"（交通）、"hotel"（入住）、"free"（自由活动）。
5. 尽量把地理位置靠近的地点安排在同一天；考虑到用餐、休息与步行时间，不要做“打卡机器”。
6. budget.total 与 breakdown 中六项金额均以人民币计、覆盖全部同行人；六项之和必须等于 total。预算优先贴近用户给出的总预算；如确实不够，如实压缩选择并在 advice 中说明。
7. 不要输出评分、精确门票价格或营业时间；不确定就用“建议出发前确认”。
8. 文案要具体、有生活感，避免“感受当地文化”“品尝美食”这类空话；描述控制在 45 字以内。
9. tips 输出 4–6 条，packing 输出 8–12 条。必须考虑天气、交通、预约与当地礼仪。
10. 最终只输出 JSON 本身。`;
}

function extractContent(data) {
  const content = data?.choices?.[0]?.message?.content;
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    return content
      .map((part) => (typeof part === 'string' ? part : part?.text || ''))
      .filter(Boolean)
      .join('\n');
  }
  return '';
}

function parsePlanJson(text) {
  let cleaned = String(text || '').trim();
  cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end <= start) {
    throw new HttpError(502, 'AI 返回的内容不是有效的 JSON', 'LLM_BAD_JSON');
  }
  const candidate = cleaned.slice(start, end + 1);

  try {
    return JSON.parse(candidate);
  } catch {
    // 常见小问题：对象/数组末尾多了逗号。再尝试一次温和修复。
    const repaired = candidate.replace(/,\s*([}\]])/g, '$1');
    try {
      return JSON.parse(repaired);
    } catch {
      throw new HttpError(502, 'AI 返回的行程格式无法解析，请重试', 'LLM_BAD_JSON');
    }
  }
}

async function postCompletion(payload, signal) {
  const endpoint = `${config.llm.baseUrl}/chat/completions`;
  const response = await fetchResponse(
    endpoint,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.llm.apiKey}`,
        'Content-Type': 'application/json',
        'User-Agent': 'RoamlyTravelPlanner/0.1.2',
      },
      body: JSON.stringify(payload),
    },
    { timeoutMs: config.llm.timeoutMs, signal },
  );

  const raw = await response.text();
  return { response, raw };
}

export async function generateAiPlan({ request, destination, pois, weather, signal }) {
  if (!config.llm.apiKey) {
    throw new HttpError(503, '尚未配置 LLM API Key', 'LLM_NOT_CONFIGURED');
  }

  const messages = [
    { role: 'system', content: SYSTEM_PROMPT },
    { role: 'user', content: buildUserPrompt(request, destination, pois, weather) },
  ];

  const basePayload = {
    model: config.llm.model,
    messages,
    temperature: 0.65,
    max_tokens: Math.min(8000, 2200 + request.days * 540),
    response_format: { type: 'json_object' },
  };

  let { response, raw } = await postCompletion(basePayload, signal);

  if (!response.ok && response.status === 400) {
    let errorText = raw;
    try {
      errorText = JSON.parse(raw)?.error?.message || raw;
    } catch {
      // raw 已是文本
    }

    if (/response_format|json_object/i.test(String(errorText))) {
      const fallbackPayload = { ...basePayload };
      delete fallbackPayload.response_format;
      ({ response, raw } = await postCompletion(fallbackPayload, signal));
    } else if (/max_tokens|max_completion_tokens/i.test(String(errorText))) {
      const fallbackPayload = { ...basePayload };
      delete fallbackPayload.max_tokens;
      delete fallbackPayload.response_format;
      fallbackPayload.max_completion_tokens = 5000;
      ({ response, raw } = await postCompletion(fallbackPayload, signal));
    }
  }

  if (!response.ok) {
    let message = `AI 服务返回 ${response.status}`;
    try {
      const errorData = JSON.parse(raw);
      const detail = cleanOneLine(errorData?.error?.message, 140);
      if (detail) message = `AI 服务暂时不可用：${detail}`;
    } catch {
      // 保留通用错误
    }
    throw new HttpError(502, message, 'LLM_HTTP_ERROR');
  }

  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new HttpError(502, 'AI 服务返回了无法解析的数据', 'LLM_BAD_RESPONSE');
  }

  const content = extractContent(data);
  if (!content) {
    throw new HttpError(502, 'AI 没有返回行程内容，请稍后重试', 'LLM_EMPTY');
  }

  return parsePlanJson(content);
}
