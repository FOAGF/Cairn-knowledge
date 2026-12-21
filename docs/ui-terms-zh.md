# Interface terms: English → 简体中文

The Chinese interface (NFR-I18N-2, D-79) uses these words for Cairn's core terms. Every Chinese string follows this list. A new core term is added here before it is used.

**Status: approved by the owner on 2026-10-25.**

## Style

- **Address the user as 你**, not 您: it is a personal app, and 你 is what most modern apps use.
- **Spacing:** a space between Chinese and Latin letters or numbers ("AI 服务商", "逾期 3 天"); no space next to Chinese punctuation.
- **Punctuation:** full-width in Chinese sentences (，。：？！), with “ ” for quotes. Half-width inside numbers, keys and code (`PRX-12`, `10:30`).
- **Buttons are short verbs:** 保存, 取消, 删除, 恢复. "…" stays on an item that opens a dialog (选择文件夹…).
- **Kept in English:** Cairn, the task type Bug, Markdown, LaTeX, AI, token, the names of providers and models (Azure, Claude, DeepSeek, OpenAI, Ollama), and file types (PDF, DOCX).

## Navigation and screens

| English | 中文 | Note |
|---|---|---|
| Home | 首页 | |
| Assistant | 助手 | |
| Knowledge | 知识 | |
| Tasks | 任务 | |
| Categories | 分类 | |
| Glossary | 术语表 | |
| Settings | 设置 | |
| Search (Ctrl+K) | 搜索 | |

## Organising

| English | 中文 | Note |
|---|---|---|
| Category | 分类 | |
| Group | 分组 | |
| Page, knowledge page | 页面, 知识页面 | 页面 alone where it's clear |
| Tag (on pages) | 标签 | |
| Label (on tasks) | 标签 | The same word as a page's tag, everywhere |
| Archive / Archived | 归档 / 已归档 | |
| Draft | 草稿 | |
| Unsaved changes (the pending tab) | 未保存的更改 | |
| Source | 来源 | |
| Mention | 提及 | |
| Linked from | 被引用于 | |
| History / Version | 历史记录 / 版本 | |
| Restore | 恢复 | |
| Select (bulk changes) | 选择 | |

## Tasks

| English | 中文 | Note |
|---|---|---|
| Task / Sub-task / Parent task | 任务 / 子任务 / 父任务 | |
| Task key (PRX-12) | 编号 | |
| Relates to | 关联 | |
| Status | 状态 | |
| To do | 待办 | |
| In progress | 进行中 | |
| Blocked | 受阻 | |
| Done | 已完成 | |
| Won't do | 不处理 | |
| Priority: High / Medium / Low | 优先级：高 / 中 / 低 | |
| Type: Bug / Feature / General | 类型：Bug / 功能 / 常规 | Bug stays English |
| Due date | 截止日期 | |
| Today / Tomorrow | 今天 / 明天 | |
| 3 days overdue | 逾期 3 天 | |
| Comment | 评论 | |
| List / Board | 列表 / 看板 | |
| Show closed | 显示已关闭 | Done and Won't do together are "closed" (已关闭) |
| Working days / Blocked days | 工作日 / 受阻天数 | |

## Knowledge

| English | 中文 | Note |
|---|---|---|
| Edit / Preview | 编辑 / 预览 | |
| Check (a page's check) | 检查 | |
| Checked / Not checked | 已检查 / 未检查 | |
| Check all unchecked pages | 检查所有未检查的页面 | |
| Duplicate check | 重复检查 | |
| Likely the same topic | 可能是同一主题 | |
| Topic | 主题 | Theme is 外观, so 主题 always means topic |
| Suggest groups | 建议分组 | |
| From a file / From a task | 从文件创建 / 从任务创建 | |
| Glossary term / Definition | 术语 / 释义 | |
| Spelling / Grammar | 拼写 / 语法 | |
| Word count | 字数 | |

## Assistant

| English | 中文 | Note |
|---|---|---|
| Conversation | 对话 | |
| Fork (a conversation) | 创建分支；the copy is 分支 | proposed with FR-LLM-AS-16, not yet approved |
| Template | 模板 | |
| Sources (cited) | 来源 | |
| AI provider | AI 服务商 | |
| Model | 模型 | |
| Effort | 推理强度 | |
| Web search | 联网搜索 | |
| Token | token | |

## Settings and data

| English | 中文 | Note |
|---|---|---|
| General (tab) | 常规 | |
| Models & defaults | 模型与默认设置 | |
| Backup & data | 备份与数据 | |
| About | 关于 | |
| Theme: Follow system / Light / Dark | 外观：跟随系统 / 浅色 / 深色 | |
| Language: Follow system | 语言：跟随系统 | The choices are shown in their own language: English, 简体中文 |
| Data folder | 数据文件夹 | |
| Backup / Back up now | 备份 / 立即备份 | |
| Daily / Manual (backup) | 每日 / 手动 | |
| Export / Import | 导出 / 导入 | |
| Knowledge storage | 知识存储 | |
| Cairn's database (internal mode) | Cairn 数据库（内部模式） | |
| A folder of Markdown files (external mode) | Markdown 文件夹（外部模式） | |
| Switch backup | 切换备份 | |
| Development build | 开发版本 | |

## Added during the build (2026-10-25)

Words the translation needed beyond the approved list. They follow the same style.

| English | 中文 | Note |
|---|---|---|
| Ungrouped | 未分组 | |
| Open (tasks not closed) | 未关闭 | |
| Active (in progress + blocked) | 活跃 | Home |
| Properties | 属性 | |
| Linked tasks / Unlink (page ↔ task) | 关联任务 / 取消关联 | |
| Mentioned in / Used in | 被提及于 / 使用位置 | |
| Hints | 提示 | |
| Recent activity / Activity | 最近动态 / 动态 | |
| Updates (on a task) | 进展 | |
| Completion summary | 完成总结 | |
| N selected | 已选 N 项 | |
| Command palette / Actions / Go to | 命令面板 / 操作 / 转到 | |
| Merge / Suggest merge | 合并 / 建议合并 | |
| Section (a `##` heading) / Block (merge screen) | 小节 / 块 | |
| Source info | 来源信息 | |
| Similar pages / Likely duplicate / Related | 相似页面 / 可能重复 / 相关 | |
| Diverse-content check | 多主题检查 | |
| Glossary entry / Scope / Global / Other names | 条目 / 范围 / 全局 / 其他名称 | |
| A glossary entry's description | 释义 | Elsewhere "Description" is 描述 |
| Untitled page / New page (a noun) | 无标题页面 / 新页面 | The button stays 新建页面 |
| Keep mine / Take the disk version | 保留我的 / 采用磁盘版本 | |
| Add to dictionary / Personal dictionary | 添加到词典 / 个人词典 | |
| Spell check / Grammar check | 拼写检查 / 语法检查 | |
| Word-count warning / Large-file warning | 字数提醒 / 大文件提醒 | |
| N words | N 字 | |
| Tree (the knowledge tree) | 目录树 | |
| System trash | 回收站 | |
| Colour / Custom colour | 颜色 / 自定义颜色 | |
| A category's key (DPL, PRT) | 编号前缀 | A task's key is 编号 |
| Accept / Ignore / Undo / Approve / Skip / Confirm / Reject | 接受 / 忽略 / 撤销 / 批准 / 跳过 / 确认 / 拒绝 | |
| Good morning / afternoon / evening | 早上好 / 下午好 / 晚上好 | |
| Provider / Endpoint / API version / API key | 服务商 / 端点 / API 版本 / API 密钥 | |
| Authentication / Sign in / System keychain | 身份验证 / 登录 / 系统密钥库 | |
| OpenAI-compatible / Local model | 兼容 OpenAI / 本地模型 | |
| Deployment name / Model name / A model's label | 部署名称 / 模型名称 / 显示名称 | 显示名称, so 标签 keeps meaning tag or label |
| Request format / Vision / Context size | 请求格式 / 视觉 / 上下文大小 | |
| Test connection / Fetch models / Passed | 测试连接 / 获取模型 / 通过 | |
| Background jobs | 后台作业 | Not 任务, which means Tasks |
| Source budget / History budget | 来源预算 / 对话历史预算 | |
| Search by meaning / Keyword search / The "by meaning" badge | 语义搜索 / 关键词搜索 / 语义匹配 | |
| Search model / Worker / Idle timeout / Minimum relevance | 搜索模型 / 工作进程 / 空闲超时 / 最低相关度 | |
| Search index / Rebuild index / Pieces | 搜索索引 / 重建索引 / 片段 | |
| Internal / External (mode) / Rescan | 内部 / 外部 / 重新扫描 | |
| Open folder / Change folder… / Choose file… | 打开文件夹 / 更改文件夹… / 选择文件… | |
| Logs / Detailed logs / Demo data / Reset | 日志 / 详细日志 / 演示数据 / 重置 | |
| Version / Built / Commit / Database schema | 版本 / 构建时间 / 提交 / 数据库架构 | |
| Not from your notes / General knowledge / From the web | 并非来自你的笔记 / 通用知识 / 来自网络 | The Assistant's answer labels |
| Attach a file / Notifications | 附加文件 / 通知 | |
| e.g. | 例如： | |

## Added for the optional search model (D-82, 2026-10-28)

| English | 中文 | Note |
|---|---|---|
| Not installed / Added (the search model) | 未安装 / 已添加 | |
| Download / Download in the background | 下载 / 在后台下载 | |
| From file… (adding the search model) | 从文件添加… | Not 从文件创建, which makes a page |
| Gemma Terms of Use / I accept | Gemma 使用条款 / 我接受 | |
| This copy of Cairn (a lite package without the model) | 此版本的 Cairn | |
| Dismiss (the one-time Home notice) | 不再提示 | It doesn't show again |
| Dismiss (a failed download or import) | 关闭 | |
| Checking… (the model's files) | 正在检查… | |
