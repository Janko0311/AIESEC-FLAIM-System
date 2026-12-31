#!/usr/bin/env python3
"""Ingest backend/docs/knowledge.md into persistent ChromaDB.

Usage:
    python backend/ingest.py
    python backend/ingest.py --query "Henry Rows 12-15" --category "Henry 专属"
"""

from __future__ import annotations

import argparse
import hashlib
import json
import re
from pathlib import Path
from typing import Any, Dict, List, Tuple

from rag_utils import (
    CHROMA_PATH,
    COLLECTION_NAME,
    EMBEDDING_DIM,
    KNOWLEDGE_PATH,
    embed_texts,
    embedding_signature,
    get_chroma_client,
    retrieve_chunks,
)

LINK_RE = re.compile(r"\[([^\]]+)\]\(([^)]+)\)")
META_LINE_RE = re.compile(r"^-\s+\*\*(Category|Role_Tags|Keywords|Action_Links):\*\*\s*(.*)$")


def estimate_tokens(text: str) -> int:
    return len(re.findall(r"[\u3400-\u9fff]|[A-Za-z0-9]+", text))


def parse_knowledge(path: Path) -> List[Dict[str, Any]]:
    raw = path.read_text(encoding="utf-8")
    parts = re.split(r"(?m)^##\s+", raw)
    sections: List[Dict[str, Any]] = []

    for part in parts[1:]:
        lines = part.splitlines()
        if not lines:
            continue
        title = lines[0].strip()
        meta: Dict[str, Any] = {
            "category": "全部问题",
            "role_tags": "all",
            "keywords": "",
            "action_links": [],
        }
        i = 1
        # Metadata block = lines until the first blank line after title.
        while i < len(lines) and not lines[i].strip():
            i += 1
        in_links = False
        while i < len(lines):
            line = lines[i]
            if not line.strip():
                i += 1
                break
            m = META_LINE_RE.match(line.strip())
            if m:
                key, value = m.group(1), m.group(2).strip()
                in_links = key == "Action_Links"
                if key == "Category":
                    meta["category"] = value
                elif key == "Role_Tags":
                    meta["role_tags"] = value
                elif key == "Keywords":
                    meta["keywords"] = value
                i += 1
                continue
            if in_links and line.lstrip().startswith("-"):
                for label, url in LINK_RE.findall(line):
                    meta["action_links"].append({"label": label.strip(), "url": url.strip()})
                i += 1
                continue
            # Unexpected metadata text: stop metadata block and keep as body.
            break

        body = "\n".join(lines[i:]).strip()
        sections.append(
            {
                "title": title,
                "meta": meta,
                "body": body,
            }
        )
    return sections


def split_section(section: Dict[str, Any], max_tokens: int = 800) -> List[Dict[str, Any]]:
    """Keep cohesive sections intact; sub-chunk oversized ones with full header context."""
    body = section["body"]
    full_text = f"## {section['title']}\n\n{body}\n\nMetadata: {section['meta']}"
    if estimate_tokens(full_text) <= max_tokens:
        return [{"title": section["title"], "part": 1, "body": body}]

    # Split on markdown sub-headings or bullet boundaries, keeping paragraphs cohesive.
    blocks = [b.strip() for b in re.split(r"\n\s*\n", body) if b.strip()]
    if len(blocks) == 1:
        blocks = [line for line in body.splitlines() if line.strip()]

    chunks: List[Dict[str, Any]] = []
    current: List[str] = []
    current_tokens = estimate_tokens(section["title"])

    def flush() -> None:
        nonlocal current, current_tokens
        if current:
            chunks.append(
                {
                    "title": section["title"],
                    "part": len(chunks) + 1,
                    "body": "\n\n".join(current),
                }
            )
            current = []
            current_tokens = estimate_tokens(section["title"])

    for block in blocks:
        block_tokens = estimate_tokens(block)
        if current and current_tokens + block_tokens > max_tokens:
            flush()
        if block_tokens > max_tokens:
            # Split huge block by lines/sentences.
            pieces = re.split(r"(?<=[。.!?；;])\s*|\n", block)
            buf: List[str] = []
            buf_tokens = 0
            for piece in pieces:
                if not piece.strip():
                    continue
                p_tokens = estimate_tokens(piece)
                if buf and buf_tokens + p_tokens > max_tokens:
                    chunks.append(
                        {
                            "title": section["title"],
                            "part": len(chunks) + 1,
                            "body": "\n".join(buf),
                        }
                    )
                    buf = []
                    buf_tokens = 0
                buf.append(piece.strip())
                buf_tokens += p_tokens
            if buf:
                current.append("\n".join(buf))
                current_tokens += buf_tokens
        else:
            current.append(block)
            current_tokens += block_tokens
    flush()

    # Make each sub-chunk self-contained by repeating the section context + metadata.
    meta = section["meta"]
    links_text = "\n".join(
        f"  - [{link['label']}]({link['url']})" for link in meta["action_links"]
    )
    prefix = (
        f"Project Horizon — AIESEC in HSUHK 2627 FLAIM\n"
        f"Section: {section['title']} (Part {{part}}/{{total}})\n"
        f"Category: {meta['category']} | Role_Tags: {meta['role_tags']}\n"
        f"Keywords: {meta['keywords']}\n"
        f"Action_Links:\n{links_text}\n\n"
    )
    for chunk in chunks:
        chunk["body"] = (
            f"## {section['title']}\n\n"
            + prefix.format(part=chunk["part"], total=len(chunks))
            + chunk["body"]
        )
    return chunks


def deterministic_id(title: str, part: int) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-")
    slug = slug[:48] or "section"
    digest = hashlib.sha1(title.encode("utf-8")).hexdigest()[:10]
    return f"ph-{slug}-{digest}-p{part}"


def build_records(sections: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    records: List[Dict[str, Any]] = []
    for section in sections:
        chunks = split_section(section)
        meta = section["meta"]
        for chunk in chunks:
            title = section["title"]
            part = chunk["part"]
            document = chunk["body"] if len(chunks) > 1 else (
                f"## {title}\n\n{chunk['body']}\n\n"
                f"Category: {meta['category']}\n"
                f"Role_Tags: {meta['role_tags']}\n"
                f"Keywords: {meta['keywords']}"
            )
            if len(chunks) > 1:
                # Prefix already contains metadata, append body only once.
                pass
            metadata = {
                "section_title": title,
                "chunk_part": part,
                "chunk_total": len(chunks),
                "category": meta["category"],
                "role_tags": meta["role_tags"],
                "keywords": meta["keywords"],
                "action_links": json.dumps(meta["action_links"], ensure_ascii=False),
                "source": "backend/docs/knowledge.md",
            }
            records.append(
                {
                    "id": deterministic_id(title, part),
                    "document": document,
                    "metadata": metadata,
                }
            )
    return records


def ingest(prune: bool = True) -> None:
    if not KNOWLEDGE_PATH.exists():
        raise SystemExit(
            f"knowledge.md not found at {KNOWLEDGE_PATH}. Run backend/scripts/doc_to_knowledge.py first."
        )

    sections = parse_knowledge(KNOWLEDGE_PATH)
    if not sections:
        raise SystemExit("No '## ' sections found in knowledge.md")

    records = build_records(sections)
    print(f"Knowledge file   : {KNOWLEDGE_PATH}")
    print(f"Sections parsed  : {len(sections)}")
    print(f"Chunks generated : {len(records)}")
    print(f"Embedding        : {embedding_signature()}")

    client = get_chroma_client()
    existing = None
    try:
        existing = client.get_collection(COLLECTION_NAME)
    except Exception:
        existing = None
    if existing is not None:
        sig = (existing.metadata or {}).get("embedding_signature")
        if sig and sig != embedding_signature():
            print(f"Embedding signature changed ({sig} -> {embedding_signature()}); recreating collection.")
            client.delete_collection(COLLECTION_NAME)
            existing = None

    collection = client.get_or_create_collection(
        name=COLLECTION_NAME,
        metadata={"hnsw:space": "cosine", "embedding_signature": embedding_signature()},
    )

    documents = [r["document"] for r in records]
    embeddings = embed_texts(documents)
    ids = [r["id"] for r in records]
    metadatas = [r["metadata"] for r in records]

    collection.upsert(
        ids=ids,
        documents=documents,
        metadatas=metadatas,
        embeddings=embeddings,
    )

    if prune and existing is not None:
        existing_ids = set(collection.get(include=[])["ids"])
        stale = sorted(existing_ids - set(ids))
        if stale:
            collection.delete(ids=stale)
            print(f"Pruned stale chunks: {len(stale)}")

    count = collection.count()
    print(f"ChromaDB path    : {CHROMA_PATH}")
    print(f"Collection       : {COLLECTION_NAME}")
    print(f"Indexed chunks   : {count}")
    print(f"Embedding dim    : {EMBEDDING_DIM}")
    print("Ingest complete ✓")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--no-prune", action="store_true", help="Keep stale chunk ids")
    parser.add_argument("--query", help="Run a sample retrieval after ingest")
    parser.add_argument("--category", default=None, help="Optional category filter for --query")
    args = parser.parse_args()

    ingest(prune=not args.no_prune)

    if args.query:
        results = retrieve_chunks(args.query, category=args.category, n_results=4)
        print("\n=== Retrieval test ===")
        print(f"Query: {args.query} (category={args.category})")
        for idx, row in enumerate(results, 1):
            meta = row["metadata"]
            print(f"\n[{idx}] {meta.get('section_title')} | category={meta.get('category')} | distance={row['distance']:.4f}")
            print(row["document"][:360].replace("\n", " ") + "...")


if __name__ == "__main__":
    main()
