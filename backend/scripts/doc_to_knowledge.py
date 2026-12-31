#!/usr/bin/env python3
"""Extract the Project Horizon Tasksheet .docx and synthesize RAG knowledge.md.

The parser uses python-docx plus the underlying OOXML relationships so that
hyperlinks embedded in paragraphs *and* table cells are preserved instead of
being stripped.  The generated knowledge file is deterministic: running this
script again with the same source produces the same sections and links.

Usage:
    python backend/scripts/doc_to_knowledge.py
    python backend/scripts/doc_to_knowledge.py --docx "path/to/file.docx"
"""

from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path
from typing import Dict, List, Optional, Tuple

try:
    from docx import Document
    from docx.document import Document as DocumentObject
    from docx.oxml.ns import qn
    from docx.table import Table
    from docx.text.paragraph import Paragraph
except ImportError as exc:  # pragma: no cover
    raise SystemExit(
        "python-docx is required. Run: backend/.venv/bin/pip install -r backend/requirements.txt"
    ) from exc


ROOT = Path(__file__).resolve().parents[2]
BACKEND_DIR = ROOT / "backend"
DEFAULT_DOCS_DIR = BACKEND_DIR / "docs"
RELATIONSHIP_NS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"


# ---------------------------------------------------------------------------
# OOXML extraction
# ---------------------------------------------------------------------------

def _relationship_targets(doc: DocumentObject) -> Dict[str, str]:
    """Map relationship ids to external targets (hyperlinks)."""
    targets: Dict[str, str] = {}
    for rel_id, rel in doc.part.rels.items():
        if rel.is_external:
            targets[rel_id] = rel.target_ref
        else:
            targets[rel_id] = rel.target_ref
    return targets


def _append_text_with_links(element, targets: Dict[str, str], out: List[str]) -> None:
    """Walk a paragraph XML node and keep text + hyperlink target order."""
    tag = element.tag
    local = tag.split("}")[-1] if "}" in tag else tag

    if local == "hyperlink":
        rel_id = element.get(f"{{{RELATIONSHIP_NS}}}id")
        text = "".join(
            node.text or ""
            for node in element.iter()
            if node.tag.split("}")[-1] == "t"
        ).strip()
        url = targets.get(rel_id or "", "")
        if text and url:
            out.append(f"[{text}]({url})")
        elif text:
            out.append(text)
        elif url:
            out.append(url)
        return

    if local == "t":
        out.append(element.text or "")
        return
    if local == "tab":
        out.append("\t")
        return
    if local == "br":
        out.append("\n")
        return
    if local in {"instrText", "delText", "rPr", "pPr"}:
        return

    for child in element:
        _append_text_with_links(child, targets, out)


def _paragraph_to_text(paragraph: Paragraph, targets: Dict[str, str]) -> str:
    parts: List[str] = []
    _append_text_with_links(paragraph._p, targets, parts)
    text = "".join(parts).strip()
    text = re.sub(r"[ \t]+\n", "\n", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text


def _is_bullet(paragraph: Paragraph) -> bool:
    ppr = paragraph._p.pPr
    if ppr is not None and ppr.numPr is not None:
        return True
    style_name = (paragraph.style.name or "").lower() if paragraph.style else ""
    return "list" in style_name


def _table_to_rows(table: Table, targets: Dict[str, str]) -> List[List[str]]:
    rows: List[List[str]] = []
    for row in table.rows:
        cells: List[str] = []
        seen = set()
        for cell in row.cells:
            if cell._tc in seen:
                continue
            seen.add(cell._tc)
            cell_paragraphs = [
                _paragraph_to_text(p, targets)
                for p in cell.paragraphs
                if _paragraph_to_text(p, targets)
            ]
            cells.append(" / ".join(cell_paragraphs))
        rows.append(cells)
    return rows


def extract_docx(docx_path: Path) -> Dict[str, object]:
    """Return structured paragraphs/tables and every hyperlink in the doc."""
    doc = Document(str(docx_path))
    targets = _relationship_targets(doc)

    blocks: List[Dict[str, object]] = []
    links: List[Dict[str, str]] = []
    seen_links = set()

    def collect_links(text: str) -> None:
        # Allow one level of nested brackets inside link labels, e.g.
        # [AHK BM 2526 | Basics of Wordpress [bit.ly/AHKWordpressEd]](url)
        pattern = r"\[((?:[^\[\]]|\[[^\]]*\])+)\]\(([^)]+)\)"
        for label, url in re.findall(pattern, text):
            key = (label, url)
            if key not in seen_links:
                seen_links.add(key)
                links.append({"label": label, "url": url})

    body = doc.element.body
    for child in body.iterchildren():
        local = child.tag.split("}")[-1]
        if local == "p":
            paragraph = Paragraph(child, doc)
            text = _paragraph_to_text(paragraph, targets)
            if not text:
                continue
            collect_links(text)
            blocks.append(
                {
                    "type": "paragraph",
                    "text": text,
                    "bullet": _is_bullet(paragraph),
                }
            )
        elif local == "tbl":
            table = Table(child, doc)
            rows = _table_to_rows(table, targets)
            for row in rows:
                for cell in row:
                    collect_links(cell)
            blocks.append({"type": "table", "rows": rows})

    return {"blocks": blocks, "links": links, "targets": targets}


# ---------------------------------------------------------------------------
# Knowledge base construction
# ---------------------------------------------------------------------------

DEFAULT_LINKS = {
    "overviewDoc": "https://docs.google.com/document/d/1pQZOl3bLLcp7QagaZ5x9LwbLzDmPBIUGL9-qnKK7Zno/edit?usp=sharing",
    "proposalSheet": "https://docs.google.com/spreadsheets/d/1iuKl6t_AovZ0EwOeAPVvwffQ7Mm0vpExQh-IYxVeUfE/edit?usp=sharing",
    "submissionFolder": "https://drive.google.com/drive/folders/1hf95_s5FVPkvCuU7WjUAaIt5F0v8xF-W?usp=drive_link",
    "aiesecHk": "https://aiesec.hk/",
    "wpAdmin": "https://aiesec.hk/admin/",
    "wpSlides": "https://docs.google.com/presentation/d/1WOEN6wMweYGo9rZaXfYoidsh8QNLk3D8ugGuAT9bBiM/edit?slide=id.g22ea9e4b6ef_0_567#slide=id.g22ea9e4b6ef_0_567",
    "plTemplate": "https://docs.google.com/spreadsheets/d/1AKXD-onky6erS-qwviNFx5qUzDyJl1XJ57IfPsxvGjs/edit?gid=1958287083#gid=1958287083",
    "reimbursementTracker": "https://docs.google.com/spreadsheets/d/1uXS1B-9aL74-DSfm2AONPw_z23c0iogGBOjRWx66SRQ/edit?resourcekey=&gid=0#gid=0",
    "reportingStandards": "https://drive.google.com/drive/folders/1Cci05fpP3DVyO1yszdPoowfiqeEe6-U9?usp=sharing",
    "aeppAppendices": "https://drive.google.com/drive/folders/1Q3Rdyvjp6q80nqWMT17CpcP6BuRl4Ya6?usp=sharing",
    "safGuidelines": "https://drive.google.com/file/d/1LjnPlnAPGCHUf6onCn_gE4aOpBH_YfaQ/view?usp=drive_link",
    "forticlientMac": "https://links.fortinet.com/forticlient/mac/vpnagent",
    "itscVpnPdf": "https://hsuhk.sharepoint.com/teams/itsc-intranet/ITSC%20Documents/ITSC%20Website%20User%20Guides/2024-08-13%20%20HSUHK%20SSLVPN%20(macOS)%20For%20version%20on%20or%20above%2014.5.pdf",
}


def _find_links_from_docx(extracted: Dict[str, object]) -> Dict[str, str]:
    """Resolve canonical URLs from the parsed docx, falling back to defaults."""
    found: Dict[str, str] = {}
    for link in extracted.get("links", []):  # type: ignore[union-attr]
        label = str(link["label"]).lower()
        url = str(link["url"])
        if "submission folder" in label:
            found["submissionFolder"] = url
        elif "aiesec hong kong" in label or label == "aiesec hong kong":
            found["aiesecHk"] = url
        elif "admin" in label:
            found["wpAdmin"] = url
        elif "wordpress" in label:
            found["wpSlides"] = url
        elif "p&l template" in label or "profit & loss" in label:
            found["plTemplate"] = url
        elif "reimbursem" in label:
            found["reimbursementTracker"] = url
        elif "reporting standards" in label:
            found["reportingStandards"] = url
        elif "contract appendices" in label or label == "aepp":
            found["aeppAppendices"] = url
        elif "saf" in label or "student org_saf" in label:
            found["safGuidelines"] = url
    merged = dict(DEFAULT_LINKS)
    merged.update(found)
    return merged


def _extract_all_text(extracted: Dict[str, object]) -> str:
    chunks: List[str] = []
    for block in extracted.get("blocks", []):  # type: ignore[union-attr]
        if block["type"] == "paragraph":
            chunks.append(str(block["text"]))
        elif block["type"] == "table":
            for row in block["rows"]:  # type: ignore[index]
                chunks.append(" | ".join(str(c) for c in row))
    return "\n".join(chunks)


def validate_extracted(extracted: Dict[str, object], urls: Dict[str, str]) -> None:
    """Fail loudly if extraction lost a critical piece of source knowledge."""
    text = _extract_all_text(extracted)
    required_phrases = [
        "Project Horizon",
        "Ms. Heid Chan",
        "30th Dec 2026",
        "13th Feb 2027",
        "20th-21st Feb 2027",
        "Deliverable 1: AHK Website",
        "Deliverable 2: Internal Lead & EP Tracker",
        "Deliverable 3: Financial Risk Report",
        "Mandatory Dashboard",
        "CC progress",
        "Profit & Loss Statement",
        "Revenue Maximization Discussion",
        "Scenario Risk Analysis",
        "Student Activities Fund",
    ]
    missing = [phrase for phrase in required_phrases if phrase not in text]
    if missing:
        raise RuntimeError(f"Extracted docx is missing expected content: {missing}")

    link_targets = {str(item["url"]) for item in extracted.get("links", [])}  # type: ignore[union-attr]
    required_url_keys = [
        "submissionFolder",
        "aiesecHk",
        "wpAdmin",
        "wpSlides",
        "plTemplate",
        "reimbursementTracker",
        "reportingStandards",
        "aeppAppendices",
        "safGuidelines",
    ]
    missing_urls = [urls[key] for key in required_url_keys if urls[key] not in link_targets]
    if missing_urls:
        raise RuntimeError(f"Hyperlinks missing from docx extraction: {missing_urls}")


def md_link(label: str, url: str) -> str:
    return f"[{label}]({url})"


def section(title: str, category: str, role_tags: str, keywords: str,
            action_links: List[Tuple[str, str]], body: str) -> str:
    lines = [
        f"## {title}",
        "",
        f"- **Category:** {category}",
        f"- **Role_Tags:** {role_tags}",
        f"- **Keywords:** {keywords}",
        "- **Action_Links:**",
    ]
    for label, url in action_links:
        lines.append(f"  - {md_link(label, url)}")
    lines.extend(["", body.strip(), ""])
    return "\n".join(lines)


def build_knowledge(extracted: Dict[str, object], docx_name: str) -> str:
    urls = _find_links_from_docx(extracted)
    validate_extracted(extracted, urls)
    u = urls

    sections: List[str] = []

    sections.append(section(
        "1. Project Horizon 概览与 Project Advisor (Session 2627 FLAIM)",
        "全部问题",
        "all, advisor",
        "Project Horizon, 项目概览, Overview, AIESEC in HSUHK, Session 2026-2027, 2627, FLAIM, Finance Legal Administration Information Management, Objective, 项目目标, skills, 技能, Ms. Heidi Chan, Ms. Heid Chan, Project Advisor, Expansion Vice President, FLAIM VP, 项目顾问, 交接, handover",
        [
            ("📄 Project Overview Doc", u["overviewDoc"]),
            ("📊 Proposal Gantt Chart (Google Sheet)", u["proposalSheet"]),
        ],
        f"""Project Horizon — AIESEC in HSUHK 2627 FLAIM（Finance, Legal, Administration, and Information Management）是 Session 2026–2027 的重点项目。

**项目目标 (Objective)：** 为强化 HSUHK 分会运营、顺畅交接与未来增长，成员将完成三项 Deliverables：为 Session 2728 上线而建的 **AHK WordPress Website**、一个带有 Dashboard 的内部 **Lead / CC / EP Tracker（优先使用 Google Apps Script）**，以及一份涵盖财务报表与无形非营利服务生存情景的 **Financial Risk Report**。过程中将培养 WordPress、自动化、财务报告、情景规划与协调能力，并建立 ownership、excellence 与 sustainability。

**Project Advisor：** Ms. Heid Chan（Tasksheet 亦写作 Ms. Heidi Chan），Expansion Vice President of Finance, Legal, Administration, and Information Management (FLAIM), Session 2026–2027。项目期间需与 Advisor 进行 bi-weekly catch-up。

**三项 Deliverables 与负责人 (PICs)：**
- Deliverable 1 — AHK WordPress Website (AIESEC in HSUHK)，PIC: **Janko**。
- Deliverable 2 — Internal Lead & EP Tracker (Google Apps Script)，PIC: **Henry**。
- Deliverable 3 — Financial Risk Report (As at 30 Nov 2026)，PIC: **Sylvain & Linda**。

**来源文件：** `{docx_name}`（AIESEC in HSUHK, Session 2026-2027, Project Horizon）。"""
    ))

    sections.append(section(
        "2. Project Timeline 时间线、Milestones 与 Submission Rules 交稿死线",
        "交稿与死线",
        "all, henry, sylvain_linda, advisor",
        "时间线, 时间表, Timeline, Milestones, 里程碑, Deadline, 死线, 截止日期, 交稿, 30 Dec 2026, 30日, 12月30日, 23:59, HKT, Proposal, Word Document, WhatsApp, Janko, 锁表, locked, bi-weekly, catch-up, Heidi Chan, 13 Feb 2027, 2月13日, Submission Folder, 00 | Submission Folder, Presentation Deck, ICON'27, 20-21 Feb 2027, Gantt Chart, 甘特图",
        [
            ("📊 打开 Proposal Google Sheet", u["proposalSheet"]),
            ("📁 00 | Submission Folder", u["submissionFolder"]),
            ("📄 Project Overview Doc", u["overviewDoc"]),
        ],
        f"""Project Horizon — AIESEC in HSUHK 2627 FLAIM 项目共有 5 个关键里程碑：

1. **2026 Dec W3 — Project Release：** 项目向 FLAIM 团队发布，公布 deliverables、PIC 与整体工作流程。
2. **30 Dec 2026 (23:59 HKT) — Submission Deadline for Project Proposal：** 所有 PIC 必须完成 Project Proposal。需要做两件事：(a) 在 **[Project Horizon] Project Proposal** Google Sheet 的 **FLAIM 分页** 填好 Task Breakdown、PIC、Start Date、End Date 与 Gantt timeline；(b) 撰写 **Proposal Word Document**（说明项目结构、执行计划与分工），并在 **30 Dec 2026 23:59 HKT 前通过 WhatsApp 发送给 Project Leader (Janko)**。**截止后 Google Sheet 会被锁定 (The sheet will be locked after deadline)。**
3. **2026 Dec W4 – 2027 Feb W2 — Bi-weekly Catch-up with Project Advisor：** 与 Project Advisor **Ms. Heidi Chan (Ms. Heid Chan, Expansion VP FLAIM)** 进行双周进度会议，汇报进度、blockers 与 upcoming milestones，并持续更新 Proposal Sheet 中的任务与日期。
4. **13 Feb 2027 — Submission Deadline for Project Deliverables：** 提交最终三项 deliverables，并**必须将 Presentation Deck 一并上传到 `00 | Submission Folder`**。
5. **20–21 Feb 2027 (ICON'27) — Project Presentation：** 在 ICON'27 进行 Project Horizon 最终 presentation，说明各项 deliverable 的成果、影响与下一步。

**交稿规则总结：** 30 Dec 2026 交 Proposal（Word Doc + Sheet timeline，WhatsApp 给 Janko）；之后每两周与 Advisor catch-up；13 Feb 2027 前把最终 deliverables 与 presentation deck 上传到 `00 | Submission Folder`；20–21 Feb 2027 在 ICON'27 汇报。"""
    ))

    sections.append(section(
        "3. Project Proposal 要求、Task Breakdown 与 Google Sheet 填表指南",
        "交稿与死线",
        "all, henry, sylvain_linda",
        "Project Proposal, 项目提案, 填表, Google Sheet, Proposal Sheet, FLAIM tab, FLAIM 分页, 锁表, locked, Task Breakdown, 任务拆解, Timeline Mapping, 时间映射, HR Allocation, PIC, 负责人, Gantt chart, 甘特图, Start Date, End Date, 起止日期, WhatsApp, Janko, 30 Dec 2026, 23:59, DD/MM/YYYY, Progress, Pending, In Progress, Done, 下拉菜单, 标签页, Rows",
        [
            ("📊 打开 Google Sheet (切到 FLAIM 页)", u["proposalSheet"]),
            ("📄 Project Overview Doc", u["overviewDoc"]),
        ],
        """Project Horizon — AIESEC in HSUHK 2627 FLAIM 的 **Project Proposal** 要求：

**三项 Proposal 要求：**
- **Task Breakdown：** 把每个 deliverable 拆解为可追踪、可执行的 task。
- **Timeline Mapping：** 为每个 task 标示 Start Date 与 End Date。
- **HR Allocation：** 为每个 task 指派 PIC（Person In Charge）。

**Instruction：** 在 **30 Dec 2026** 前填好对应的 Gantt chart（Proposal Google Sheet 的 **FLAIM 标签页**）中的 proposed timeline 与 HR allocation；截止后 sheet 会被锁定。同时准备 **Proposal Word Document** 解释项目结构、执行计划与分工，并透过 **WhatsApp 发给 Project Leader (Janko)**，必须在 30 Dec 2026 23:59 HKT 前完成。

**Google Sheet 表格结构：** 打开 `[Project Horizon] Project Proposal` 后，记得切换到底部蓝色的 `FLAIM` 标签页（不要填到 `oGX` 或 `TM`）。表格涵盖 **FLAIM Tab Rows 4–26**：Columns 包括 Deliverable、Task、PIC、Progress（Done 绿 / In Progress 黄 / Pending 红）、Start Date、End Date。

**填 FLAIM 页的 3 条铁律：**
1. **切对标签页：** 底部必须选蓝色的 `FLAIM`。
2. **善用下拉菜单：** `PIC` 与 `Progress` 列有预设下拉选项，直接点选不要手打。
3. **日期格式统一：** 所有 Start / End Dates 严格使用 `DD/MM/YYYY`（例如 `30/12/2026`）。

**角色分工速查：**
- **Janko（D1 AHK Website）：** 负责 **Rows 4–10**。
- **Henry（D2 Internal Lead & EP Tracker）：** 负责 **Rows 12–15**（填表指南标示的 4 项任务）。
- **Sylvain & Linda（D3 Financial Risk Report）：** 负责 **Rows 20–27**。"""
    ))

    sections.append(section(
        "4. FLAIM Proposal Sheet 逐行任务清单与 Member Row Assignments (Janko / Henry / Sylvain & Linda)",
        "全部问题",
        "all, henry, sylvain_linda, janko",
        "Rows 4–10, Rows 12–15, Rows 20–27, Rows 4–26, Row 4, Row 7, Row 11, Row 18, Row 19, Row 20, Row 26, Row 27, 填哪一行, 哪几行, which row, Janko 专属, Henry 专属, Sylvain & Linda 专属, AHK Website, Internal Lead & EP Tracker, Financial Risk Report, proposal, prototype, REST API, production build, Send handover package, handover package, idea proposal, Agent coding first shot, Sign in authentication, Codebase refinement, data collection, risk analysis, drafting report, Start Date, End Date, Columns E & F, PIC 列, 26/01/2027, 30/12/2026, DD/MM/YYYY, FLAIM tab, Google Sheet",
        [
            ("📊 打开 Google Sheet (切到 FLAIM 页)", u["proposalSheet"]),
            ("📄 Project Overview Doc", u["overviewDoc"]),
        ],
        """Project Horizon — AIESEC in HSUHK 2627 FLAIM 的 Proposal Sheet 是向 MC/AHK 汇报进度的总表，打开后先切到底部蓝色 `FLAIM` 标签页。以下是现场填表指南与 App 预览中的逐行任务：**

**Janko — AHK Website (WordPress - AIESEC in HSUHK)，Rows 4–10：**
- **Rows 4–6：** `prototype`、`REST API JS`、`production build` 已全部是 Done（绿色）。
- **Row 7：** `Send handover package`（Due `26/01/2027`）目前是 Pending（红色），需要重点跟进。
- **Rows 7–10：** handover & testing 任务，需确认 Heidi / MC / Linda / Sylvain / Henry 已被正确 tag 为 PIC。
- **需要维护：** 检查 PIC 列、维护 Progress 下拉菜单（In Progress / Done）、有任何排期变化时同步更新 Start / End Dates（`DD/MM/YYYY`）。

**Henry — Internal Lead & EP Tracker (Google Apps Script)，Rows 12–15：**
- 往下找表里名为 **Internal Lead & EP Tracker (Google Apps Script)** 的 Deliverable，**Rows 12–15 就是 Henry 的 4 项任务**：`idea proposal`、`Agent coding first shot`、`Sign in authentication`、`Codebase refinement`。
- 这 4 项目前都是 **In Progress（黄色）**，**但 Columns E & F（Start Date 和 End Date）现在完全是空的**。
- **马上补齐：** 在 Columns E & F 用 `DD/MM/YYYY` 格式（例如 `30/12/2026`）填上每项任务的 Start Date 和 End Date。同时记得在 `FLAIM` 分页填好 Proposal Word Doc 对应的 timeline 与 PIC。

**Sylvain & Linda — Financial Risk Report (As at 30 Nov)，Rows 20–27：**
- 往下滚动到 **Rows 20–27**，这就是 **Financial Risk Report (As at 30 Nov)** 区块（同样先切到蓝色 `FLAIM` 标签页）。
- **⚠️ Rows 20–27 目前完全是空的！** 请按 3 步补齐：
  1. **Column B (`Task`)：** 填入具体子任务，例如 data collection、risk analysis、drafting report。
  2. **Column C (`PIC`)：** 从下拉菜单分别选择 `Sylvain` 和 `Linda`。
  3. **Column D (`Progress`) 与日期：** 选择 `In Progress` / `Pending`，并补上 Start / End Dates（`DD/MM/YYYY`）。

**App 内 Proposal Sheet 预览的完整明细（Rows 4–26，供核对；以实时 Google Sheet 为准）：**
- **D1: AHK Website — Janko（Rows 4–10）**
  - Row 4: Proposal Word Doc & FLAIM sheet timeline（50%，2026-12-28 至 2026-12-30）
  - Row 5: Connect Stories & Blog to WP REST API + set base path（30%，2027-01-04 至 2027-01-15）
  - Row 6: Create page-hsuhk-home.php template & static homepage（0%，2027-01-11 至 2027-01-18）
  - Row 7: Run npm run build & upload dist/ to WP theme folder（0%，2027-01-18 至 2027-01-22）
  - Row 8: Verify mandatory AHK content & mobile responsiveness（0%，2027-01-22 至 2027-01-28）
  - Row 9: Handover Stories & Blog publishing SOP to MC（0%，2027-01-28 至 2027-01-31）
  - Row 10: Bi-weekly catch-up with Ms. Heidi Chan（0%，2026-12-29 至 2027-02-10）
- **D2: Lead & EP Tracker — Henry（Rows 11–18）**
  - Row 11: Draft Proposal Word Doc (system structure & fields)（40%，2026-12-28 至 2026-12-30）
  - Row 12: Fill FLAIM tab timeline for all proposal tasks（0%，2026-12-28 至 2026-12-30）
  - Row 13: Design Google Sheets backend schema & access roles（0%，2027-01-04 至 2027-01-15）
  - Row 14: Build Google Apps Script Web App shell（0%，2027-01-11 至 2027-01-25）
  - Row 15: Build Mandatory Dashboard (funnel counts)（0%，2027-01-18 至 2027-01-29）
  - Row 16: Build Lead Tracker with CC progress & follow-ups（0%，2027-01-25 至 2027-02-05）
  - Row 17: Build EP Tracker with role-based privacy controls（0%，2027-02-01 至 2027-02-10）
  - Row 18: UAT, testing, documentation & presentation deck（0%，2027-02-05 至 2027-02-13）
- **D3: Financial Risk Report — Sylvain & Linda（Rows 19–26）**
  - Row 19: Draft Proposal Word Doc (report framework & division)（30%，2026-12-28 至 2026-12-30）
  - Row 20: Fill FLAIM tab timeline for all proposal tasks（0%，2026-12-28 至 2026-12-30）
  - Row 21: Prepare P&L (accrual) & SOFP as at 30 Nov 2026（0%，2027-01-04 至 2027-01-18）
  - Row 22: Cross-check with Reimbursement Tracker & EP Tracker（0%，2027-01-11 至 2027-01-22）
  - Row 23: Build GFB-standard charts & area breakdowns（0%，2027-01-18 至 2027-01-29）
  - Row 24: Revenue Maximization (SAF funding, EP conversion)（0%，2027-01-25 至 2027-02-03）
  - Row 25: Scenario Risk Analysis (A/B/C) & mitigation reserves（0%，2027-02-01 至 2027-02-08）
  - Row 26: Final review & upload to 00 | Submission Folder（0%，2027-02-08 至 2027-02-13）"""
    ))

    sections.append(section(
        "5. Deliverable 1 — AHK WordPress Website (AIESEC in HSUHK)",
        "全部问题",
        "all, janko",
        "Deliverable 1, D1, AHK Website, WordPress, AIESEC in HSUHK, Session 2728, MC handover, About, Intro, Contact, Location, 电话, 地址, Structure, 组织架构, oGX, BM, Branding & Marketing, FLAIM, TM, Talent Management, Sign-up Link, Sign-up CTA, apply link, recruitment, 报名链接, aiesec.hk, wp-admin, Basics of WordPress, Row 7, Send handover package, 26/01/2027, mobile responsiveness, Janko",
        [
            ("🌐 AIESEC Hong Kong (AHK) Website Reference", u["aiesecHk"]),
            ("🔐 AHK WordPress Admin", u["wpAdmin"]),
            ("🎞️ AHK BM 2526 | Basics of WordPress Slides", u["wpSlides"]),
            ("📊 Open Proposal Sheet (D1 rows 4–10)", u["proposalSheet"]),
        ],
        """Project Horizon — AIESEC in HSUHK 2627 FLAIM 的 **Deliverable 1：AHK Website (WordPress - AIESEC in HSUHK)**，PIC 为 **Janko**。

**目标：** 在 AHK 提供的 WordPress 网站上建立 AIESEC in HSUHK 页面，向访客介绍分会，并由 VP 交接给 MC 在 **Session 2728** 上线。AHK 负责 host 该网站，请参考其他大学 LC 的页面作为示例。

**Website 必须包含 4 个部分：**
1. **About / Intro to AIESEC in HSUHK：** 简洁清晰介绍 AIESEC in HSUHK 是谁，以及 members / EPs 会获得什么体验。
2. **Contact & Location：** 列出 AIESEC in HSUHK 的 **电话 (phone number)** 与 **地点 (location)** 详情（含与 VP 及 AHK 确认的 AHK/HSUHK 联络资料）。
3. **Structure：** 清楚拆解 HSUHK 的组织架构与部门，例如 **oGX**、**Branding & Marketing (BM)**、**FLAIM**、**Talent Management (TM)**。
4. **Sign-up Link：** 显眼的 **call-to-action button/link**，引导申请者前往 recruitment / application form。

**Action Steps：**
- 先草拟页面文案与 section layout，并与 VP 及 AHK 确认准确的 HSUHK 电话、地点、组织架构与申请详情。
- 在 AHK 的 WordPress 环境内干净地建置页面（使用简单 blocks/sections，方便 MC 日后编辑）。
- 交接前测试所有链接、手机版排版与按钮，然后 handover 给 MC 准备 Session 2728 上线。

**目前进度与待办（App 内 D1 清单）：** 前端 3D Vite Codebase（`HTML/JS/CSS + a320_takeoff_scene.glb`）已完成，约 90% Ready，余下是 WordPress 迁移与测试：把 `Stories & Blog` 改成透过 WordPress REST API 动态抓取（`/wp-json/wp/v2/posts?per_page=3&_embed`）并在 `vite.config.js` 设 `base: './'`；运行 `npm run build` 把 `dist/` 上传到 `/wp-content/themes/[theme-name]/hsuhk-3d-app/`；建立 `page-hsuhk-home.php` 模板（`Template Name: AIESEC HSUHK 3D Home`）并设为 Static Homepage；验证必填 AHK content 与手机适配；向 MC 交接非技术版 Stories & Blog 发布 SOP。Proposal Sheet 中 Row 7 的 `Send handover package`（Due `26/01/2027`）目前是 Pending。"""
    ))

    sections.append(section(
        "6. Deliverable 2 — Internal Lead & EP Tracker (Google Apps Script)",
        "Henry 专属",
        "all, henry",
        "Deliverable 2, D2, Internal Lead & EP Tracker, Google Apps Script, Apps Script, Google Sheets, Notion, Mandatory Dashboard, 数据看板, Dashboard, funnel, Lead Tracker, Lead Tracker with CC Progress, CC Progress, CC, Consultant Chat, CC scheduled, CC done, follow-up, EP Tracker, EP progress, broken formulas, delayed AHK sheets, 卡顿, 公式损坏, Member Screening, 2627, privacy, 权限隔离, restricted fields, hidden questions, 敏感字段, User Friendly, Henry 专属, Proposal, prototype, do not build, 4 parts, system architecture, 系统架构, UAT, Rows 12–15",
        [
            ("📊 Open Proposal Sheet (D2 rows 12–15)", u["proposalSheet"]),
            ("📄 Project Overview Doc", u["overviewDoc"]),
        ],
        """Project Horizon — AIESEC in HSUHK 2627 FLAIM 的 **Deliverable 2：Internal Lead & EP Tracker (Google Apps Script)**，PIC 为 **Henry**。

**目标：** 构建一个 **User Friendly、干净、有效率** 的内部 Lead 与 EP 进度追踪系统，解决原本 AHK Google Sheets 卡顿、延迟、公式损坏 (broken, delayed AHK Google Sheet tracking) 的问题。格式可采用 **Google Apps Script**（优先）、Google Sheets、Notion 或任何合适软件；建议以 Google Apps Script 网页端连接 Google Sheets 作为干净的数据后台。

**Tracker 必须包含：**
1. **Mandatory Dashboard：** 清楚的视觉化 Dashboard，一眼看出整体 Lead 与 EP 进度、关键数量 / funnel stages（Leads → CC Scheduled/Done → EP Sign-ups → Approved）与当前状态。
2. **Lead Tracker (with CC Progress)：** 追踪 Lead 的各个阶段，并明确包含 **CC progress**（Consultant Chat：CC scheduled / CC done 与 follow-up status），同时记录 lead progression。
3. **EP Tracker：** 干净地追踪 EP 进度与状态更新，不能有延迟或公式损坏。

**权限隔离与隐私模型：** 参考 **Member Screening (HSUHK Member Screening 2627)** 工具的设计与隐私模型——一般成员 (General Member) 看不到、也不应知道被问及的 restricted / confidential screening 字段；只有 Exco / Admin 角色可查看敏感筛选资料。Tracker 的 member-facing views 必须隐藏 restricted questions/fields，同时让一般成员看到自己需要的 EP 状态。

**Action Steps（最终交付）：**
- 先与 VP 确认准确的 Lead stages、CC tracking fields、EP fields，以及需要隐藏/限制的字段。
- 用 Google Apps Script（连接干净的数据存储）建立 tracker 与 Dashboard，确保一般成员视图隐藏 restricted fields。
- 用 sample / real records 测试，确认 Dashboard 与 CC/EP progress 更新顺畅、没有 lag 或错误；完成 UAT、文件与 presentation deck。

**⚠️ 30 Dec 2026 Proposal 阶段的重要规则：**
- **不需要、千万不要现在写代码做 Prototype！** 12/30 只需要交 **Proposal Word Document** 与填好 Google Sheet timeline，说明你打算如何设计系统即可。
- Proposal 建议包含 4 个部分：(1) **系统架构** — Google Apps Script 网页端连接 Google Sheets，解决原有卡顿与公式损坏；(2) **Mandatory Dashboard** — Lead 数量、CC 进度、EP 转化漏斗；(3) **Lead Tracker & EP Tracker** — 记录 Lead 阶段、CC 预约/完成状态与 EP 进度；(4) **权限隔离设计** — 参考 Member Screening 工具，对普通成员隐藏敏感/限制级筛选问题。
- **Henry 的 FLAIM Sheet 区域：** **Rows 12–15**，对应 Deliverable 名称为 **Internal Lead & EP Tracker (Google Apps Script)**，4 项任务（`idea proposal`、`Agent coding first shot`、`Sign in authentication`、`Codebase refinement`）目前是 In Progress，但 Columns E & F 的 Start / End Date 目前是空的，需马上用 `DD/MM/YYYY` 补齐。"""
    ))

    sections.append(section(
        "7. Deliverable 3 — Financial Risk Report: 财务报表与 Revenue Maximization (As at 30 Nov 2026)",
        "Sylvain & Linda 专属",
        "all, sylvain_linda",
        "Deliverable 3, D3, Financial Risk Report, 财务风险报告, As at 30 Nov 2026, 30 November 2026, 11月30日, Profit & Loss Statement, P&L, 损益表, accrual basis, Statement of Financial Position, SOFP, Balance Sheet, 资产负债表, Assets, Liabilities, Equity, Revenue Maximization, 创收讨论, SAF, Student Activities Fund, HSUHK SAF, 学生组织资助, university funding, conversion, collection, fee collection, EP conversion, non-profit, sustainability, GFB, AIESEC Reporting Standards, charts, area breakdowns, Reimbursement Master Tracker, EP Tracker, Sylvain & Linda, 2 statements, Rows 20–27, Rows 19–26",
        [
            ("📈 FLAIM P&L Template (gid=1958287083)", u["plTemplate"]),
            ("🧾 2627 HSU FLAIM Reimbursement Master Tracker (gid=0)", u["reimbursementTracker"]),
            ("📚 AIESEC International Reporting Standards (5. Reporting Standards)", u["reportingStandards"]),
            ("🎓 HSUHK SAF Funding Guidelines (PDF)", u["safGuidelines"]),
            ("📊 Open Proposal Sheet (D3 rows 20–27)", u["proposalSheet"]),
        ],
        """Project Horizon — AIESEC in HSUHK 2627 FLAIM 的 **Deliverable 3：Financial Risk Report as at 30 November 2026**，PIC 为 **Sylvain & Linda**。

**数据截止日：** 财务数据截至 **30 Nov 2026**；Proposal 于 **30 Dec 2026** 交，最终报告于 **13 Feb 2027** 前完成并上传至 `00 | Submission Folder`。

**报告必须包含两份核心财务报表 (2 reports required)：**
1. **Profit & Loss Statement (P&L 损益表)：** 以 **Accrual basis** 清楚准确汇总 revenues、expenses 与 net result（截至 30 Nov 2026）。
2. **Statement of Financial Position (SOFP / Balance Sheet 资产负债表)：** 展现 Assets = Liabilities + Equity 的财务状况（截至 30 Nov 2026），并需与 **Reimbursement Master Tracker** 及 **EP Tracker** 核对，按 **AIESEC GFB Reporting Standards** 制作视觉化 charts / area breakdowns（不要只贴原始表格）。

**Revenue Maximization Discussion（创收讨论）：** 需有专门段落讨论如何最大化收入，以支持非营利组织的可持续经营：
- 申请 **SAF (Student Activities Fund / HSUHK 学生组织资助 / university funding)**。
- 优化 **conversion 与 collection**（例如 Lead → EP conversion、fee collection 收款效率）。
- 探索适合 non-profit organization 的务实 funding / revenue avenues，维持长期 sustainability。

**报告三大核心板块：** (1) 两份财务报表（P&L + SOFP，截至 30 Nov 2026）；(2) Revenue Maximization Discussion（SAF、EP conversion、fee collection 与 non-profit sustainability）；(3) Scenario Risk Analysis（见下一节）。

**5 个官方参考文件：**
- Profit & Loss Statement + Statement of Financial Position 模板：FLAIM P&L Template（Google Sheet 已定位至 `gid=1958287083`）。
- Reimbursement Tracker：`2627 | HSU | FLAIM | Reimbursemnt Master Tracker`（Google Sheet `gid=0`）。
- AIESEC international reporting standards：`5. Reporting Standards` Google Drive folder。
- AEPP Contract Appendices：`Contract Appendices` Google Drive folder（用于 refund terms / AEPP contract 条款）。
- SAF 指引：`Student org_SAF_Application_Guidelines__effective from Sep 2025.pdf`。

**Proposal Sheet 区域：** Sheet guide 标示 **Rows 20–27** 为 Financial Risk Report (As at 30 Nov) 区块，目前完全是空的，需在 Column B 填 Task（如 data collection、risk analysis、drafting report）、Column C 选 `Sylvain` / `Linda`、Column D 选 Progress，并补 Start/End Dates（`DD/MM/YYYY`）；App 预览中对应明细为 Rows 19–26。"""
    ))

    sections.append(section(
        "8. Deliverable 3 — Scenario Risk Analysis 情景风险分析与 Mitigation 生存方案",
        "Sylvain & Linda 专属",
        "all, sylvain_linda",
        "Scenario Risk Analysis, 情景风险分析, Scenario A, Scenario B, Scenario C, Low oGX Performance, High Performance, 表现低迷, 高表现, cash flow shortfall, 现金流短缺, fixed costs, 固定成本, operational bottlenecks, 运营瓶颈, delivery delays, invoice pressures, 发票压力, EP crisis, EP 危机, sudden refund requests, 突发退款, AEPP contract, intangible service, 无形服务, non-profit, 非营利, survival, mitigation, 应对方案, cash reserves, 资金储备, cost controls, contingency planning, refund terms, 退款条款, steady operations, Rows 20–27, Rows 19–26",
        [
            ("🎓 HSUHK SAF Funding Guidelines (PDF)", u["safGuidelines"]),
            ("📚 AIESEC Reporting Standards", u["reportingStandards"]),
            ("📄 AEPP Contract Appendices (refund terms)", u["aeppAppendices"]),
            ("📈 FLAIM P&L Template", u["plTemplate"]),
            ("📊 Open Proposal Sheet (D3 rows 20–27)", u["proposalSheet"]),
        ],
        """Project Horizon — AIESEC in HSUHK 2627 FLAIM 的 **Deliverable 3 — Part 3：Scenario Risk Analysis (Intangible Non-Profit Service)**。

**核心前提：** Exchange projects 属于 **intangible service（无形服务）**，而 AIESEC 是 **non-profit-making organization（非营利组织）**，因此没有实体库存可抵押，收入高度依赖 EP 申请、approval、收款与退款条款，现金流对 performance 波动非常敏感。

**必须分析的绩效与危机情景：**
- **Scenario A — Low oGX Performance（oGX / EP 表现低迷）：** 当 exchange project 的 sign-ups、applications、approvals 数量偏低时，出现 **cash flow tightness / shortfalls（现金流短缺）**，难以覆盖 fixed costs。需分析如何维持基本运营、控制固定成本、保留 cash reserves。
- **Scenario B — High Performance（表现过高）：** 当 sign-ups / approvals 数量高时，反而出现 **operational / delivery / cost / invoice pressures（运营瓶颈、交付延迟、成本与发票压力）**，需分析 capacity planning、交付排期、开票与收款流程是否能承受。
- **Scenario C — EP Crisis & Refunds / Sudden Financial Crises（EP 危机与突发退款）：** EP 突发状况、**sudden refund requests**（需参考 **AEPP Contract Appendices** 的合约条款）、以及突发 internal / external financial crises 对现金流的冲击。需订明 **clear refund terms / criteria**、处理流程与资金缓冲。

**Hints（必须提出的 survival & mitigation steps）：**
- 清楚定义 **refund terms / criteria**（退款条件与期限）。
- 建立 **cash reserves / cost controls（现金储备与成本控制）**。
- 制定 **contingency planning（应急预案）** 与 **steady operations（稳定运营）** 方案。
- 针对每个情景提出务实 survival / mitigation steps，确保 LC 能存活并保持 sustainability。

**参考文件：** AEPP Contract Appendices、Reimbursement Master Tracker、FLAIM P&L Template、AIESEC Reporting Standards、HSUHK SAF Guidelines。"""
    ))

    sections.append(section(
        "9. 官方 Reference Links 与 Google Sheet Tab URLs 总表",
        "全部问题",
        "all, henry, sylvain_linda, janko, advisor",
        "links, 参考文件, 链接, Google Sheet, Google Docs, URL, Proposal Sheet, Overview Doc, Submission Folder, P&L Template, gid, gid=1958287083, gid=0, Reimbursement Tracker, Reporting Standards, AEPP, Contract Appendices, SAF Guidelines, AIESEC Hong Kong, WordPress Admin, Basics of WordPress, FortiClient, ITSC VPN PDF",
        [
            ("📄 Project Overview Doc", u["overviewDoc"]),
            ("📊 [Project Horizon] Project Proposal (FLAIM tab)", u["proposalSheet"]),
            ("📁 00 | Submission Folder", u["submissionFolder"]),
            ("🌐 AIESEC Hong Kong", u["aiesecHk"]),
            ("🔐 AHK WordPress Admin", u["wpAdmin"]),
            ("🎞️ AHK BM 2526 | Basics of WordPress", u["wpSlides"]),
            ("📈 FLAIM P&L Template (gid=1958287083)", u["plTemplate"]),
            ("🧾 Reimbursement Master Tracker (gid=0)", u["reimbursementTracker"]),
            ("📚 AIESEC 5. Reporting Standards", u["reportingStandards"]),
            ("📄 AEPP Contract Appendices", u["aeppAppendices"]),
            ("🎓 HSUHK SAF Funding Guidelines (PDF)", u["safGuidelines"]),
        ],
        """Project Horizon — AIESEC in HSUHK 2627 FLAIM 所有官方链接（仅使用以下已确认 URL，不要自行编造）：

| 用途 | 名称 | URL |
| --- | --- | --- |
| 项目总览 | Project Overview Doc | `""" + u["overviewDoc"] + """` |
| Proposal 填表/Gantt | [Project Horizon] Project Proposal（切到 FLAIM 页） | `""" + u["proposalSheet"] + """` |
| 最终交付上传 | 00 \\| Submission Folder | `""" + u["submissionFolder"] + """` |
| AHK 网站参考 | AIESEC Hong Kong | `""" + u["aiesecHk"] + """` |
| WordPress 后台 | AHK WordPress Admin | `""" + u["wpAdmin"] + """` |
| WordPress 指南 | AHK BM 2526 \\| Basics of WordPress | `""" + u["wpSlides"] + """` |
| 财务报表模板 | FLAIM P&L Template（tab gid=1958287083） | `""" + u["plTemplate"] + """` |
| 报销总表 | 2627 HSU FLAIM Reimbursement Master Tracker（tab gid=0） | `""" + u["reimbursementTracker"] + """` |
| AIESEC 报告标准 | 5. Reporting Standards folder | `""" + u["reportingStandards"] + """` |
| AEPP 合约附录 | Contract Appendices | `""" + u["aeppAppendices"] + """` |
| SAF 资助指引 | Student org SAF Application Guidelines PDF | `""" + u["safGuidelines"] + """` |

**Google Sheet tab gid 提醒：** Proposal Sheet 打开后手动切换到 `FLAIM` 标签页；FLAIM P&L Template 链接已定位 `gid=1958287083`；Reimbursement Master Tracker 链接已定位 `gid=0`。"""
    ))

    sections.append(section(
        "10. HSUHK Mac VPN 指南（在内地打不开 Google 表格时）",
        "Sylvain & Linda 专属",
        "all, sylvain_linda",
        "VPN, HSUHK VPN, Mac VPN, 在内地打不开 Google 表格, Google Sheet 打不开, FortiClient, SSL-VPN, sslvpn.hsu.edu.hk, HSUHK, 恒大邮箱, hsu.edu.hk, M365, SAML Login, SSO, FortiClientPacketFilter, 完全磁盘访问权限, 网络扩展, 登录项, ITSC, 排坑, 复制地址, 443, Sylvain 专属",
        [
            ("⬇️ 下载 FortiClient (Mac 版)", u["forticlientMac"]),
            ("📄 查看 ITSC 官方 PDF 指引", u["itscVpnPdf"]),
            ("📊 打开 Proposal Google Sheet", u["proposalSheet"]),
        ],
        """Project Horizon — AIESEC in HSUHK 2627 FLAIM 的 HSUHK Mac VPN 教程（Sylvain 在内地打不开 Google 表格时使用）：

**第 1 步（共 4 步）：下载安装软件**
- 点击下载 **FortiClient Mac 安装包**（无需翻墙即可直接下载）。
- 双击安装包完成安装；弹出系统提示时一路点「允许 / Allow」或「好 / OK」。
- 打开软件，勾选协议框，点「I accept」进入主界面。

**第 2 步（共 4 步）：填写 HSUHK VPN 资料**
- VPN 类型：`SSL-VPN`；Connection Name：`HSUHK`；Remote Gateway（服务器地址）：`sslvpn.hsu.edu.hk`；Port：`443`（勾选 Customize port 后填写）。
- 必勾两个选项：`Enable Single Sign On (SSO) for VPN Tunnel` 与 `Use external browser as user-agent for saml user authentication`。
- 填完点蓝色「Save」保存。

**第 3 步（共 4 步）：登录恒大 M365 账号**
- 回到 FortiClient 主界面，确认 `VPN Name` 选的是 **HSUHK**，点「SAML Login」。
- 浏览器弹出后输入恒大邮箱（`xxxxxx@hsu.edu.hk`）和 M365 密码。
- 切回 FortiClient，看到「VPN Connected」且按钮变成红色「Disconnect」即连接成功，可打开 Google Sheets。

**第 4 步（排坑指南）：遇到报错或一直转圈**
- 开启完全磁盘访问权限：系统设置 > 隐私与安全性 > 完全磁盘访问权限，打开 `FortiClient`、`fctservctl2`、`fmon2`。
- macOS 14+：系统设置 > 通用 > 登录项与扩展，启用 `FortiClientAgent.app` 与 `Fortinet, Inc.`；在「网络扩展」点 `ⓘ`，确保 `FortiTray.app`、`FortiClientNetwork.app`、`FortiClientProxy`、`FortiClientPacketFilter` 全部开启。
- 遇到「添加 VPN 配置」「过滤网络内容」弹窗一律点「允许」；仍然报错就重启一次 Mac。"""
    ))

    header = f"""# Project Horizon — AIESEC in HSUHK 2627 FLAIM Knowledge Base

> RAG-optimized knowledge base generated from `{docx_name}` plus hardcoded operational rules in the frontend (`horizonData.js`, `SheetGuideCard.jsx`, `VpnTutorialCard.jsx`).
> Generator: `backend/scripts/doc_to_knowledge.py`. Do not hand-edit this file; re-run the generator after editing the source `.docx`.

"""
    return header + "\n".join(sections)


def find_docx(docs_dir: Path, explicit: Optional[str]) -> Path:
    if explicit:
        path = Path(explicit)
        if not path.is_absolute():
            path = (ROOT / path).resolve()
        if not path.exists():
            raise SystemExit(f"DOCX not found: {path}")
        return path
    candidates = sorted(docs_dir.glob("*.docx"))
    if not candidates:
        # Backward compatibility with the original folder typo "backend/ docs".
        alt = BACKEND_DIR / " docs"
        if alt.exists():
            candidates = sorted(alt.glob("*.docx"))
    if not candidates:
        raise SystemExit(f"No .docx found in {docs_dir}")
    return candidates[0]


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--docx", help="Path to the source .docx")
    parser.add_argument(
        "--out",
        default=str(DEFAULT_DOCS_DIR / "knowledge.md"),
        help="Output knowledge.md path",
    )
    parser.add_argument(
        "--extracted-out",
        default=str(DEFAULT_DOCS_DIR / "doc_extracted.txt"),
        help="Optional plain-text audit dump of extracted paragraphs/tables/links",
    )
    args = parser.parse_args()

    docx_path = find_docx(DEFAULT_DOCS_DIR, args.docx)
    extracted = extract_docx(docx_path)
    urls = _find_links_from_docx(extracted)
    validate_extracted(extracted, urls)

    out_path = Path(args.out)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    knowledge = build_knowledge(extracted, docx_path.name)
    out_path.write_text(knowledge, encoding="utf-8")

    audit_path = Path(args.extracted_out)
    audit_lines = [f"SOURCE: {docx_path}", ""]
    for block in extracted["blocks"]:
        if block["type"] == "paragraph":
            prefix = "- " if block.get("bullet") else ""
            audit_lines.append(prefix + str(block["text"]))
        else:
            audit_lines.append("=== TABLE ===")
            for row in block["rows"]:
                audit_lines.append(" | ".join(str(cell) for cell in row))
            audit_lines.append("=== END TABLE ===")
            audit_lines.append("")
    audit_lines.append("=== HYPERLINKS ===")
    for link in extracted["links"]:
        audit_lines.append(f"- {link['label']}: {link['url']}")
    audit_path.write_text("\n".join(audit_lines) + "\n", encoding="utf-8")

    print(f"Source DOCX      : {docx_path}")
    print(f"Extracted blocks : {len(extracted['blocks'])}")
    print(f"Extracted links  : {len(extracted['links'])}")
    print(f"Knowledge written: {out_path} ({len(knowledge)} chars)")
    print(f"Audit written    : {audit_path}")


if __name__ == "__main__":
    main()
