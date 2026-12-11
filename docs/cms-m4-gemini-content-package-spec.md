# SONG ISLE — Gemini 结构化内容包 Schema 与多语言发布规范 (CMS M4)

本文档定义供 Gemini 生成、并在 SONG ISLE 管理后台「导入内容包 (`/admin/import`)」中直接使用的 **项目 (`project`)** 与 **笔记 (`article`)** JSON 内容包格式、校验约束、完整性判定规则及发布流程规范。

---

## 1. 总体结构与通用约束

- **编码与体积**：合法 UTF-8 JSON，不含空字符 (`\0`)，总序列化体积不超过 **1 MiB**（`1,048,576` 字节）。
- **版本字段 (`schemaVersion`)**：当前固定为 `"1.0"`（省略时默认按 `"1.0"` 解析）。
- **内容类型 (`kind`)**：必填，仅支持 `"project"` 或 `"article"`。
- **单库多语、共用标识与增量安全**：
  - `slug`、`status`、`sort_order`、封面与外部链接、技术栈、发布日期 / 阅读时长 / 归档年份由中 / 英 / 日三种语言共享，只在顶层维护一次。
  - **新建 vs 增量更新**：新建记录必须提供 `zh.title` 与 `slug`；对已有 `slug` 执行更新时支持稀疏/增量内容包（可省略 `zh` 或仅传入需修改的字段/语言，未提供的字段与同语言内未传入的其他字段均自动保留数据库原值）。可通过可选字段 `mode`（`"auto" | "create" | "update"`）显式声明意图。
  - **显式清空语义**：更新已有记录时，未提供字段或空占位符（`""`、`[]`）不会意外清空数据库原有内容；如需主动清空允许清空的字段，必须显式将该字段传为 `null` 或加入顶层 `"clear_fields": ["cover_image", ...]`。核心主键 `slug`、`zh` 与 `zh.title` 禁止置空。
- **严格白名单字段**：解析器严格拒绝未知顶层或嵌套字段，防止误拼写导致字段静默丢失。

### 通用顶层字段

| 字段 | 类型 | 必填 | 默认值 | 说明与限制 |
| :--- | :--- | :--- | :--- | :--- |
| `schemaVersion` | `string` | 否 | `"1.0"` | 目前仅支持 `"1.0"` |
| `kind` | `"project" \| "article"` | **是** | — | 内容类型 |
| `mode` | `"auto" \| "create" \| "update"` | 否 | `"auto"` | `"auto"` 按 Slug 存在性自动判断；`"create"` / `"update"` 会强校验目标记录是否存在 |
| `clear_fields` | `string[]` | 否 | `[]` | 仅限显式声明需要清空的字段路径（如 `"cover_image"`, `"zh.challenges_solutions"`, `"en.subtitle"`, `"ja"`） |
| `slug` | `string` | **是** | — | 唯一 URL 标识，最长 200 字符；切换语言不改变 Slug |
| `status` | `"draft" \| "published" \| "archived"` | 否 | `"draft"`（更新时保留原值） | 导入保存时可由操作者最终选择存草稿或发布 |
| `sort_order` | `integer` | 否 | `0`（更新时保留原值） | 32 位有符号整数排序权重 |
| `zh` | `object` | 新建必填 / 更新可选 | — | 中文基础内容（新建时 `zh.title` 必填非空；增量更新时可只提供部分中文字段或省略） |
| `en` | `object \| null` | 否 | 保留已有译文 | 英文翻译；部分更新不会覆盖 `en` 内其他已有字段；传 `null` 可清空整门译文 |
| `ja` | `object \| null` | 否 | 保留已有译文 | 日文翻译；部分更新不会覆盖 `ja` 内其他已有字段；传 `null` 可清空整门译文 |

---

## 2. 项目内容包规范 (`kind: "project"`)

### 顶层共享字段

| 字段 | 类型 | 允许值 / 限制 |
| :--- | :--- | :--- |
| `category` | `string` | `"android"` \| `"web"` \| `"ai"` \| `"tools"` \| `"systems"` \| `"opensource"` \| `"notes"`（默认 `"web"`） |
| `year` | `string` | 最长 20 字符（默认当前年份） |
| `featured` | `boolean` | 是否展示为首页精选项目（默认 `false`） |
| `tech_stack` | `string[]` | 最多 100 项，每项最长 100 字符 |
| `github_url` | `string` | 可空；非空时必须为 `http://` 或 `https://` 地址，最长 2048 字符 |
| `live_url` | `string` | 可空；非空时必须为 `http://` 或 `https://` 地址，最长 2048 字符 |
| `cover_image` | `string` | 可空；非空时必须为 `http(s)://` 图片地址或站内绝对路径（如 `/assets/work/...`），最长 2048 字符 |
| `image_theme` | `object` | `{ "bgColor": string(<=100), "accentColor": string(<=100), "type": "mobile" \| "browser" \| "terminal" \| "grid" \| "ai" \| "photo" }` |

### 语言字段 (`zh` / `en` / `ja`)

| 字段 | 类型 | 长度 / 数量上限 | 完整性必需项 |
| :--- | :--- | :--- | :--- |
| `title` | `string` | 200 字符 | **是**（且 `zh.title` 保存必填） |
| `subtitle` | `string` | 500 字符 | **是** |
| `tagline` | `string` | 500 字符 | **是** |
| `category_label` | `string` | 100 字符 | 否（缺省回退中文或主分类标签） |
| `description` | `string` | 10,000 字符 | **是** |
| `overview` | `string` | 50,000 字符 | **是** |
| `features` | `string[]` | 最多 100 项，单项 5,000 字符 | **是**（至少 1 条非空条目） |
| `development_notes` | `string` | 50,000 字符 | **是** |
| `challenges_solutions` | `Array<{ challenge, solution }>` | 最多 100 项；`challenge <= 5,000`，`solution <= 10,000` | 否 |

> 当某一语言（`zh` / `en` / `ja`）上述 **7 个必需项** 全部非空并经数据库写入触发器验证通过，系统才将该语言 `translation_meta[lang].status` 标记为 `complete`。

---

## 3. 笔记内容包规范 (`kind: "article"`)

### 顶层共享字段

| 字段 | 类型 | 允许值 / 限制 |
| :--- | :--- | :--- |
| `category_slug` | `string` | `"tutorial"` \| `"ai"` \| `"tools"` \| `"development"` \| `"notes"`（默认 `"notes"`） |
| `date` | `string` | 最长 40 字符，推荐 `YYYY.MM.DD` |
| `year` | `string` | 最长 20 字符 |
| `read_time` | `string` | 最长 40 字符，如 `"5 min"` |

### 语言字段 (`zh` / `en` / `ja`)

| 字段 | 类型 | 长度 / 数量上限 | 完整性必需项 |
| :--- | :--- | :--- | :--- |
| `title` | `string` | 200 字符 | **是**（且 `zh.title` 保存必填） |
| `subtitle` | `string` | 500 字符 | **是** |
| `category` | `string` | 100 字符 | **是** |
| `tags` | `string[]` | 最多 100 项，单项 100 字符 | **是**（至少 1 个非空标签） |
| `excerpt` | `string` | 5,000 字符 | **是** |
| `content` | `object` | 含 `lead` 与 `sections` | **是**（`lead` 非空且至少 1 个含实质内容的小节） |

#### `content` 内部结构

```json
{
  "lead": "全文导语（最多 50,000 字符）",
  "sections": [
    {
      "heading": "小节标题（可选，最多 500 字符）",
      "body": ["段落 1（最多 50,000 字符）", "段落 2"],
      "quote": "可选引述（最多 50,000 字符）",
      "code": {
        "language": "typescript",
        "filename": "optional.ts",
        "snippet": "代码内容（最多 100,000 字符）"
      },
      "table": {
        "headers": ["列 A", "列 B"],
        "rows": [["值 1", "值 2"]]
      },
      "callout": {
        "type": "note",
        "text": "提示内容（type 仅允许 note / tip / warning）"
      }
    }
  ]
}
```

- 每个 `section` 必须包含 `body: string[]`（即使仅展示 `quote`/`code`/`table`/`callout`，`body` 也应传 `[]`）。
- 最多允许 200 个 `sections`；表格最多 50 列、200 行。

---

## 4. 后台导入与发布规则

1. **先解析预览，不自动写入**：粘贴或上传 `.json` 文件后点击「解析并预览内容包」，系统会执行 JSON 语法、白名单 Schema、字段长度、URL 安全、中英日完整性、Slug 占用状态与页面效果检查。
2. **全字段差异预览、防重复与防误覆盖**：
   - 若数据库中已存在相同 `slug`，导入页会对 **所有实际可能写入的字段** 生成「现有记录更新差异 (Diff)」表格（含项目概览、功能列表、挑战与解决方案、封面、`image_theme` 三项配置、排序与全部中英日译文字段；以及笔记完整正文与小节内标题、段落、引述、代码、表格、提示框），并标注「新增 / 修改 / 显式清空 / 移除 / 保留原值」。
   - **默认锁定保存按钮**：必须主动勾选「确认更新已存在的『...』记录」后才可执行更新，且更新操作直接 `UPDATE` 原记录（保持原 `id` 与 `slug`，保证重复导入同一内容包的幂等性）。
   - 未提供的共享配置、中文字段、英文或日文字段默认均保留数据库原值；显式清空需通过 `clear_fields` 或 `null` 明确表达。
3. **并发更新与失败回滚保护**：分析时记录数据库快照版本（`updated_at` / `translations_updated_at`），保存前二次核对并在更新 SQL 中附带条件检查；若目标记录期间被他人修改或删除，系统立即中止写入并给出「重新拉取最新记录并对比差异」入口，全程完整保留 JSON 输入与现有数据库记录。
4. **发布前检查清单与正文回退提示**：后台编辑器与导入页统一检查 6 项指标——「标题与 Slug」「卡片介绍」「内容结构」「封面及链接（或日期与归档）」「多语言翻译完整性」「安全与字段校验」。其中仅 `zh.title` 与 `slug` 为强阻断必填项；笔记仅翻译英文标题但正文仍使用中文或沿 `ja → en → zh` 回退时，详情页提示条会准确反映正文当前语言状态。

---

## 5. 给 Gemini 的标准生成提示词模板

```text
请根据以下素材生成符合 SONG ISLE CMS M4 规范的 JSON 内容包，并直接输出纯 JSON（不要附加 Markdown 以外的注释）。

要求：
1. 顶层必须包含：schemaVersion: "1.0", kind ("project" 或 "article"), slug, status: "draft", sort_order: 0。
2. 必须完整输出 "zh"、"en"、"ja" 三个语言对象；不要编造不存在的 GitHub 仓库或外部官网链接（如无公开地址请留空字符串 ""）。
3. 日文和英文应使用地道自然的表达，禁止直译腔或保留未翻译占位符；技术术语（如 Kotlin, Jetpack Compose, PostgreSQL, React）保持原文大小写。
4. 若 kind 为 "project"，确保三种语言均包含 title, subtitle, tagline, description, overview, features (>=1条), development_notes。
5. 若 kind 为 "article"，确保三种语言均包含 title, subtitle, category, tags (>=1个), excerpt, content.lead 以及 content.sections（每个 section 的 body 必须为字符串数组）。
```

---

## 6. 标准内容包示例

### 示例 A：项目内容包 (`StillDue`)

```json
{
  "schemaVersion": "1.0",
  "kind": "project",
  "slug": "stilldue",
  "status": "draft",
  "sort_order": 0,
  "featured": true,
  "category": "android",
  "year": "2026",
  "tech_stack": ["Android", "Kotlin", "Jetpack Compose", "Room", "Material 3"],
  "github_url": "",
  "live_url": "https://stilldue.songisle.xyz/",
  "cover_image": "",
  "image_theme": {
    "bgColor": "#1E293B",
    "accentColor": "#38BDF8",
    "type": "mobile"
  },
  "zh": {
    "title": "StillDue",
    "subtitle": "未完成的事，会再提醒你",
    "tagline": "随手记下，到时提醒，让重要的事不再被遗忘",
    "category_label": "Android / Compose",
    "description": "专注于持续提醒与子清单管理的 Android 原生应用，支持快速记录、稍后提醒与重复周期。",
    "overview": "StillDue 是一款以“持续提醒直到完成”为核心的 Android 提醒应用。通过 Today、Later、Done 清晰分区，结合系统分享快速记录与多层级子清单，让重要事项既不被错过，也不过度打扰。",
    "features": [
      "持续提醒：按预设有限间隔再次提醒，直到完成或手动推迟",
      "快速记录：支持通过 Android 系统分享直接保存纯文字与网页链接",
      "子清单与重复提醒：支持每天、每周循环及多步骤任务拆解"
    ],
    "development_notes": "使用 Kotlin、Jetpack Compose 与 Material 3 构建，强调低功耗离线可用与克制的通知节奏。",
    "challenges_solutions": [
      {
        "challenge": "确保重要提醒在系统省电策略下仍尽量准时触达，同时避免无限闹钟打扰。",
        "solution": "结合有限间隔的持续提醒调度与权限引导检查，允许用户按需求选择稍后提醒或一键完成。"
      }
    ]
  },
  "en": {
    "title": "StillDue",
    "subtitle": "Reminders that come back",
    "tagline": "Capture what matters, stay reminded, and get things done",
    "category_label": "Android / Kotlin",
    "description": "A focused Android reminder app featuring persistent alerts, quick capture from share sheets, repeating schedules, and checklists.",
    "overview": "StillDue keeps unfinished tasks from slipping through the cracks. Organized around Today, Later, and Done views, it pairs finite persistent reminders with quick system share capture and checklists.",
    "features": [
      "Persistent reminders: resurfaces at defined intervals until marked done or snoozed",
      "Quick capture: save shared plain text and web links directly from Android Share",
      "Checklists & recurrence: break tasks down into steps and daily or weekly schedules"
    ],
    "development_notes": "Built natively with Kotlin, Jetpack Compose, and Material 3 for offline-first reliability and calm notification pacing.",
    "challenges_solutions": [
      {
        "challenge": "Keeping reminders dependable across OEM battery policies without feeling like an endless alarm.",
        "solution": "Designed finite persistent reminder intervals paired with in-app permission diagnostics and one-tap Snooze/Done actions."
      }
    ]
  },
  "ja": {
    "title": "StillDue",
    "subtitle": "未完了の予定を、もう一度リマインド",
    "tagline": "思いついた瞬間に記録し、やり終えるまでそっと知らせるリマインダー",
    "category_label": "Android / Kotlin",
    "description": "継続リマインド、システム共有からのクイック記録、チェックリスト、繰り返し予定を備えた Android リマインダーアプリ。",
    "overview": "StillDue は「完了するまで忘れない」ことにフォーカスした Android アプリです。Today・Later・Done の 3 つの視点でタスクを整理し、節度ある間隔の再通知とチェックリストで日々の抜け漏れを防ぎます。",
    "features": [
      "継続リマインド：完了またはスヌーズするまで設定した間隔で再通知",
      "クイック記録：Android の共有メニューからテキストやリンクを素早く保存",
      "チェックリスト＆繰り返し：手順の分解と日次・週次の繰り返し予定に対応"
    ],
    "development_notes": "Kotlin、Jetpack Compose、Material 3 で構築し、オフライン中心の安定した動作と落ち着いた通知体験を重視しています。",
    "challenges_solutions": [
      {
        "challenge": "端末の省電力制限下でも通知の確実性を保ちつつ、鳴り続けるアラームのような煩わしさを避けること。",
        "solution": "回数・間隔を制御した継続リマインド設計とアプリ内の権限チェックを組み合わせ、ワンタップでスヌーズ・完了できるようにしました。"
      }
    ]
  }
}
```

### 示例 B：笔记内容包 (`article`)

```json
{
  "schemaVersion": "1.0",
  "kind": "article",
  "slug": "multilingual-cms-workflow",
  "status": "draft",
  "sort_order": 0,
  "date": "2026.12.10",
  "year": "2026",
  "read_time": "4 min",
  "category_slug": "development",
  "zh": {
    "title": "把多语言内容管理放进同一个工作台",
    "subtitle": "用结构化内容包与清晰的状态边界减少重复劳动",
    "category": "工程实践",
    "tags": ["CMS", "多语言", "工作流"],
    "excerpt": "在保留中文主库与既有 URL 结构的前提下，通过 JSONB 扩展与结构化导入让中英日三语发布更可控。",
    "content": {
      "lead": "内容管理最容易出错的地方，往往不是写不出字，而是多种语言和多次修改之间渐渐失去了同步。",
      "sections": [
        {
          "heading": "一、共享骨架，独立表达",
          "body": [
            "封面、Slug、技术栈和发布状态只维护一次；中文、英文、日文的文案在各自独立的区域编写与校验。"
          ],
          "callout": {
            "type": "tip",
            "text": "英文与日文允许作为未完成草稿暂存，但状态标识绝不误报为已完成。"
          }
        }
      ]
    }
  },
  "en": {
    "title": "Bringing Multilingual Publishing into One Calm Workspace",
    "subtitle": "Structured JSON packages and honest translation states without duplicating metadata",
    "category": "Engineering",
    "tags": ["CMS", "i18n", "Workflow"],
    "excerpt": "Extending a Chinese-first CMS with JSONB translations, per-language checks, and preview-first structured imports.",
    "content": {
      "lead": "The hardest part of multilingual publishing is rarely writing copy—it is keeping metadata, links, and translation readiness honest over time.",
      "sections": [
        {
          "heading": "1. Shared Skeleton, Independent Copy",
          "body": [
            "Slugs, covers, tech stacks, and publication states live in one shared place, while Chinese, English, and Japanese prose stay isolated per language tab."
          ],
          "callout": {
            "type": "tip",
            "text": "Partial English or Japanese drafts can be saved safely while remaining clearly flagged as incomplete."
          }
        }
      ]
    }
  },
  "ja": {
    "title": "多言語コンテンツ管理をひとつのワークスペースに",
    "subtitle": "構造化パッケージと正直な翻訳ステータスで重複作業をなくす",
    "category": "エンジニアリング",
    "tags": ["CMS", "多言語", "ワークフロー"],
    "excerpt": "既存の日本語・英語・中国語構成と URL を保ったまま、JSONB 拡張とプレビュー付きインポートで公開フローを整えました。",
    "content": {
      "lead": "多言語サイトの運用で崩れやすいのは文章そのものよりも、メタ情報と翻訳の進捗管理です。",
      "sections": [
        {
          "heading": "1. 共通メタ情報と独立した本文編集",
          "body": [
            "Slug やカバー画像、公開状態は一度だけ管理し、中国語・英語・日本語のテキストはそれぞれのタブで独立して編集・検証します。"
          ],
          "callout": {
            "type": "tip",
            "text": "英語や日本語が未完成でも下書き保存できますが、完了済みとして誤表示されることはありません。"
          }
        }
      ]
    }
  }
}
```
