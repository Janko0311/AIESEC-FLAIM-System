#!/usr/bin/env python3
"""Project Horizon RAG backend — FastAPI + ChromaDB + structured JSON cards."""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any, Dict, List, Optional, Set

import httpx
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from rag_utils import (
    CATEGORIES,
    CORS_ORIGINS,
    GEMINI_API_KEY,
    GEMINI_CHAT_MODEL,
    HF_CHAT_MODEL,
    HF_ROUTER_BASE_URL,
    HF_TOKEN,
    HF_TOKEN_SOURCE,
    IS_OPENROUTER,
    LLM_MAX_TOKENS,
    LLM_TEMPERATURE,
    OPENAI_API_KEY,
    OPENAI_BASE_URL,
    OPENAI_CHAT_MODEL,
    OPENROUTER_HEADERS,
    OPENROUTER_MAX_TOKENS,
    OPENROUTER_REASONING_EFFORT,
    PINNED_PROMPT,
    STARTERS,
    collection_count,
    embed_texts,
    embedding_signature,
    hf_model_candidates,
    openai_model_candidates,
    parse_action_links,
    resolve_llm_provider,
    retrieve_chunks,
)

LLM_PROVIDER = resolve_llm_provider()

app = FastAPI(title="Project Horizon RAG API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS or ["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------------------------------------------------------------------------
# Pydantic schemas
# ---------------------------------------------------------------------------

class ActionLink(BaseModel):
    label: str
    url: str


class CardStep(BaseModel):
    stepNumber: int
    totalSteps: int
    title: str
    summary: str
    calloutBox: str = ""
    actionLinks: List[ActionLink] = Field(default_factory=list)
    nextButtonText: str = ""


class ChatResponse(BaseModel):
    badge: str
    steps: List[CardStep]
    followUpQuestions: List[str] = Field(default_factory=list)


class ChatRequest(BaseModel):
    query: str
    category: Optional[str] = None
    history: List[Dict[str, Any]] = Field(default_factory=list)


# ---------------------------------------------------------------------------
# Link grounding helpers
# ---------------------------------------------------------------------------

LINK_RULES = [
    ("wp_admin", "aiesec.hk/admin", "🔐 AHK WordPress Admin"),
    ("aiesec_hk", "aiesec.hk/", "🌐 AIESEC Hong Kong 网站"),
    ("wp_slides", "docs.google.com/presentation", "🎞️ Basics of WordPress 指南"),
    ("proposal_sheet", "1iuKl6t_", "📊 打开 Google Sheet (切到 FLAIM 页)"),
    ("overview", "1pQZOl3b", "📄 查看 Project Overview"),
    ("submission", "1hf95_s5", "📁 打开 00 | Submission Folder"),
    ("pl_template", "1AKXD-onk", "📈 FLAIM P&L & SOFP Template"),
    ("reimbursement", "1uXS1B-9", "🧾 Reimbursement Master Tracker"),
    ("reporting", "1Cci05fp", "📚 AIESEC Reporting Standards"),
    ("aepp", "1Q3Rdyvj", "📄 AEPP Contract Appendices"),
    ("saf", "1LjnPlnA", "🎓 SAF Funding Guidelines"),
    ("forticlient", "links.fortinet.com", "⬇️ 下载 FortiClient (Mac 版)"),
    ("itsc_pdf", "hsuhk.sharepoint.com", "📄 查看 ITSC 官方 PDF 指引"),
]


def allowed_links_from_chunks(chunks: List[Dict[str, Any]]) -> Dict[str, Dict[str, str]]:
    """Return key -> {label, url} for every exact URL present in retrieved metadata."""
    allowed: Dict[str, Dict[str, str]] = {}
    raw_urls: Dict[str, str] = {}
    for chunk in chunks:
        for link in parse_action_links(chunk.get("metadata", {}).get("action_links")):
            url = str(link.get("url", "")).strip()
            label = str(link.get("label", "")).strip()
            if url.startswith("http"):
                raw_urls[url] = label or url

    for key, pattern, canonical_label in LINK_RULES:
        for url, label in raw_urls.items():
            if pattern in url and key not in allowed:
                allowed[key] = {"label": canonical_label or label, "url": url}
    return allowed


def pick_links(allowed: Dict[str, Dict[str, str]], *keys: str) -> List[Dict[str, str]]:
    links: List[Dict[str, str]] = []
    seen: Set[str] = set()
    for key in keys:
        link = allowed.get(key)
        if link and link["url"] not in seen:
            links.append(dict(link))
            seen.add(link["url"])
    return links


def strip_markdown_links(text: str) -> str:
    return re.sub(r"\[([^\]]+)\]\(([^)]+)\)", r"\1", text)


def extract_sentences(text: str, limit: int = 3) -> str:
    text = strip_markdown_links(text)
    text = re.sub(r"^##\s+.*$", "", text, flags=re.MULTILINE).strip()
    lines = []
    for line in text.splitlines():
        line = line.strip()
        if not line or line.startswith(("- **Category:**", "- **Role_Tags:**", "- **Keywords:**", "- **Action_Links:**")):
            continue
        if line.startswith(("Category:", "Role_Tags:", "Keywords:", "Action_Links:", "Project Horizon — AIESEC in HSUHK 2627 FLAIM", "Section:", "Metadata:")):
            continue
        if line.startswith(("- ", "  - ")) and "](" in line:
            continue
        lines.append(line)
        if len(lines) >= limit + 2:
            break
    joined = " ".join(lines)
    joined = re.sub(r"\s+", " ", joined).strip()
    if len(joined) > 430:
        joined = joined[:427].rstrip() + "..."
    return joined


# ---------------------------------------------------------------------------
# Deterministic local structured-card generator (grounded in retrieved chunks)
# ---------------------------------------------------------------------------

def _step(
    title: str,
    summary: str,
    callout: str = "",
    links: Optional[List[Dict[str, str]]] = None,
    next_text: str = "",
) -> Dict[str, Any]:
    return {
        "title": title,
        "summary": summary,
        "calloutBox": callout,
        "actionLinks": links or [],
        "nextButtonText": next_text,
    }


def _finalize(badge: str, steps: List[Dict[str, Any]], followups: List[str]) -> Dict[str, Any]:
    total = len(steps)
    out_steps = []
    for i, step in enumerate(steps):
        next_text = step.get("nextButtonText", "")
        if i < total - 1 and not next_text:
            next_title = steps[i + 1].get("title", "下一步")
            next_text = f"下一步：{next_title} →"
        if i == total - 1:
            next_text = ""
        out_steps.append(
            {
                "stepNumber": i + 1,
                "totalSteps": total,
                "title": step["title"],
                "summary": step["summary"],
                "calloutBox": step.get("calloutBox", ""),
                "actionLinks": step.get("actionLinks", []),
                "nextButtonText": next_text,
            }
        )
    return {
        "badge": badge,
        "steps": out_steps,
        "followUpQuestions": followups[:4],
    }


def _has(text: str, *words: str) -> bool:
    return any(word in text for word in words)


def build_fallback_answer(
    query: str,
    category: Optional[str],
    chunks: List[Dict[str, Any]],
) -> Dict[str, Any]:
    q = query.lower()
    allowed = allowed_links_from_chunks(chunks)
    proposal = pick_links(allowed, "proposal_sheet")
    overview = pick_links(allowed, "overview")
    submission = pick_links(allowed, "submission")

    # 1. HSUHK Mac VPN tutorial
    if _has(q, "vpn", "forticlient", "sslvpn", "打不开 google", "打不开google", "连不上", "内地"):
        return _finalize(
            "Sylvain & Linda 专属 · HSUHK Mac VPN",
            [
                _step(
                    "下载安装并配置 HSUHK VPN",
                    "先安装 **FortiClient (Mac)**。打开后点 **Configure VPN**，类型选 `SSL-VPN`、名称填 `HSUHK`、Remote Gateway 填 `sslvpn.hsu.edu.hk`、Port 填 `443`；并勾选 **SSO** 与 **external browser SAML** 两个选项后保存。",
                    "**⚠️ 必勾：** `Enable Single Sign On (SSO) for VPN Tunnel` 与 `Use external browser as user-agent for saml user authentication`，填完点蓝色「Save」。",
                    pick_links(allowed, "forticlient", "itsc_pdf", "proposal_sheet"),
                    "下一步：登录恒大账号 →",
                ),
                _step(
                    "登录 M365 并排解连接问题",
                    "回到 FortiClient 选 `HSUHK` 点 **SAML Login**，用恒大邮箱 `xxxxxx@hsu.edu.hk` 和 M365 密码登录；看到 **VPN Connected** 与红色 **Disconnect** 即成功。若报错或一直转圈：开启 `FortiClient`、`fctservctl2`、`fmon2` 的完全磁盘访问权限，macOS 14+ 在「登录项与扩展」启用相关组件，必要时重启 Mac。",
                    "连上后就可以打开 Google Sheet 填表；若仍失败，可查看 ITSC 官方 PDF 指引。",
                    pick_links(allowed, "proposal_sheet", "itsc_pdf"),
                ),
            ],
            ["连上 VPN 后，Proposal Sheet 要填哪一行？", "12月30日之前要交什么？"],
        )

    # 2. Role-specific row assignments
    if _has(q, "henry") and _has(q, "row", "行", "12", "15", "start", "end", "date", "日期", "填什么", "怎么补"):
        return _finalize(
            "Henry 专属 · Internal Lead & EP Tracker",
            [
                _step(
                    "你的地盘在哪里",
                    "你的专属区域在 **Rows 12–15**，对应 Deliverable **Internal Lead & EP Tracker (Google Apps Script)**。",
                    "往下找表里名为 **Internal Lead & EP Tracker (Google Apps Script)** 的 Deliverable，Rows 12–15 就是你的 4 项任务（`idea proposal`、`Agent coding first shot`、`Sign in authentication`、`Codebase refinement`）。",
                    pick_links(allowed, "proposal_sheet", "overview"),
                    "下一步：你需要填什么 →",
                ),
                _step(
                    "你需要填什么",
                    "这 4 项任务目前是 **In Progress**（黄色），但 **Columns E & F（Start Date 和 End Date）现在完全是空的**！请马上用 `DD/MM/YYYY` 格式（例如 `30/12/2026`）填上每项任务的 Start Date 和 End Date。",
                    "**⚠️ 同时记得：** 在 `FLAIM` 标签页填好 **PIC** 与 **Progress**，并检查 Proposal Word Document 是否已在 12/30 23:59 前通过 WhatsApp 发给 Janko。",
                    pick_links(allowed, "proposal_sheet"),
                ),
            ],
            ["Henry 的 Tracker 必做哪几个模块？", "30 Dec 2026 之前到底要交什么？"],
        )

    if _has(q, "henry") and _has(q, "row", "行", "哪几行", "哪一行"):
        return _finalize(
            "Henry 专属 · Internal Lead & EP Tracker",
            [
                _step(
                    "Henry 负责 Rows 12–15",
                    "在 Proposal Sheet 的 **FLAIM** 标签页中，**Rows 12–15** 是 **Internal Lead & EP Tracker (Google Apps Script)** 的 4 项任务：`idea proposal`、`Agent coding first shot`、`Sign in authentication`、`Codebase refinement`。",
                    "这 4 项目前都是 **In Progress（黄色）**，但 Columns E & F 的 Start / End Date 还是空的。",
                    pick_links(allowed, "proposal_sheet"),
                    "下一步：马上补齐什么？ →",
                ),
                _step(
                    "补齐 Start / End Date",
                    "在 **Columns E & F** 用 `DD/MM/YYYY`（如 `30/12/2026`）补上 Start Date 与 End Date，并从下拉菜单选择 PIC / Progress，不要手打。",
                    "**⚠️ 记住：** 30 Dec 2026 23:59 前也要把 Proposal Word Document 经 WhatsApp 发给 Janko，截止后 Google Sheet 会被锁定。",
                    pick_links(allowed, "proposal_sheet", "overview"),
                ),
            ],
            ["Henry 专属：我现在就要把 Tracker 做出来吗？", "整个 Project Horizon 的时间线是怎样的？"],
        )

    if _has(q, "sylvain", "linda") and _has(q, "row", "行", "哪几行", "哪一行", "空", "填什么", "怎么补", "负责"):
        return _finalize(
            "Sylvain & Linda 专属 · Financial Risk Report",
            [
                _step(
                    "你们负责 Rows 20–27",
                    "在 Proposal Sheet 的 **FLAIM** 标签页中，往下滚动到 **Rows 20–27**，对应 Deliverable **Financial Risk Report (As at 30 Nov)**。请记得先在底部切到蓝色的 `FLAIM` 标签页。",
                    "Rows 20–27 目前完全是空的，需要你们马上补齐。",
                    pick_links(allowed, "proposal_sheet"),
                    "下一步：你需要填什么 →",
                ),
                _step(
                    "用 3 步补齐 Rows 20–27",
                    "**⚠️ Rows 20–27 目前完全是空的！** (1) **Column B（Task）** 填具体子任务，例如 data collection、risk analysis、drafting report；(2) **Column C（PIC）** 从下拉菜单分别选 `Sylvain` 和 `Linda`；(3) **Column D（Progress）** 选 `In Progress` / `Pending`，并补上 Start / End Dates（`DD/MM/YYYY`）。",
                    "若在内地打不开 Google 表格，可点下方按钮查看 HSUHK Mac VPN 教程；报告内容需包含 P&L + SOFP、Revenue Maximization 与 Scenario Risk Analysis。",
                    pick_links(allowed, "proposal_sheet", "pl_template", "saf", "aepp"),
                ),
            ],
            ["Financial Risk Report 要包含什么？", "Scenario Risk Analysis 怎么写？"],
        )

    if _has(q, "janko") and _has(q, "row", "行", "哪几行", "哪一行", "填什么"):
        return _finalize(
            "Janko 专属 · AHK Website",
            [
                _step(
                    "你的专属区域在 Rows 4–10",
                    "你的专属区域在 **Rows 4–10**，对应 Deliverable **AHK Website (WordPress - AIESEC in HSUHK)**。",
                    "**Rows 4–6** 的 `prototype`、`REST API JS`、`production build` 已经全部是 **Done**（绿色）；**Row 7** 的 `Send handover package`（Due `26/01/2027`）目前是 **Pending**（红色），需要重点跟进。",
                    pick_links(allowed, "proposal_sheet"),
                    "下一步：你需要填什么 →",
                ),
                _step(
                    "你需要填什么",
                    "打开表格后：(1) **检查 PIC 列** — 确认 Heidi / MC / Linda / Sylvain / Henry 在 Rows 7–10 的 handover & testing 任务里都被正确 tag；(2) **维护 Progress 下拉菜单** — 保持 `In Progress` / `Done` 最新；(3) **更新 Start / End Dates** — 有任何排期变化就用 `DD/MM/YYYY` 同步更新。",
                    "**交稿提醒：** 30 Dec 2026 23:59 前把 Proposal Word Document 经 WhatsApp 发给 Janko（Project Leader），截止后 Google Sheet 会被锁定。",
                    pick_links(allowed, "proposal_sheet", "overview"),
                ),
            ],
            ["Janko 专属：AHK WordPress Website 的进度和待办？", "整个 Project Horizon 的时间线是怎样的？"],
        )

    # 3. Generic Google Sheet fill guide / banner
    if _has(
        q,
        "google 表格是什么",
        "google sheet 是什么",
        "该填哪一行",
        "哪一行",
        "哪几行",
        "填表指南",
        "手把手",
        "这个 google 表格",
        "这个表格是什么",
    ):
        return _finalize(
            "填表指南 · Google Sheet 怎么填",
            [
                _step(
                    "这个 Google Sheet 是什么？",
                    "它是 **[Project Horizon] Project Proposal** 总表，用来向 MC/AHK 汇报项目进度。打开后先切到底部蓝色的 `FLAIM` 标签页（别填到 `oGX` 或 `TM`），里面 **Rows 4–26** 记录三个 Deliverable 的 Task、PIC、Progress、Start Date、End Date。",
                    "**截止时间：** 30 Dec 2026 23:59 HKT 前要填好；**截止后 Google Sheet 会被锁定**。同时还要把 Proposal Word Document 经 WhatsApp 发给 Project Leader (Janko)。",
                    pick_links(allowed, "proposal_sheet", "overview"),
                    "下一步：你是谁、该填哪一行？ →",
                ),
                _step(
                    "你是谁、该填哪一行？",
                    "**Janko（D1 AHK Website）：** Rows 4–10（Rows 4–6 已 Done；Row 7 `Send handover package` Due `26/01/2027` 仍 Pending）。\n**Henry（D2 Internal Lead & EP Tracker）：** Rows 12–15（4 项任务 `idea proposal`、`Agent coding first shot`、`Sign in authentication`、`Codebase refinement`）。\n**Sylvain & Linda（D3 Financial Risk Report）：** Rows 20–27（目前完全是空的）。",
                    "详情以表格内 Deliverable 名称为准；若你只是想了解整体结构，可直接看下方 3 条铁律。",
                    pick_links(allowed, "proposal_sheet"),
                    "下一步：填 FLAIM 页的 3 条铁律 →",
                ),
                _step(
                    "填 FLAIM 页的 3 条铁律",
                    "(1) **切对标签页：** 底部必须选蓝色 `FLAIM`。(2) **善用下拉菜单：** `PIC` 与 `Progress` 列都有预设选项（Done 绿 / In Progress 黄 / Pending 红），直接点选不要手打。(3) **日期格式统一：** 严格用 `DD/MM/YYYY`（例如 `30/12/2026`）。",
                    "Henry 的 Columns E & F 日期仍为空，Sylvain & Linda 的 Rows 20–27 也仍为空，请对应负责人马上补齐。",
                    pick_links(allowed, "proposal_sheet", "overview"),
                ),
            ],
            ["📅 12月30日之前我到底要交什么？怎么交？", "💻 Henry 的 Rows 12–15 要填什么？", "📊 Sylvain & Linda 的 Rows 20–27 要填什么？"],
        )

    # 4. Timeline / milestones
    if _has(q, "时间线", "timeline", "milestone", "里程碑", "整个 project", "整个project", "流程"):
        return _finalize(
            "交稿与死线 · Project Horizon Timeline",
            [
                _step(
                    "前两个里程碑：Release 与 Proposal",
                    "**2026 Dec W3 — Project Release：** 项目向 FLAIM 团队发布，公布 deliverables、PIC 与 workflow。\n**30 Dec 2026 23:59 HKT — Project Proposal Submission：** 填好 Proposal Sheet 的 `FLAIM` 分页（Task、PIC、Start/End Dates），并把 Proposal Word Document 经 **WhatsApp 发给 Janko**；截止后 Sheet 会锁定。",
                    "Proposal 阶段不要偷跑做 Prototype；先把 Word 文档与 timeline 交齐。",
                    pick_links(allowed, "proposal_sheet", "overview"),
                    "下一步：之后还有什么死线？ →",
                ),
                _step(
                    "双周 catch-up 与最终提交",
                    "**2026 Dec W4 – 2027 Feb W2 — Bi-weekly Catch-up with Project Advisor：** 与 **Ms. Heidi Chan (Expansion VP FLAIM)** 双周跟进进度。\n**13 Feb 2027 — Final Deliverables & Presentation Deck Submission：** 把三项最终 deliverables 与 presentation deck 上传到 `00 | Submission Folder`。\n**20–21 Feb 2027 (ICON'27) — Final Project Presentation：** 在 ICON'27 汇报成果。",
                    "最终上传位置是 `00 | Submission Folder`，记得连同 presentation deck 一起上传。",
                    pick_links(allowed, "submission", "proposal_sheet", "overview"),
                ),
            ],
            ["12月30日之前我到底要交什么？怎么交？", "Financial Risk Report 包含哪些内容？"],
        )

    # 5. Deadline / proposal submission
    if _has(
        q,
        "30 dec",
        "30/12",
        "12月30",
        "12/30",
        "deadline",
        "死线",
        "截止",
        "要交什么",
        "怎么交",
        "proposal",
        "提案",
        "交稿",
        "what do i submit",
        "submit",
    ):
        return _finalize(
            "交稿与死线 · Proposal Submission",
            [
                _step(
                    "30 Dec 2026 23:59 前要交两件事",
                    "**截止时间：** `2026年12月30日 23:59 HKT`（逾期 Google Sheet 会被锁定）。\n(1) 在 **[Project Horizon] Project Proposal** 表格的 `FLAIM` 分页填好你负责项目的 **Task Breakdown、PIC、Start Date & End Date**；(2) 撰写一份 **Proposal Word Document**，说明项目结构、执行计划与分工。",
                    "**⚠️ 注意：** 30 Dec 只交 Proposal，不要现在写代码做 Prototype。Project Proposal 的三项要求是 Task Breakdown、Timeline Mapping、HR Allocation。",
                    pick_links(allowed, "proposal_sheet", "overview"),
                    "下一步：怎么交、交给谁？ →",
                ),
                _step(
                    "通过 WhatsApp 发给 Janko",
                    "把完成后的 **Proposal Word Document** 在 **30 Dec 2026 23:59 HKT 前通过 WhatsApp 发给 Project Leader (Janko)**。发送前检查：所有 task 有 PIC 与 Start/End Dates、日期格式为 `DD/MM/YYYY`、Progress 使用下拉菜单、Google Sheet 已切到 `FLAIM` 分页。",
                    "截止后 Google Sheet 会被锁定；之后 Dec W4–Feb W2 会有与 Advisor Ms. Heidi Chan 的双周 catch-up。",
                    pick_links(allowed, "proposal_sheet", "overview"),
                ),
            ],
            ["整个 Project Horizon 的时间线是怎样的？", "Henry 现在需要做 Tracker 吗？"],
        )

    # 6. Henry / Lead & EP Tracker
    if _has(q, "henry", "tracker", "lead & ep", "lead and ep", "apps script", "dashboard", "mandatory", "prototype", "cc progress", "lead tracker", "ep tracker", "隐私", "权限"):
        if _has(q, "现在", "prototype", "做出来", "要写代码", "需要写", "proposal", "要交什么", "需要交", "提案", "do i need", "build now"):
            return _finalize(
                "Henry 专属 · Internal Lead & EP Tracker",
                [
                    _step(
                        "现在不需要做 Prototype！",
                        "**❌ 不需要！千万别现在写代码做 Prototype！** 12/30 只需要交 **Proposal Word Document**（说明你打算怎么设计系统）+ 填好 Proposal Sheet 的 **FLAIM** 分页 timeline（**Rows 12–15**），目前 Columns E & F 的 Start/End Date 还是空的，需用 `DD/MM/YYYY` 补齐。",
                        "**REMINDER FOR HENRY：** Submit a Proposal (Word Doc + Sheet timeline) by Dec 30 — DO NOT build the prototype yet!",
                        pick_links(allowed, "proposal_sheet", "overview"),
                        "下一步：Proposal 要写哪 4 个部分？ →",
                    ),
                    _step(
                        "Proposal 建议包含的 4 个部分",
                        "1. **系统架构：** 用 Google Apps Script 网页端连接 Google Sheets，解决原有 AHK 表格卡顿、延迟与公式损坏。\n2. **Mandatory Dashboard：** 展示 Lead 数量、CC 进度、EP 转化漏斗（Leads → CC Scheduled/Done → EP Sign-ups → Approved）。\n3. **Lead Tracker & EP Tracker：** 记录 Lead 阶段、Consultant Chat (CC) 预约/完成状态、follow-up 与 EP 进度。\n4. **权限隔离设计：** 参考 Member Screening 工具，对普通成员隐藏敏感/限制级筛选问题。",
                        "Deliverable 2 要求系统 User Friendly、干净有效率；最终可用 Google Apps Script / Google Sheets / Notion 等，并需在 13 Feb 2027 前完成 UAT 与 presentation deck。",
                        pick_links(allowed, "proposal_sheet", "overview"),
                    ),
                ],
                ["Tracker 必做哪几个模块？", "Henry 的 Rows 12–15 要填什么？"],
            )

        return _finalize(
            "Henry 专属 · Internal Lead & EP Tracker",
            [
                _step(
                    "Mandatory Dashboard 与 Lead Tracker",
                    "**Mandatory Dashboard：** 清楚视觉化整体 Lead 与 EP 进度、关键数量、funnel stages 与当前状态。\n**Lead Tracker (with CC Progress)：** 追踪 Lead 各阶段，必须明确包含 **CC progress**（CC scheduled / CC done、follow-up status），并沿用干净的数据存储解决原本 AHK 表格卡顿、延迟与公式损坏。",
                    "**30 Dec 前只需提交 Proposal Word Document + Sheet timeline，不要先做 Prototype。**",
                    pick_links(allowed, "proposal_sheet", "overview"),
                    "下一步：EP Tracker 与权限隔离怎么做？ →",
                ),
                _step(
                    "EP Tracker 与权限隔离设计",
                    "**EP Tracker：** 干净追踪 EP 进度与状态更新，不能有延迟或 broken formulas。\n**权限隔离：** 参考 `AIESEC in Hong Kong Member Screening · 2627` 工具的 UI 与隐私模型——一般成员看不到 restricted / confidential screening fields，只有 Exco / Admin 可查看；member-facing views 必须隐藏敏感筛选问题。",
                    "执行步骤：先与 VP 确认 Lead stages / CC fields / EP fields 与隐藏字段 → 用 Google Apps Script 建立 tracker 与 Dashboard → 用 sample / real records 测试 Dashboard 与 CC/EP 更新顺畅无错误。",
                    pick_links(allowed, "proposal_sheet", "overview"),
                ),
            ],
            ["Henry 现在就要做 Tracker 吗？", "Henry 的 Rows 12–15 要填什么？"],
        )

    # 7. Sylvain & Linda financial risk report / SAF / scenarios
    if _has(
        q,
        "sylvain",
        "linda",
        "financial risk",
        "财务风险",
        "risk report",
        "p&l",
        "profit & loss",
        "sofp",
        "statement of financial position",
        "资产负债表",
        "损益表",
        "saf",
        "student activities fund",
        "scenario",
        "情景",
        "退款",
        "refund",
        "revenue maximization",
        "创收",
        "aepp",
        "现金流",
        "cash flow",
        "mitigation",
        "survival",
    ):
        if _has(q, "scenario", "情景", "退款", "refund", "crisis", "危机", "low ogx", "high performance", "现金流", "cash flow", "mitigation", "survival", "风险分析"):
            return _finalize(
                "Sylvain & Linda 专属 · Scenario Risk Analysis",
                [
                    _step(
                        "分析三类情景风险",
                        "**Scenario A（Low oGX Performance）：** EP 数量低 → 现金流 tightness / shortfalls，难以覆盖 fixed costs。\n**Scenario B（High Performance）：** 高绩效带来 operational bottlenecks、delivery / invoice delays 与成本压力。\n**Scenario C（Crisis & Refunds）：** EP 突发危机 / sudden refund requests（参考 AEPP Contract Appendices 条款）及突发 internal / external financial crises。",
                        "Exchange projects 是 **intangible service**，AIESEC 是 **non-profit organization**：没有实体库存，收入依赖 EP sign-ups、approvals、收款与退款条款，现金流对绩效波动非常敏感。",
                        pick_links(allowed, "aepp", "pl_template", "reporting"),
                        "下一步：提出 survival 与 mitigation 方案 →",
                    ),
                    _step(
                        "提出 Survival 与 Mitigation 步骤",
                        "针对每个情景提出务实应对：清楚定义 **refund terms / criteria**、建立 **cash reserves / cost controls**、制定 **contingency planning** 与 **steady operations**，确保 LC 能存活并保持 sustainability。也可结合 Reimbursement Master Tracker 核对报销与 EP Tracker 数据。",
                        "报告数据截至 **30 Nov 2026**，最终报告于 **13 Feb 2027** 前上传到 `00 | Submission Folder`；Proposal Sheet 的 **Rows 20–27** 目前是空的，记得补 Task、PIC、Progress 与日期。",
                        pick_links(allowed, "aepp", "reimbursement", "pl_template", "reporting", "proposal_sheet"),
                    ),
                ],
                ["Financial Risk Report 要包含什么？", "SAF 学生组织资助怎么申请？"],
            )

        return _finalize(
            "Sylvain & Linda 专属 · Financial Risk Report",
            [
                _step(
                    "两份核心财务报表（As at 30 Nov 2026）",
                    "**报告必须包含 2 份财务报表：** (1) **Profit & Loss Statement（P&L）** — 以 accrual basis 汇总截至 **30 Nov 2026** 的 revenues、expenses 与 net result；(2) **Statement of Financial Position（SOFP / Balance Sheet）** — 展示 Assets = Liabilities + Equity。需与 **Reimbursement Master Tracker** 及 EP Tracker 核对，并按 AIESEC GFB Reporting Standards 制作视觉化 charts / area breakdowns。",
                    "**12/30 先交 Proposal Word Document**（规划报告框架与分工）；最终报告在 13 Feb 2027 前完成并上传 `00 | Submission Folder`。",
                    pick_links(allowed, "pl_template", "reimbursement", "reporting"),
                    "下一步：Revenue Maximization 要写什么？ →",
                ),
                _step(
                    "Revenue Maximization Discussion（创收讨论）",
                    "讨论如何在非营利前提下最大化收入并维持 sustainability：\n• 申请 **HSUHK SAF（Student Activities Fund / 学生组织资助）**。\n• 优化 **conversion / collection**（Lead → EP 转化率、fee collection 收款效率）。\n• 探索适合 non-profit 的务实 funding / revenue avenues。",
                    "SAF 申请细节请查看 HSUHK SAF Funding Guidelines PDF；报告亦需包含 Scenario Risk Analysis（Low oGX / High Performance / EP Crisis & Refunds）。",
                    pick_links(allowed, "saf", "pl_template"),
                    "下一步：Scenario Risk Analysis 怎么写？ →",
                ),
                _step(
                    "Scenario Risk Analysis 与 Proposal Sheet",
                    "必须分析三类情景：**Low oGX performance**（现金流短缺）、**High performance**（运营/交付/发票压力）、**EP crisis / sudden refunds**（参考 AEPP contract appendices）。提出 clear refund terms/criteria、cash reserves/cost controls、contingency planning 与 steady operations 等 survival & mitigation 方案。",
                    "**Proposal Sheet：** 你们负责 **Rows 20–27**，目前完全是空的——在 Column B 填 Task（data collection / risk analysis / drafting report）、Column C 选 `Sylvain` / `Linda`、Column D 选 Progress，并补 Start/End Dates（`DD/MM/YYYY`）。",
                    pick_links(allowed, "pl_template", "reimbursement", "reporting", "aepp", "saf", "proposal_sheet"),
                ),
            ],
            ["Sylvain & Linda 专属：Rows 20–27 要填什么？", "Scenario Risk Analysis 怎么写？", "在内地打不开 Google 表格怎么办？"],
        )

    # 8. Janko / WordPress / AHK Website
    if _has(q, "janko", "wordpress", "ahk website", "ahk 网站", "website", "网页", "网站", "deliverable 1", "d1", "a320", "wp"):
        return _finalize(
            "Janko 专属 · AHK WordPress Website",
            [
                _step(
                    "AHK Website 必须包含 4 个部分",
                    "Deliverable 1 要在 AHK 的 WordPress 建立 AIESEC in HSUHK 页面，并在 **Session 2728** 上线。必填内容：(1) **About / Intro** — 介绍 AIESEC in HSUHK 与 member/EP 体验；(2) **Contact & Location** — 电话与地点；(3) **Structure** — oGX、Branding & Marketing、FLAIM、Talent Management；(4) **Sign-up Link** — 显眼 CTA 连到 recruitment/application form。",
                    "参考其他大学 LC 页面；文案、电话、地点、架构与申请链接要先与 VP 及 AHK 确认。",
                    pick_links(allowed, "aiesec_hk", "wp_admin", "wp_slides"),
                    "下一步：执行步骤与目前进度 →",
                ),
                _step(
                    "执行步骤与目前进度",
                    "先草拟 page copy 与 section layout 并确认资料 → 在 AHK WordPress 用简单 blocks/sections 建置（方便 MC 日后编辑）→ 测所有链接、手机版排版与按钮 → handover 给 MC。目前 3D Vite 前端约 **90% Ready**：还需把 `Stories & Blog` 接上 WP REST API（`/wp-json/wp/v2/posts?per_page=3&_embed`）、设 `base: './'`、`npm run build` 上传 `dist/` 到 `/wp-content/themes/[theme-name]/hsuhk-3d-app/`、建立 `page-hsuhk-home.php` 模板并设为 Static Homepage。",
                    "Proposal Sheet **Rows 4–10**：Rows 4–6 已 Done；**Row 7 `Send handover package`（Due `26/01/2027`）仍 Pending**，请重点跟进并在 Rows 7–10 确认 Heidi / MC / Linda / Sylvain / Henry 的 PIC 标签。",
                    pick_links(allowed, "wp_slides", "proposal_sheet", "aiesec_hk", "wp_admin"),
                ),
            ],
            ["Janko 的 Rows 4–10 要怎么填？", "整个 Project Horizon 的时间线是怎样的？"],
        )

    # 9. Project overview / advisor
    if _has(q, "overview", "overview doc", "概览", "advisor", "heidi", "heid", "ms.", "目标", "objective", "project horizon 是什么", "what is project horizon", "project advisor"):
        return _finalize(
            "Project Horizon · 项目概览与 Advisor",
            [
                _step(
                    "Project Horizon 是什么？",
                    "Project Horizon 是 **AIESEC in HSUHK 2627 FLAIM** 的重点项目，目标是强化分会运营、顺畅交接与未来增长。成员需交付三项成果：**AHK WordPress Website**（Session 2728 上线）、**Internal Lead & EP Tracker**（优先 Google Apps Script，含 Dashboard 与 CC 进度）、以及 **Financial Risk Report**（P&L + SOFP 与无形非营利服务的生存情景分析）。",
                    "过程中会培养 WordPress、自动化、财务报告、情景规划与协调能力，并建立 ownership、excellence 与 sustainability。",
                    pick_links(allowed, "overview", "proposal_sheet"),
                    "下一步：谁负责什么、关键死线？ →",
                ),
                _step(
                    "Advisor 与关键死线",
                    "**Project Advisor：** Ms. Heid Chan（亦写作 Ms. Heidi Chan），Expansion Vice President of FLAIM, Session 2026–2027。**PIC：** D1 Janko、D2 Henry、D3 Sylvain & Linda。\n**关键日期：** 2026 Dec W3 Project Release；**30 Dec 2026 23:59 Proposal 截止**（Sheet 锁定，Word Doc WhatsApp 给 Janko）；2026 Dec W4–2027 Feb W2 双周 catch-up；**13 Feb 2027** 最终 deliverables + presentation deck 上传 `00 | Submission Folder`；**20–21 Feb 2027 (ICON'27)** 汇报。",
                    "30 Dec 前只交 Proposal（Word + Sheet timeline），不要提前做 Prototype。",
                    pick_links(allowed, "overview", "proposal_sheet", "submission"),
                ),
            ],
            ["12月30日之前我到底要交什么？", "Henry 的 Tracker 要做什么？"],
        )

    # 10. Generic grounded fallback from top retrieved chunk
    top = chunks[0] if chunks else None
    if top:
        meta = top.get("metadata", {})
        title = re.sub(r"^\d+\.\s*", "", str(meta.get("section_title", "Project Horizon 知识库")))
        snippet = extract_sentences(str(top.get("document", "")), limit=4)
        links = []
        for link in parse_action_links(meta.get("action_links"))[:4]:
            if link.get("url", "").startswith("http"):
                links.append({"label": str(link.get("label", "打开参考文件")), "url": str(link["url"])})
        related = []
        for chunk in chunks[1:4]:
            t = re.sub(r"^\d+\.\s*", "", str(chunk.get("metadata", {}).get("section_title", "")))
            if t and t not in related:
                related.append(t)
        followups = [f"可以详细说说「{t[:26]}」吗？" for t in related[:3]] or [
            "12月30日之前要交什么？",
            "整个 Project Horizon 的时间线是怎样的？",
        ]
        return _finalize(
            f"Project Horizon · {title[:36]}",
            [
                _step(
                    title[:48] or "Project Horizon 知识库",
                    snippet or "Project Horizon 是 AIESEC in HSUHK 2627 FLAIM 的重点项目，包含 AHK WordPress Website、Internal Lead & EP Tracker 与 Financial Risk Report 三项 Deliverables。",
                    "以上内容来自 ChromaDB 检索到的 Project Horizon 知识库片段；如需更具体的步骤，可点下方延伸问题或直接输入你的疑问。",
                    links,
                )
            ],
            followups,
        )

    return _finalize(
        "Project Horizon · 知识库",
        [
            _step(
                "暂时找不到相关知识",
                "Project Horizon 知识库目前无法回答这个问题。请尝试询问：交稿死线、Proposal Sheet 填表行数、Henry 的 Lead & EP Tracker、Sylvain & Linda 的 Financial Risk Report、Janko 的 AHK WordPress Website，或 HSUHK VPN。",
                "如果刚更新了 backend/docs/knowledge.md，请重新运行 `python backend/ingest.py` 建立向量索引。",
            )
        ],
        ["12月30日之前我到底要交什么？", "整个 Project Horizon 的时间线是怎样的？"],
    )


# ---------------------------------------------------------------------------
# LLM structured JSON generation
# ---------------------------------------------------------------------------

SYSTEM_PROMPT = """You are the Project Horizon assistant for AIESEC in HSUHK 2627 FLAIM.
Answer ONLY from the retrieved ChromaDB knowledge context. Never invent facts, URLs, dates, row numbers or names.

Return ONE valid JSON object only. No markdown fences, no commentary, and no reasoning text.
The object MUST have EXACTLY these top-level keys: "badge", "steps", "followUpQuestions".

Field definitions:
- "badge": short pill label summarizing the topic (for Henry / Rows 12–15 use "Henry 专属 · Internal Lead & EP Tracker"; for Sylvain & Linda / Financial Risk Report use "Sylvain & Linda 专属 · Financial Risk Report"; otherwise use a concise topic badge).
- "steps": non-empty array of 1–4 step objects. Each step object MUST contain:
  - "stepNumber": integer starting at 1.
  - "totalSteps": integer equal to the total number of steps.
  - "title": actual heading text for this step (not a placeholder).
  - "summary": warm, actionable Chinese answer text with concrete facts from the context; use **bold** and `code` markdown sparingly; keep English project terms like Deliverable, Rows 12–15, Google Apps Script, CC, EP, SAF, P&L.
  - "calloutBox": concise warning/note text, or "" if none.
  - "actionLinks": array of objects with "label" and "url". Use ONLY exact URLs copied verbatim from the ALLOWED LINKS list below, or [] if none.
  - "nextButtonText": for non-final steps a prompt like "下一步：<next step title> →"; empty string "" for the final step.
- "followUpQuestions": array of 2–4 real, clickable follow-up questions in Chinese, based on this answer.

Critical rules:
- Every value MUST be real answer content written for the user's question. NEVER output literal placeholder words such as "string", "Step 1", "Q1", "...", "actual badge", or the field names/descriptions as values.
- Match the user's language (Simplified/Traditional Chinese); keep English project terms.
- For procedural / "what should I do" answers, use 2–3 logical steps. For a simple single-fact question, return 1 clean step (Step 1 / 1).
- NEVER invent or alter URLs. Only use URLs that appear verbatim in the ALLOWED LINKS list below.
- If the question is about rows/Google Sheet, explicitly state the role's assigned rows when relevant.
- Keep the final step's nextButtonText empty; the UI hides the next button on the last step.
- Escape newlines as \n inside JSON strings and make sure the JSON is strictly valid.
"""


def build_context(chunks: List[Dict[str, Any]]) -> tuple[str, str]:
    context_parts: List[str] = []
    allowed_lines: List[str] = []
    seen_urls: Set[str] = set()
    for idx, chunk in enumerate(chunks, 1):
        meta = chunk.get("metadata", {})
        context_parts.append(
            f"[Chunk {idx}] Section: {meta.get('section_title')}\n"
            f"Category: {meta.get('category')} | Role_Tags: {meta.get('role_tags')}\n"
            f"Keywords: {meta.get('keywords')}\n"
            f"Content:\n{str(chunk.get('document', ''))[:4200]}\n"
        )
        for link in parse_action_links(meta.get("action_links")):
            url = str(link.get("url", "")).strip()
            label = str(link.get("label", "")).strip()
            if url.startswith("http") and url not in seen_urls:
                seen_urls.add(url)
                allowed_lines.append(f"- [{label}]({url})")
    context = "\n---\n".join(context_parts)
    allowed = "\n".join(allowed_lines) if allowed_lines else "(no URLs retrieved for this query)"
    return context, allowed


_hf_active_model: Optional[str] = None
_hf_last_error: Optional[str] = None
_openai_active_model: Optional[str] = None
_openai_last_error: Optional[str] = None


def _redact_secrets(text: str) -> str:
    for secret in (HF_TOKEN, OPENAI_API_KEY, GEMINI_API_KEY):
        if secret and len(secret) >= 8:
            text = text.replace(secret, "[REDACTED]")
    return text


def _strip_reasoning_blocks(text: str) -> str:
    """Remove think reasoning blocks and unclosed opening blocks from text."""
    cleaned = re.sub(
        r"<think\b[^>]*>.*?</think\s*>",
        "",
        text,
        flags=re.IGNORECASE | re.DOTALL,
    )
    # Some models start a think block but omit the closing tag before the JSON.
    lower = cleaned.lower()
    open_idx = lower.find("<think")
    if open_idx != -1:
        close_idx = lower.find("</think", open_idx)
        if close_idx != -1:
            close_end = cleaned.find(">", close_idx)
            cleaned = (
                cleaned[:open_idx]
                + (cleaned[close_end + 1 :] if close_end != -1 else "")
            )
        else:
            brace_idx = cleaned.find("{", open_idx)
            if brace_idx != -1:
                cleaned = cleaned[:open_idx] + cleaned[brace_idx:]
    return cleaned.strip()


def _loads_json_dict(candidate: str) -> Optional[Dict[str, Any]]:
    """Try strict JSON and minor common repairs (trailing commas / prose)."""
    variants: List[str] = []

    def add(value: str) -> None:
        value = value.strip()
        if value and value not in variants:
            variants.append(value)

    add(candidate)
    add(re.sub(r",(\s*[}\]])", r"\1", candidate))
    start = candidate.find("{")
    end = candidate.rfind("}")
    if start != -1 and end > start:
        sliced = candidate[start : end + 1]
        add(sliced)
        add(re.sub(r",(\s*[}\]])", r"\1", sliced))

    last_error: Optional[Exception] = None
    for variant in variants:
        try:
            data = json.loads(variant)
        except json.JSONDecodeError as exc:
            last_error = exc
            continue
        if isinstance(data, dict):
            return data
        last_error = ValueError("LLM response is not a JSON object")
    if last_error is not None:
        raise last_error
    return None


def parse_json_object(content: str) -> Dict[str, Any]:
    """Strip reasoning blocks / ```json fences and parse a JSON object."""
    text = _strip_reasoning_blocks((content or "").strip())
    if not text:
        raise ValueError("empty LLM response")
    # Prefer a fenced json block when present.
    fences = re.findall(
        r"```(?:json)?\s*(.*?)```", text, flags=re.IGNORECASE | re.DOTALL
    )
    candidates = [block.strip() for block in fences if block.strip()] + [text]
    last_error: Optional[Exception] = None
    for candidate in candidates:
        try:
            data = _loads_json_dict(candidate)
        except Exception as exc:
            last_error = exc
            continue
        if data is not None:
            return data
    if last_error is not None:
        raise last_error
    raise ValueError("LLM response did not contain a JSON object")


def _is_placeholder_value(value: Any) -> bool:
    if not isinstance(value, str):
        return False
    normalized = value.strip().lower()
    if not normalized:
        return False
    if normalized in {
        "string",
        "...",
        "…",
        "actual badge",
        "step title",
        "summary",
        "callout",
        "q1",
        "q1?",
    }:
        return True
    return normalized.startswith("string —")


def looks_like_placeholder_card(data: Any) -> bool:
    """Reject template placeholders (e.g. badge='string') from weak models."""
    if not isinstance(data, dict):
        return True
    if _is_placeholder_value(data.get("badge", "")):
        return True
    steps = data.get("steps")
    if isinstance(steps, list):
        for step in steps:
            if not isinstance(step, dict):
                continue
            for key in ("title", "summary", "calloutBox", "nextButtonText"):
                if _is_placeholder_value(step.get(key, "")):
                    return True
    followups = data.get("followUpQuestions")
    if isinstance(followups, list) and any(
        _is_placeholder_value(item) for item in followups
    ):
        return True
    return False


def call_hf_json(system: str, user: str) -> Optional[Dict[str, Any]]:
    """Call Hugging Face Inference Providers router and return parsed JSON."""
    global _hf_active_model, _hf_last_error
    if not HF_TOKEN:
        _hf_last_error = "HF token not configured"
        return None
    try:
        from openai import OpenAI

        client = OpenAI(
            api_key=HF_TOKEN,
            base_url=HF_ROUTER_BASE_URL,
            timeout=60.0,
            max_retries=0,
        )
        candidates: List[str] = []
        if _hf_active_model:
            candidates.append(_hf_active_model)
        for model in hf_model_candidates():
            if model not in candidates:
                candidates.append(model)

        for model in candidates:
            use_response_format = True
            while True:
                try:
                    kwargs: Dict[str, Any] = {
                        "model": model,
                        "messages": [
                            {"role": "system", "content": system},
                            {"role": "user", "content": user},
                        ],
                        "temperature": LLM_TEMPERATURE,
                        "max_tokens": LLM_MAX_TOKENS,
                    }
                    if use_response_format:
                        kwargs["response_format"] = {"type": "json_object"}
                    resp = client.chat.completions.create(**kwargs)
                    content = resp.choices[0].message.content or ""
                    data = parse_json_object(content)
                    _hf_active_model = model
                    _hf_last_error = None
                    print(f"[llm] Hugging Face Router succeeded with model={model}")
                    return data
                except Exception as exc:  # pragma: no cover - external API dependent
                    status = getattr(exc, "status_code", None)
                    raw = _redact_secrets(str(exc))
                    message_lower = raw.lower()
                    _hf_last_error = f"status={status}: {raw[:180]}" if status else raw[:180]
                    print(
                        f"[llm] Hugging Face Router failed (model={model}, status={status}): "
                        f"{raw[:220]}"
                    )
                    # Auth / billing problems are account-level: trying other
                    # models cannot fix them, so fall back immediately.
                    if status in {401, 402, 403}:
                        return None
                    # Some models/providers don't support response_format;
                    # retry the same model once without JSON mode.
                    if (
                        use_response_format
                        and status == 400
                        and any(
                            token in message_lower
                            for token in ("response_format", "json_object", "json mode", "structured")
                        )
                    ):
                        use_response_format = False
                        continue
                    break
    except Exception as exc:  # pragma: no cover - client construction error
        _hf_last_error = _redact_secrets(str(exc))[:180]
        print(f"[llm] Hugging Face Router setup failed: {_hf_last_error}")
    return None


def call_openai_json(system: str, user: str) -> Optional[Dict[str, Any]]:
    """Call an OpenAI-compatible endpoint, with OpenRouter free-model fallback."""
    global _openai_active_model, _openai_last_error
    if not OPENAI_API_KEY:
        _openai_last_error = "OPENAI_API_KEY is not configured"
        return None

    provider_label = "OpenRouter" if IS_OPENROUTER else "OpenAI-compatible"
    candidates = openai_model_candidates()
    if not candidates:
        _openai_last_error = "No chat model configured"
        return None

    try:
        from openai import OpenAI

        client_kwargs: Dict[str, Any] = {
            "api_key": OPENAI_API_KEY,
            "base_url": OPENAI_BASE_URL,
            "timeout": 60.0,
            "max_retries": 0,
        }
        if IS_OPENROUTER:
            client_kwargs["default_headers"] = dict(OPENROUTER_HEADERS)
        client = OpenAI(**client_kwargs)

        last_error = "Unknown LLM error"
        for index, model in enumerate(candidates):
            is_last_candidate = index == len(candidates) - 1
            use_response_format = True
            use_reasoning_hint = IS_OPENROUTER and bool(OPENROUTER_REASONING_EFFORT)
            retry_budget = 1
            while True:
                try:
                    max_tokens = (
                        max(LLM_MAX_TOKENS, OPENROUTER_MAX_TOKENS)
                        if IS_OPENROUTER
                        else LLM_MAX_TOKENS
                    )
                    if IS_OPENROUTER and model == "openrouter/free":
                        # The free router can occasionally land on a very slow
                        # reasoning model; cap tokens/time so we move on quickly.
                        max_tokens = min(max_tokens, 2048)
                    kwargs: Dict[str, Any] = {
                        "model": model,
                        "messages": [
                            {"role": "system", "content": system},
                            {"role": "user", "content": user},
                        ],
                        "temperature": LLM_TEMPERATURE,
                        "max_tokens": max_tokens,
                    }
                    if use_response_format:
                        kwargs["response_format"] = {"type": "json_object"}
                    if use_reasoning_hint:
                        kwargs["extra_body"] = {
                            "reasoning": {"effort": OPENROUTER_REASONING_EFFORT}
                        }
                    if IS_OPENROUTER and model == "openrouter/free":
                        kwargs["timeout"] = 25.0
                    resp = client.chat.completions.create(**kwargs)
                    message = resp.choices[0].message
                    content = message.content or ""
                    if not content:
                        reasoning = getattr(message, "reasoning", None) or getattr(
                            message, "reasoning_content", None
                        )
                        if reasoning and "{" in str(reasoning):
                            content = str(reasoning)
                    try:
                        data = parse_json_object(content)
                        if looks_like_placeholder_card(data):
                            raise ValueError("placeholder template values")
                    except Exception as parse_exc:
                        parse_error = _redact_secrets(str(parse_exc))[:180]
                        last_error = f"invalid JSON from {model}: {parse_error}"
                        if not is_last_candidate:
                            next_model = candidates[index + 1]
                            print(
                                f"[llm] {provider_label} returned invalid JSON "
                                f"(model={model}); retrying with fallback model {next_model}"
                            )
                            break
                        if retry_budget > 0:
                            retry_budget -= 1
                            print(
                                f"[llm] {provider_label} returned invalid JSON "
                                f"(model={model}); retrying once"
                            )
                            continue
                        _openai_last_error = last_error
                        print(
                            f"[llm] {provider_label} returned invalid JSON "
                            f"(model={model}): {parse_error}"
                        )
                        return None
                    _openai_active_model = model
                    _openai_last_error = None
                    print(f"[llm] {provider_label} succeeded with model={model}")
                    return data
                except Exception as exc:  # pragma: no cover - external API dependent
                    status = getattr(exc, "status_code", None)
                    raw = _redact_secrets(str(exc))
                    message_lower = raw.lower()
                    last_error = f"status={status}: {raw[:180]}" if status else raw[:180]

                    # Some free models/providers don't support JSON mode;
                    # retry the same model once without response_format.
                    if (
                        use_response_format
                        and status == 400
                        and any(
                            token in message_lower
                            for token in (
                                "response_format",
                                "json_object",
                                "json mode",
                                "structured",
                            )
                        )
                    ):
                        use_response_format = False
                        continue

                    retryable = status is None or status in {
                        404,
                        408,
                        429,
                        500,
                        502,
                        503,
                        504,
                    }
                    if (
                        not retryable
                        and status == 400
                        and any(
                            token in message_lower
                            for token in (
                                "model",
                                "not found",
                                "not a valid",
                                "unavailable",
                                "no endpoints",
                                "timeout",
                            )
                        )
                    ):
                        retryable = True

                    # Some providers reject OpenRouter's reasoning hint or
                    # JSON mode. Retry the same model once without the hint.
                    if (
                        status == 400
                        and use_reasoning_hint
                        and any(
                            token in message_lower
                            for token in ("reasoning", "unsupported", "unknown field")
                        )
                    ):
                        use_reasoning_hint = False
                        if use_response_format and any(
                            token in message_lower
                            for token in ("response_format", "json_object", "json mode")
                        ):
                            use_response_format = False
                        continue

                    if retryable and not is_last_candidate:
                        next_model = candidates[index + 1]
                        print(
                            f"[llm] {provider_label} model {model} unavailable/limited; "
                            f"retrying with fallback model {next_model}"
                        )
                        break
                    if retryable and is_last_candidate and retry_budget > 0:
                        retry_budget -= 1
                        print(
                            f"[llm] {provider_label} model {model} unavailable/limited; "
                            f"retrying once"
                        )
                        continue

                    _openai_last_error = last_error
                    print(
                        f"[llm] {provider_label} call failed "
                        f"(model={model}, status={status}): {raw[:220]}"
                    )
                    return None
        _openai_last_error = last_error
        return None
    except Exception as exc:  # pragma: no cover - client construction error
        _openai_last_error = _redact_secrets(str(exc))[:180]
        print(f"[llm] {provider_label} setup failed: {_openai_last_error}")
        return None


def call_gemini_json(system: str, user: str) -> Optional[Dict[str, Any]]:
    if not GEMINI_API_KEY:
        return None
    try:
        url = (
            f"https://generativelanguage.googleapis.com/v1beta/models/{GEMINI_CHAT_MODEL}:generateContent"
            f"?key={GEMINI_API_KEY}"
        )
        payload = {
            "contents": [{"role": "user", "parts": [{"text": f"{system}\n\n{user}"}]}],
            "generationConfig": {
                "temperature": LLM_TEMPERATURE,
                "maxOutputTokens": LLM_MAX_TOKENS,
                "responseMimeType": "application/json",
            },
        }
        with httpx.Client(timeout=60) as client:
            res = client.post(url, json=payload)
            res.raise_for_status()
            data = res.json()
        text = data["candidates"][0]["content"]["parts"][0]["text"]
        return json.loads(text)
    except Exception as exc:  # pragma: no cover - external API dependent
        print(f"[llm] Gemini call failed: {exc}")
        return None


def sanitize_llm_answer(
    raw: Any,
    allowed: Dict[str, Dict[str, str]],
    fallback: Dict[str, Any],
) -> Dict[str, Any]:
    if not isinstance(raw, dict) or looks_like_placeholder_card(raw):
        return fallback
    steps_raw = raw.get("steps")
    if not isinstance(steps_raw, list) or not steps_raw:
        return fallback

    allowed_urls = {link["url"]: link["label"] for link in allowed.values()}
    clean_steps: List[Dict[str, Any]] = []
    for idx, item in enumerate(steps_raw[:4]):
        if not isinstance(item, dict):
            continue
        title = str(item.get("title") or "").strip()
        summary = str(item.get("summary") or "").strip()
        if not title or not summary:
            continue
        action_links: List[Dict[str, str]] = []
        seen: Set[str] = set()
        links_raw = item.get("actionLinks") or []
        if isinstance(links_raw, list):
            for link in links_raw:
                if not isinstance(link, dict):
                    continue
                url = str(link.get("url") or "").strip()
                label = str(link.get("label") or "").strip()
                if url in allowed_urls and url not in seen:
                    action_links.append(
                        {
                            "label": label or allowed_urls[url],
                            "url": url,
                        }
                    )
                    seen.add(url)
        clean_steps.append(
            {
                "stepNumber": len(clean_steps) + 1,
                "totalSteps": 0,
                "title": title[:120],
                "summary": summary[:1400],
                "calloutBox": str(item.get("calloutBox") or "").strip()[:600],
                "actionLinks": action_links,
                "nextButtonText": str(item.get("nextButtonText") or "").strip()[:80],
            }
        )
    if not clean_steps:
        return fallback

    total = len(clean_steps)
    for idx, step in enumerate(clean_steps):
        step["totalSteps"] = total
        if idx == total - 1:
            step["nextButtonText"] = ""
        elif not step["nextButtonText"]:
            step["nextButtonText"] = f"下一步：{clean_steps[idx + 1]['title']} →"

    badge = str(raw.get("badge") or "").strip()[:80] or fallback["badge"]
    followups_raw = raw.get("followUpQuestions")
    followups: List[str] = []
    if isinstance(followups_raw, list):
        for item in followups_raw:
            text = str(item).strip()
            if text and text not in followups:
                followups.append(text[:100])
    if not followups:
        followups = fallback.get("followUpQuestions", [])

    result = {
        "badge": badge,
        "steps": clean_steps,
        "followUpQuestions": followups[:4],
    }
    try:
        return ChatResponse.model_validate(result).model_dump()
    except Exception as exc:  # pragma: no cover - defensive Pydantic validation
        print(f"[llm] Structured card validation failed: {exc}")
        return fallback


def generate_answer(
    query: str,
    category: Optional[str],
    chunks: List[Dict[str, Any]],
    history: List[Dict[str, Any]],
) -> Dict[str, Any]:
    fallback = build_fallback_answer(query, category, chunks)
    allowed = allowed_links_from_chunks(chunks)
    provider = resolve_llm_provider()
    if provider in {"local", "none", "offline"} or not chunks:
        return fallback

    context, allowed_links_text = build_context(chunks)
    recent_history = ""
    if history:
        lines = []
        for item in history[-6:]:
            if isinstance(item, dict):
                role = str(item.get("role", "user"))
                content = str(item.get("content", ""))[:600]
                lines.append(f"{role}: {content}")
        recent_history = "\nRecent conversation:\n" + "\n".join(lines) + "\n"

    user_prompt = (
        f"User question: {query}\n"
        f"Selected category filter: {category or '全部问题'}\n"
        f"{recent_history}\n"
        f"ALLOWED LINKS (use exact URLs only):\n{allowed_links_text}\n\n"
        f"Retrieved Project Horizon knowledge context:\n{context}\n\n"
        "Return the strict JSON card now."
    )

    raw: Optional[Dict[str, Any]] = None
    if provider == "huggingface":
        raw = call_hf_json(SYSTEM_PROMPT, user_prompt)
    elif provider in {"openai", "openrouter", "openai-compatible", "compatible"}:
        raw = call_openai_json(SYSTEM_PROMPT, user_prompt)
    elif provider == "gemini":
        raw = call_gemini_json(SYSTEM_PROMPT, user_prompt)
    if raw is None:
        return fallback
    return sanitize_llm_answer(raw, allowed, fallback)


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------

@app.get("/api/health")
@app.get("/health", include_in_schema=False)
def health() -> Dict[str, Any]:
    count = collection_count()
    provider = resolve_llm_provider()
    if provider == "huggingface":
        model = _hf_active_model or (hf_model_candidates()[0] if hf_model_candidates() else "")
        base_url = HF_ROUTER_BASE_URL
    elif provider in {"openai", "openrouter"}:
        model = _openai_active_model or OPENAI_CHAT_MODEL
        base_url = OPENAI_BASE_URL
    elif provider == "gemini":
        model = GEMINI_CHAT_MODEL
        base_url = "https://generativelanguage.googleapis.com/v1beta"
    else:
        model = "retrieval-grounded-local"
        base_url = None
    return {
        "status": "ok",
        "service": "project-horizon-rag",
        "collection": "project_horizon_kb",
        "indexed": count > 0,
        "chunk_count": count,
        "embedding_provider": embedding_signature(),
        "llm_provider": provider,
        "llm_model": model,
        "llm_model_candidates": openai_model_candidates()
        if provider in {"openai", "openrouter"}
        else (hf_model_candidates() if provider == "huggingface" else []),
        "base_url": base_url,
        "llm_error": (
            _openai_last_error
            if provider in {"openai", "openrouter"}
            else (_hf_last_error if provider == "huggingface" else None)
        ),
        "hf_configured": bool(HF_TOKEN),
        "hf_token_source": HF_TOKEN_SOURCE or None,
        "hf_router": HF_ROUTER_BASE_URL if provider == "huggingface" else None,
        "hf_fallback_error": _hf_last_error if provider == "huggingface" else None,
    }


@app.get("/api/starters")
@app.get("/starters", include_in_schema=False)
def starters() -> Dict[str, Any]:
    pinned = next((item for item in STARTERS if item.get("pinned")), None)
    chips = [item for item in STARTERS if not item.get("pinned")]
    return {
        "categories": CATEGORIES,
        "pinnedPrompt": pinned,
        "starters": chips,
    }


@app.post("/api/chat", response_model=ChatResponse)
@app.post("/chat", response_model=ChatResponse, include_in_schema=False)
def chat(request: ChatRequest) -> Dict[str, Any]:
    query = (request.query or "").strip()
    if not query:
        raise HTTPException(status_code=400, detail="query must not be empty")
    if len(query) > 1200:
        query = query[:1200]

    category = (request.category or "").strip() or None
    if category in {"全部问题", "填表指南", "all", "None"}:
        category = None

    try:
        count = collection_count()
        if count == 0:
            raise HTTPException(
                status_code=503,
                detail="ChromaDB collection is empty. Run `python backend/ingest.py` first.",
            )
        chunks = retrieve_chunks(query, category=category, n_results=4)
        answer = generate_answer(query, category, chunks, request.history)
        return answer
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"RAG generation failed: {exc}") from exc


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        "main:app",
        host="127.0.0.1",
        port=8000,
        reload=True,
        app_dir=str(Path(__file__).resolve().parent),
    )
