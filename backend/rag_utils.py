"""Shared configuration, embedding, retrieval and LLM helpers for Project Horizon RAG."""

from __future__ import annotations

import hashlib
import json
import math
import os
import re
from pathlib import Path
from typing import Any, Dict, Iterable, List, Optional, Sequence, Tuple
from urllib.parse import urlparse

from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parent
# Reload both env files with override=True so updated values take effect
# immediately. Load root .env first, then backend/.env so backend-specific
# values have final precedence.
load_dotenv(BACKEND_DIR.parent / ".env", override=True)
load_dotenv(BACKEND_DIR / ".env", override=True)


def normalize_openai_base_url(raw_url: str) -> str:
    """Normalize provider base URLs, fixing OpenRouter's missing /api/v1."""
    url = (raw_url or "").strip().rstrip("/")
    if not url:
        return "https://api.openai.com/v1"
    parsed = urlparse(url)
    host = (parsed.netloc or "").lower()
    if host == "openrouter.ai" or host.endswith(".openrouter.ai"):
        path = (parsed.path or "").rstrip("/")
        if path in {"", "/api"}:
            return "https://openrouter.ai/api/v1"
        return f"https://{parsed.netloc}{path}".rstrip("/")
    return url


CHROMA_PATH = str((BACKEND_DIR / os.getenv("CHROMA_PATH", "./chroma_db")).resolve())
COLLECTION_NAME = os.getenv("COLLECTION_NAME", "project_horizon_kb")
KNOWLEDGE_PATH = (BACKEND_DIR / os.getenv("KNOWLEDGE_PATH", "./docs/knowledge.md")).resolve()

EMBEDDING_PROVIDER = os.getenv("EMBEDDING_PROVIDER", "local").strip().lower()
EMBEDDING_MODEL = os.getenv("EMBEDDING_MODEL", "").strip()
EMBEDDING_DIM = int(os.getenv("EMBEDDING_DIM", "384"))

OPENAI_API_KEY = os.getenv("OPENAI_API_KEY", "").strip()
OPENAI_BASE_URL = normalize_openai_base_url(
    os.getenv("OPENAI_BASE_URL", "https://api.openai.com/v1")
)
OPENAI_EMBEDDING_MODEL = os.getenv("OPENAI_EMBEDDING_MODEL", "text-embedding-3-small").strip()
OPENAI_CHAT_MODEL = os.getenv("OPENAI_CHAT_MODEL", "gpt-4o-mini").strip()
IS_OPENROUTER = "openrouter.ai" in OPENAI_BASE_URL.lower()
OPENROUTER_HEADERS = {
    "HTTP-Referer": os.getenv("OPENROUTER_HTTP_REFERER", "http://localhost:5173"),
    "X-Title": os.getenv("OPENROUTER_APP_TITLE", "Project Horizon Assistant"),
}
OPENROUTER_MAX_TOKENS = int(os.getenv("OPENROUTER_MAX_TOKENS", "4096"))
OPENROUTER_REASONING_EFFORT = os.getenv("OPENROUTER_REASONING_EFFORT", "low").strip().lower()
OPENROUTER_FREE_FALLBACK_MODELS = [
    # Required primary free fallbacks, in order.
    "z-ai/glm-5.3:free",
    "google/gemma-4-31b-it:free",
    "openrouter/free",
    # Additional currently active free models before the local fallback.
    "prime-intellect/intellect-4:free",
    "particle-ai/particle-1:free",
    "liquid/lfm-3-1.7b:free",
]


def openai_model_candidates() -> List[str]:
    """Configured model first, then active OpenRouter free fallbacks."""
    candidates: List[str] = []

    def add(model: str) -> None:
        model = (model or "").strip()
        if model and model not in candidates:
            candidates.append(model)

    add(OPENAI_CHAT_MODEL)
    if IS_OPENROUTER:
        for model in OPENROUTER_FREE_FALLBACK_MODELS:
            add(model)
    return candidates

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "").strip()
GEMINI_EMBEDDING_MODEL = os.getenv("GEMINI_EMBEDDING_MODEL", "gemini-embedding-001").strip()
GEMINI_CHAT_MODEL = os.getenv("GEMINI_CHAT_MODEL", "gemini-2.0-flash").strip()

# ------------------------- Hugging Face Router LLM --------------------------
# Accept all common Hugging Face token variable names. If none is present,
# honour an hf_-prefixed token stored under the legacy OPENAI_API_KEY name.
HF_ROUTER_BASE_URL = (os.getenv("HF_BASE_URL", "") or "").strip().rstrip("/")
if "router.huggingface.co" not in HF_ROUTER_BASE_URL:
    HF_ROUTER_BASE_URL = "https://router.huggingface.co/v1"

HF_TOKEN_ENV_NAMES = (
    "HF_TOKEN",
    "HUGGINGFACE_API_KEY",
    "HUGGINGFACEHUB_API_TOKEN",
    "HF_API_KEY",
    "HUGGING_FACE_HUB_TOKEN",
)


def _detect_hf_token() -> Tuple[str, str]:
    for name in HF_TOKEN_ENV_NAMES:
        value = os.getenv(name, "").strip()
        if value:
            return value, name
    openai_key = os.getenv("OPENAI_API_KEY", "").strip()
    if openai_key.startswith("hf_") or "huggingface" in os.getenv("OPENAI_BASE_URL", "").lower():
        return openai_key, "OPENAI_API_KEY"
    return "", ""


HF_TOKEN, HF_TOKEN_SOURCE = _detect_hf_token()
HF_CHAT_MODEL = os.getenv("HF_CHAT_MODEL", "").strip()
DEFAULT_HF_MODELS = [
    "Qwen/Qwen2.5-72B-Instruct",
    "deepseek-ai/DeepSeek-V3",
]


def hf_model_candidates() -> List[str]:
    """Ordered Hugging Face chat models to try, with configured model first."""
    candidates: List[str] = []
    for model in (
        HF_CHAT_MODEL,
        *DEFAULT_HF_MODELS,
        OPENAI_CHAT_MODEL if "/" in OPENAI_CHAT_MODEL else "",
    ):
        model = (model or "").strip()
        if model and model not in candidates:
            candidates.append(model)
    return candidates


def resolve_llm_provider() -> str:
    """Resolve the active LLM provider, auto-detecting the HF Router config."""
    provider = os.getenv("LLM_PROVIDER", "auto").strip().lower()
    if provider in {"huggingface", "huggingface_hub", "huggingfacehub", "hf", "hf-router"}:
        return "huggingface" if HF_TOKEN else "local"
    if provider in {"local", "none", "offline"}:
        return "local"
    if provider == "gemini":
        return "gemini" if GEMINI_API_KEY else "local"
    if provider in {"openai", "openai-compatible", "compatible"}:
        # OpenRouter / standard OpenAI configs take priority for an explicit
        # openai provider, even if an unrelated HF_TOKEN exists in the shell.
        if OPENAI_API_KEY:
            if OPENAI_API_KEY.startswith("hf_") or "huggingface" in OPENAI_BASE_URL.lower():
                return "huggingface"
            return "openrouter" if IS_OPENROUTER else "openai"
        return "huggingface" if HF_TOKEN else "local"
    if provider == "auto":
        if HF_TOKEN:
            return "huggingface"
        if OPENAI_API_KEY:
            return "openrouter" if IS_OPENROUTER else "openai"
        if GEMINI_API_KEY:
            return "gemini"
        return "local"
    return "local"


LLM_PROVIDER = resolve_llm_provider()
LLM_TEMPERATURE = float(os.getenv("LLM_TEMPERATURE", "0.15"))
LLM_MAX_TOKENS = int(os.getenv("LLM_MAX_TOKENS", "1800"))
CORS_ORIGINS = [o.strip() for o in os.getenv("CORS_ORIGINS", "*").split(",") if o.strip()]


CATEGORIES = [
    "全部问题",
    "交稿与死线",
    "Henry 专属",
    "Sylvain & Linda 专属",
    "Janko 专属",
]

PINNED_PROMPT = "🙋‍♂️ 必看：这个 Google 表格是什么？你是谁、该填哪一行？点我手把手教你！"

STARTERS: List[Dict[str, Any]] = [
    {
        "id": "sheet-guide",
        "category": "填表指南",
        "question": PINNED_PROMPT,
        "featured": True,
        "pinned": True,
    },
    {
        "id": "q1",
        "category": "交稿与死线",
        "question": "📅 12月30日之前我到底要交什么？怎么交？",
        "featured": False,
    },
    {
        "id": "q5",
        "category": "交稿与死线",
        "question": "🗓️ 整个 Project Horizon 的时间线是怎样的？",
        "featured": False,
    },
    {
        "id": "q2",
        "category": "Henry 专属",
        "question": "💻 Henry 专属：我现在就要把 Lead & EP Tracker 做出来吗？",
        "featured": False,
    },
    {
        "id": "q-henry-rows",
        "category": "Henry 专属",
        "question": "📊 Henry 专属：我的 Rows 12–15 要填什么？Start / End Date 怎么补？",
        "featured": False,
    },
    {
        "id": "q3",
        "category": "Sylvain & Linda 专属",
        "question": "📊 Sylvain & Linda 专属：Financial Risk Report 要包含什么？参考文件在哪里？",
        "featured": False,
    },
    {
        "id": "q-sylvain-rows",
        "category": "Sylvain & Linda 专属",
        "question": "📋 Sylvain & Linda 专属：我们负责哪些 Rows？SAF 和风险情景怎么写？",
        "featured": False,
    },
    {
        "id": "q6",
        "category": "Sylvain & Linda 专属",
        "question": "🇨🇳 Sylvain 专属：在内地打不开 Google 表格？手把手教你用 Mac 连 HSUHK VPN",
        "featured": True,
        "kind": "vpn-tutorial",
    },
    {
        "id": "q4",
        "category": "Janko 专属",
        "question": "🌐 Janko 专属：AHK WordPress Website 目前的进度和待办是什么？",
        "featured": False,
    },
]


# ---------------------------------------------------------------------------
# Bilingual deterministic local embeddings
# ---------------------------------------------------------------------------

_TOKEN_RE = re.compile(r"[a-zA-Z0-9][a-zA-Z0-9_\-&/\.]*")
_CJK_RE = re.compile(r"[\u3400-\u9fff\uf900-\ufaff]")


def bilingual_tokens(text: str) -> List[str]:
    """Tokenize English words/phrases + Chinese unigrams/bigrams for retrieval."""
    lowered = text.lower()
    tokens: List[str] = []

    for word in _TOKEN_RE.findall(lowered):
        if len(word) > 1 or word.isdigit():
            tokens.append("w:" + word)
            if len(word) >= 4:
                tokens.append("wp:" + word[:4])

    cjk_chars = _CJK_RE.findall(lowered)
    for ch in cjk_chars:
        tokens.append("c:" + ch)
    for i in range(len(cjk_chars) - 1):
        tokens.append("cb:" + cjk_chars[i] + cjk_chars[i + 1])
    for i in range(len(cjk_chars) - 2):
        tokens.append("ct:" + cjk_chars[i] + cjk_chars[i + 1] + cjk_chars[i + 2])

    # Light normalization for common bilingual project terms.
    aliases = {
        "deadline": ["w:死线", "w:截止", "c:死", "c:线", "c:截", "c:止"],
        "截止": ["w:deadline"],
        "甘特图": ["w:gantt"],
        "gantt": ["w:甘特图"],
        "表格": ["w:sheet", "w:google"],
        "表单": ["w:sheet"],
        "sheet": ["w:表格", "w:google"],
        "提案": ["w:proposal"],
        "proposal": ["w:提案"],
        "退款": ["w:refund"],
        "refund": ["w:退款"],
        "报销": ["w:reimbursement"],
        "reimbursement": ["w:报销"],
    }
    for key, extras in aliases.items():
        if key in lowered:
            tokens.extend(extras)

    return tokens


def local_embed_text(text: str, dim: int = EMBEDDING_DIM) -> List[float]:
    vec = [0.0] * dim
    tokens = bilingual_tokens(text)
    if not tokens:
        return vec
    counts: Dict[str, int] = {}
    for tok in tokens:
        counts[tok] = counts.get(tok, 0) + 1
    for tok, count in counts.items():
        digest = hashlib.md5(tok.encode("utf-8")).digest()
        idx = int.from_bytes(digest[:4], "big") % dim
        sign = 1.0 if digest[4] % 2 == 0 else -1.0
        tf = 1.0 + math.log(count)
        # Longer CJK tokens / exact words carry slightly more signal.
        weight = 1.35 if tok.startswith(("cb:", "ct:", "wp:", "w:")) else 0.85
        vec[idx] += sign * tf * weight
    norm = math.sqrt(sum(v * v for v in vec))
    if norm > 0:
        vec = [v / norm for v in vec]
    return vec


def _embed_openai(texts: Sequence[str]) -> List[List[float]]:
    from openai import OpenAI  # lazy import

    model = EMBEDDING_MODEL or OPENAI_EMBEDDING_MODEL or "text-embedding-3-small"
    client = OpenAI(api_key=OPENAI_API_KEY, base_url=OPENAI_BASE_URL)
    response = client.embeddings.create(model=model, input=list(texts))
    return [list(item.embedding) for item in response.data]


def _embed_gemini(texts: Sequence[str]) -> List[List[float]]:
    import httpx

    model = EMBEDDING_MODEL or GEMINI_EMBEDDING_MODEL or "gemini-embedding-001"
    if not GEMINI_API_KEY:
        raise RuntimeError("GEMINI_API_KEY is not set")
    url = (
        f"https://generativelanguage.googleapis.com/v1beta/models/{model}:batchEmbedContents"
        f"?key={GEMINI_API_KEY}"
    )
    requests = [
        {
            "model": f"models/{model}",
            "content": {"parts": [{"text": text}]},
            "outputDimensionality": EMBEDDING_DIM,
        }
        for text in texts
    ]
    with httpx.Client(timeout=60) as client:
        res = client.post(url, json={"requests": requests})
        res.raise_for_status()
        data = res.json()
    return [list(item["values"]) for item in data["embeddings"]]


def _embed_sentence_transformers(texts: Sequence[str]) -> List[List[float]]:
    from sentence_transformers import SentenceTransformer  # optional dependency

    model_name = EMBEDDING_MODEL or "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2"
    model = SentenceTransformer(model_name)
    vectors = model.encode(list(texts), normalize_embeddings=True)
    return [list(map(float, vec)) for vec in vectors]


def embed_texts(texts: Sequence[str]) -> List[List[float]]:
    """Embed texts with the configured bilingual provider, falling back safely."""
    provider = EMBEDDING_PROVIDER
    if provider in {"openai", "openai-compatible", "compatible"} and OPENAI_API_KEY:
        return _embed_openai(texts)
    if provider == "gemini" and GEMINI_API_KEY:
        return _embed_gemini(texts)
    if provider in {"sentence_transformers", "sentence-transformers", "st"}:
        try:
            return _embed_sentence_transformers(texts)
        except Exception as exc:  # pragma: no cover - environment dependent
            print(f"[embedding] sentence-transformers unavailable ({exc}); using local bilingual fallback")
            return [local_embed_text(text) for text in texts]
    if provider == "auto":
        if OPENAI_API_KEY:
            try:
                return _embed_openai(texts)
            except Exception as exc:
                print(f"[embedding] OpenAI embedding failed ({exc}); falling back to local")
        if GEMINI_API_KEY:
            try:
                return _embed_gemini(texts)
            except Exception as exc:
                print(f"[embedding] Gemini embedding failed ({exc}); falling back to local")
    return [local_embed_text(text) for text in texts]


def embedding_signature() -> str:
    provider = EMBEDDING_PROVIDER
    if provider in {"openai", "openai-compatible", "compatible"} and OPENAI_API_KEY:
        return f"openai:{EMBEDDING_MODEL or OPENAI_EMBEDDING_MODEL}:{EMBEDDING_DIM}"
    if provider == "gemini" and GEMINI_API_KEY:
        return f"gemini:{EMBEDDING_MODEL or GEMINI_EMBEDDING_MODEL}:{EMBEDDING_DIM}"
    if provider in {"sentence_transformers", "sentence-transformers", "st"}:
        return f"st:{EMBEDDING_MODEL or 'paraphrase-multilingual-MiniLM-L12-v2'}"
    return f"local-bilingual-hash-v1:{EMBEDDING_DIM}"


# ---------------------------------------------------------------------------
# Chroma helpers
# ---------------------------------------------------------------------------

def get_chroma_client():
    import chromadb
    from chromadb.config import Settings

    return chromadb.PersistentClient(
        path=CHROMA_PATH,
        settings=Settings(anonymized_telemetry=False, allow_reset=False),
    )


def get_collection(create: bool = False):
    client = get_chroma_client()
    if create:
        return client.get_or_create_collection(
            name=COLLECTION_NAME,
            metadata={"hnsw:space": "cosine", "embedding_signature": embedding_signature()},
        )
    return client.get_collection(name=COLLECTION_NAME)


def parse_action_links(raw: Any) -> List[Dict[str, str]]:
    if not raw:
        return []
    if isinstance(raw, list):
        return [link for link in raw if isinstance(link, dict) and link.get("url")]
    try:
        data = json.loads(raw)
    except (TypeError, ValueError):
        return []
    if isinstance(data, list):
        return [link for link in data if isinstance(link, dict) and link.get("url")]
    return []


def keyword_overlap_score(query: str, document: str, keywords: str = "") -> float:
    q_tokens = set(bilingual_tokens(query))
    if not q_tokens:
        return 0.0
    d_tokens = set(bilingual_tokens(document + " " + keywords))
    overlap = len(q_tokens & d_tokens)
    return overlap / max(len(q_tokens), 1)


def retrieve_chunks(
    query: str,
    category: Optional[str] = None,
    n_results: int = 4,
) -> List[Dict[str, Any]]:
    """Retrieve top chunks with optional category metadata filtering + reranking."""
    collection = get_collection(create=False)
    total = collection.count()
    if total == 0:
        return []

    query_embedding = embed_texts([query])[0]
    category = (category or "").strip()
    specific = category in {"交稿与死线", "Henry 专属", "Sylvain & Linda 专属", "Janko 专属"}

    def _query(where: Optional[Dict[str, Any]], k: int) -> List[Dict[str, Any]]:
        kwargs: Dict[str, Any] = {
            "query_embeddings": [query_embedding],
            "n_results": min(k, total),
            "include": ["documents", "metadatas", "distances"],
        }
        if where:
            kwargs["where"] = where
        raw = collection.query(**kwargs)
        rows: List[Dict[str, Any]] = []
        ids = raw.get("ids", [[]])[0]
        docs = raw.get("documents", [[]])[0]
        metas = raw.get("metadatas", [[]])[0]
        dists = raw.get("distances", [[]])[0]
        for i, chunk_id in enumerate(ids):
            rows.append(
                {
                    "id": chunk_id,
                    "document": docs[i] if i < len(docs) else "",
                    "metadata": metas[i] if i < len(metas) and metas[i] else {},
                    "distance": float(dists[i]) if i < len(dists) else 1.0,
                }
            )
        return rows

    if specific:
        filtered = _query({"category": category}, n_results)
        general = _query(None, n_results)
        merged: Dict[str, Dict[str, Any]] = {}
        for row in filtered + general:
            if row["id"] not in merged:
                merged[row["id"]] = row
        rows = list(merged.values())
        # Rerank: category matches and keyword overlap get a boost, then take top n_results.
        role_key = {
            "Henry 专属": "henry",
            "Sylvain & Linda 专属": "sylvain_linda",
            "Janko 专属": "janko",
        }.get(category)

        def score(row: Dict[str, Any]) -> float:
            meta = row["metadata"]
            semantic = 1.0 - max(0.0, min(1.0, row["distance"]))
            kw = keyword_overlap_score(
                query,
                row["document"],
                str(meta.get("keywords", "")),
            )
            boost = 0.0
            if meta.get("category") == category:
                boost += 0.35
            if role_key and role_key in str(meta.get("role_tags", "")):
                boost += 0.12
            return semantic + kw * 0.55 + boost

        rows.sort(key=score, reverse=True)
        return rows[:n_results]

    rows = _query(None, n_results)
    # For non-filtered queries, perform a light keyword rerank too.
    for row in rows:
        meta = row["metadata"]
        semantic = 1.0 - max(0.0, min(1.0, row["distance"]))
        kw = keyword_overlap_score(query, row["document"], str(meta.get("keywords", "")))
        row["_score"] = semantic + kw * 0.55
    rows.sort(key=lambda row: row.get("_score", 0.0), reverse=True)
    return rows[:n_results]


def collection_count() -> int:
    try:
        return int(get_collection(create=False).count())
    except Exception:
        return 0
