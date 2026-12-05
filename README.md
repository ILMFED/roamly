# 漫游志 ROAMLY

> AI 旅行规划工作台 —— 填好目的地、日期和偏好，把预算、行程、地图和天气装订成一本可以随手拖动的旅行手账。

当前版本：**0.1.2**

![漫游志 ROAMLY](public/assets/hero-landscape.svg)

## 这是什么

漫游志是一个本地运行的 Web 应用。你只需要填写目的地、出发日期、预算、同行人数、交通与住宿偏好，后端会：

1. 调用兼容 OpenAI Chat Completions 的大模型，生成结构化行程；
2. 通过高德开放平台补齐景点信息与静态地图；
3. 用 Open-Meteo 查询每日天气；
4. 用 Unsplash 拉取目的地照片；
5. 把结果交给前端，渲染成可拖动、可缩放、可记忆布局的「旅行手账」。

没有配置任何密钥时，应用会自动进入**演示模式**，用内置目的地数据生成一份完整可用的样例行程。

## 功能

- **AI 行程规划**：按距离、节奏和预算安排每天的景点与用餐，进度分阶段实时回传。
- **可拖动工作台**：预算、每日行程、景点地图、天气窗口都能自由拖动/堆叠，布局保存在浏览器本地。
- **预算拆解**：交通、住宿、餐饮、门票、购物等分项估算，并给出人均与每日花费。
- **地图与天气**：高德静态底图加编号标记；Open-Meteo 提供行前每日天气。
- **导出**：一键导出 PDF（浏览器打印）、Markdown 行程单、JSON 结构化数据。
- **演示模式**：无密钥也能完整体验规划流程。
- **移动端适配**：窄屏自动切换为堆叠布局。

## 技术栈

| 层 | 选型 |
| --- | --- |
| 运行时 | Node.js 18.17+（ESM） |
| 后端 | Express 4 + dotenv |
| 前端 | 原生 HTML / CSS / JavaScript，零框架 |
| AI | 任意兼容 OpenAI Chat Completions 的接口 |
| 地图 | 高德开放平台 Web 服务 API |
| 天气 | Open-Meteo（免密钥） |
| 图片 | Unsplash API |

## 快速开始

```bash
# 1. 克隆
git clone https://github.com/ILMFED/roamly.git
cd roamly

# 2. 安装依赖
npm install

# 3. 配置密钥（可选，不配即演示模式）
# Windows: copy .env.example .env
cp .env.example .env

# 4. 启动
npm start
```

打开 [http://localhost:3000](http://localhost:3000)。

开发模式（修改后端自动重启）：

```bash
npm run dev
```

## 配置项

编辑项目根目录的 `.env`（可从 `.env.example` 复制）：

| 变量 | 说明 | 默认值 |
| --- | --- | --- |
| `PORT` | 服务端口 | `3000` |
| `HOST` | 监听地址 | `0.0.0.0` |
| `TRUST_PROXY` | 是否信任反向代理（`1`/`0`） | `1` |
| `LLM_API_KEY` | 大模型 API Key | 空 |
| `LLM_BASE_URL` | OpenAI 兼容接口地址 | `https://api.openai.com/v1` |
| `LLM_MODEL` | 模型名称 | `gpt-4.1-mini` |
| `LLM_TIMEOUT_MS` | 大模型请求超时（毫秒） | `75000` |
| `AMAP_WEB_SERVICE_KEY` | 高德「Web 服务」Key（不是 JS API Key） | 空 |
| `UNSPLASH_ACCESS_KEY` | Unsplash Access Key | 空 |
| `REQUEST_TIMEOUT_MS` | 外部请求超时（毫秒） | `12000` |
| `FORCE_DEMO` | 强制演示模式（`true`/`false`） | `false` |

说明：

- 使用 DeepSeek 时，把 `LLM_BASE_URL` 改为 `https://api.deepseek.com/v1`，并填写对应模型名。
- 密钥只在后端使用，不会出现在浏览器请求或导出文件中。
- 修改密钥后需要重启服务。

## 接口

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `GET` | `/api/health` | 健康检查与版本号 |
| `GET` | `/api/status` | 当前已配置的能力（AI / 地图 / 图库 / 演示模式） |
| `POST` | `/api/plan` | 生成行程，返回 NDJSON 进度流与最终结果 |
| `GET` | `/api/map-image` | 代理高德静态地图（避免前端暴露 Key） |

## 项目结构

```text
roamly/
├─ public/                 # 前端
│  ├─ assets/              # 图标与内置插画
│  ├─ css/styles.css       # 全部样式
│  ├─ js/
│  │  ├─ app.js            # 入口与表单交互
│  │  ├─ api.js            # 接口调用与流式解析
│  │  ├─ render.js         # 结果渲染
│  │  ├─ windows.js        # 可拖动窗口管理
│  │  ├─ export.js         # PDF / Markdown / JSON 导出
│  │  ├─ map-utils.js      # 地图投影与地址生成
│  │  └─ utils.js          # 通用工具
│  └─ index.html
├─ server/
│  ├─ index.js             # Express 入口与路由
│  ├─ env.js               # 环境配置与能力探测
│  ├─ validation.js        # 入参校验
│  ├─ utils.js             # 请求与工具函数
│  ├─ data/destinations.js # 内置目的地数据（演示模式）
│  └─ services/
│     ├─ planner.js        # 规划编排与结果规范化
│     ├─ llm.js            # 大模型调用
│     ├─ amap.js           # 高德景点与地图
│     ├─ weather.js        # Open-Meteo 天气
│     ├─ unsplash.js       # Unsplash 图片
│     ├─ geocoding.js      # 地理编码
│     └─ fallback.js       # 无密钥降级方案
├─ .env.example
├─ package.json
└─ README.md
```

## 部署提示

- 服务默认监听 `0.0.0.0:3000`，同一局域网设备可用 `http://你的局域网IP:3000` 访问。
- Windows 防火墙首次弹窗请允许「专用网络」；不要把 3000 端口直接暴露到公网。
- 生产环境建议放在反向代理之后，并设置 `TRUST_PROXY=1`。
- 前端使用浏览器打印导出 PDF：在打印窗口选择「另存为 PDF」。

## 版本记录

- **0.1.2**：发布到 GitHub；补充 `.gitignore`、`.env.example` 与部署文档。
- **0.1.1**：清理非本地运行所需文件，仅保留应用、依赖、密钥配置与 README。
- **0.1.0**：新增便携部署整合包与启动器；本地运行核心功能。
- **0.0.1**：首个可用版本。

## 免责声明

行程、预算与天气为程序自动生成的参考信息，出行前请核对景点开放时间、预约要求与实时天气。使用大模型、高德地图和 Unsplash 时需遵守各服务商的条款与配额限制。

本项目未附带开源许可证（All rights reserved）。
