import { useEffect, useMemo, useRef, useState } from 'react';
import RichText from './RichText';

let messageCounter = 0;
const nextMessageId = () => {
  messageCounter += 1;
  return `ph-msg-${messageCounter}`;
};

const FALLBACK_CATEGORIES = [
  '全部问题',
  '交稿与死线',
  'Henry 专属',
  'Sylvain & Linda 专属',
  'Janko 专属',
];

const FALLBACK_PINNED = {
  id: 'sheet-guide',
  category: '填表指南',
  question:
    '🙋‍♂️ 必看：这个 Google 表格是什么？你是谁、该填哪一行？点我手把手教你！',
  featured: true,
  pinned: true,
};

const FALLBACK_STARTERS = [
  {
    id: 'q1',
    category: '交稿与死线',
    question: '📅 12月30日之前我到底要交什么？怎么交？',
  },
  {
    id: 'q5',
    category: '交稿与死线',
    question: '🗓️ 整个 Project Horizon 的时间线是怎样的？',
  },
  {
    id: 'q2',
    category: 'Henry 专属',
    question: '💻 Henry 专属：我现在就要把 Lead & EP Tracker 做出来吗？',
  },
  {
    id: 'q-henry-rows',
    category: 'Henry 专属',
    question: '📊 Henry 专属：我的 Rows 12–15 要填什么？Start / End Date 怎么补？',
  },
  {
    id: 'q3',
    category: 'Sylvain & Linda 专属',
    question:
      '📊 Sylvain & Linda 专属：Financial Risk Report 要包含什么？参考文件在哪里？',
  },
  {
    id: 'q6',
    category: 'Sylvain & Linda 专属',
    question:
      '🇨🇳 Sylvain 专属：在内地打不开 Google 表格？手把手教你用 Mac 连 HSUHK VPN',
    featured: true,
    kind: 'vpn-tutorial',
  },
  {
    id: 'q4',
    category: 'Janko 专属',
    question: '🌐 Janko 专属：AHK WordPress Website 目前的进度和待办是什么？',
  },
];

const orderStarters = (list) => {
  const pinned = list.filter((item) => item.pinned);
  const featured = list.filter((item) => !item.pinned && item.featured);
  const rest = list.filter((item) => !item.pinned && !item.featured);
  return [...pinned, ...featured, ...rest];
};

const normalizeAnswer = (data, fallbackTitle) => {
  const rawSteps = Array.isArray(data?.steps) ? data.steps : [];
  const steps = rawSteps
    .filter((step) => step && (step.title || step.summary))
    .map((step, index) => ({
      stepNumber: Number(step.stepNumber) || index + 1,
      totalSteps: Number(step.totalSteps) || rawSteps.length || 1,
      title: String(step.title || fallbackTitle || 'Project Horizon'),
      summary: String(step.summary || ''),
      calloutBox: String(step.calloutBox || ''),
      actionLinks: Array.isArray(step.actionLinks)
        ? step.actionLinks.filter(
            (link) =>
              link &&
              typeof link.url === 'string' &&
              /^(https?:\/\/|tab:)/.test(link.url.trim()),
          )
        : [],
      nextButtonText: String(step.nextButtonText || ''),
    }));

  if (steps.length === 0) {
    steps.push({
      stepNumber: 1,
      totalSteps: 1,
      title: fallbackTitle || 'Project Horizon 小助手',
      summary:
        '收到你的问题，但知识库暂时没有生成可用内容。可以换个问法再试一次。',
      calloutBox: '',
      actionLinks: [],
      nextButtonText: '',
    });
  }

  const total = steps.length;
  const normalizedSteps = steps.map((step, index) => ({
    ...step,
    stepNumber: index + 1,
    totalSteps: total,
    nextButtonText:
      index === total - 1
        ? ''
        : step.nextButtonText || `下一步：${steps[index + 1].title} →`,
  }));

  return {
    badge: String(data?.badge || 'Project Horizon · RAG 知识库'),
    steps: normalizedSteps,
    followUpQuestions: Array.isArray(data?.followUpQuestions)
      ? data.followUpQuestions
          .map((item) => String(item || '').trim())
          .filter(Boolean)
          .slice(0, 4)
      : [],
  };
};

function RagAnswerCard({ answer, onAskQuestion, onNavigateTab }) {
  const [stepIndex, setStepIndex] = useState(0);
  const cardRef = useRef(null);
  const totalSteps = answer.steps.length;
  const safeIndex = Math.min(stepIndex, totalSteps - 1);
  const step = answer.steps[safeIndex];
  const isLastStep = safeIndex >= totalSteps - 1;
  const stepNumber = step.stepNumber || safeIndex + 1;
  const progressCount = step.totalSteps || totalSteps;

  useEffect(() => {
    if (stepIndex === 0) return;
    const node = cardRef.current;
    if (node && typeof node.scrollIntoView === 'function') {
      node.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [stepIndex]);

  return (
    <div
      aria-label={answer.badge}
      className="ph-chat-answer ph-vpn-tutorial ph-rag-card"
      ref={cardRef}
      role="group"
    >
      <div className="ph-chat-answer-head ph-vpn-head">
        <span className="ph-chat-answer-tag">{answer.badge}</span>
        <span className="ph-vpn-step-count">
          Step {stepNumber} / {progressCount}
        </span>
      </div>

      <div aria-hidden="true" className="ph-vpn-progress">
        {Array.from({ length: progressCount }, (_, index) => (
          <span
            className={index + 1 <= stepNumber ? 'active' : ''}
            key={index}
          />
        ))}
      </div>

      <div className="ph-vpn-step">
        <h4 className="ph-vpn-step-title">
          <RichText text={step.title} />
        </h4>

        {step.summary && (
          <p className="ph-chat-answer-p">
            <RichText text={step.summary} />
          </p>
        )}

        {step.calloutBox && (
          <div className="ph-guide-note">
            <RichText text={step.calloutBox} />
          </div>
        )}

        {(step.actionLinks.length > 0 || !isLastStep || safeIndex > 0) && (
          <div className="ph-vpn-actions">
            {step.actionLinks.map((link, index) => {
              if (link.url.startsWith('tab:') && onNavigateTab) {
                return (
                  <button
                    className="ph-chat-action-btn secondary"
                    key={`${link.url}-${index}`}
                    onClick={() => onNavigateTab(link.url.slice(4))}
                    type="button"
                  >
                    {link.label}
                  </button>
                );
              }

              return (
                <a
                  className="ph-chat-action-btn"
                  href={link.url}
                  key={`${link.url}-${index}`}
                  rel="noopener noreferrer"
                  target="_blank"
                >
                  {link.label}
                  <span aria-hidden="true"> ↗</span>
                </a>
              );
            })}

            {safeIndex > 0 && (
              <button
                className="ph-chat-action-btn secondary"
                onClick={() => setStepIndex((prev) => Math.max(0, prev - 1))}
                type="button"
              >
                ← 上一步
              </button>
            )}

            {!isLastStep && (
              <button
                className="ph-chat-action-btn vpn-next"
                onClick={() => setStepIndex((prev) => Math.min(totalSteps - 1, prev + 1))}
                type="button"
              >
                {step.nextButtonText || '下一步 →'}
              </button>
            )}
          </div>
        )}
      </div>

      {isLastStep && answer.followUpQuestions.length > 0 && (
        <div className="ph-chat-followups">
          <span className="ph-chat-followups-label">继续问：</span>
          {answer.followUpQuestions.map((question, index) => (
            <button
              className="ph-chat-mini-question"
              key={`${question}-${index}`}
              onClick={() => onAskQuestion(question)}
              type="button"
            >
              {question}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function LoadingShimmer({ intro }) {
  return (
    <div className="ph-chat-row bot">
      <span className="ph-chat-avatar">🧭</span>
      <div className="ph-chat-bot-stack">
        {intro && <div className="ph-chat-bubble bot">{intro}</div>}
        <div
          aria-busy="true"
          aria-label="正在检索 ChromaDB 知识库并等待 Hugging Face 推理"
          className="ph-chat-answer ph-rag-loading"
          role="status"
        >
          <div className="ph-rag-shimmer-line w-35" />
          <div className="ph-rag-shimmer-line w-90" />
          <div className="ph-rag-shimmer-line w-75" />
          <div className="ph-rag-shimmer-line w-55" />
        </div>
      </div>
    </div>
  );
}

const buildHistory = (messages) =>
  messages
    .filter((message) => message.role === 'user' || message.kind === 'rag')
    .slice(-6)
    .map((message) => {
      if (message.role === 'user') {
        return { role: 'user', content: message.text };
      }

      const answer = message.answer;
      const content = answer
        ? `${answer.badge}: ${answer.steps
            .map((step) => `${step.title} ${step.summary}`)
            .join(' ')}`.slice(0, 900)
        : '';
      return { role: 'assistant', content };
    });

function HorizonAssistant({ onNavigateTab }) {
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState('全部问题');
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [health, setHealth] = useState('checking');
  const [healthInfo, setHealthInfo] = useState(null);
  const [categories, setCategories] = useState(FALLBACK_CATEGORIES);
  const [pinnedPrompt, setPinnedPrompt] = useState(FALLBACK_PINNED);
  const [starters, setStarters] = useState(FALLBACK_STARTERS);
  const bodyRef = useRef(null);

  useEffect(() => {
    if (bodyRef.current) {
      bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
    }
  }, [messages, loading, open]);

  useEffect(() => {
    if (!open) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    let cancelled = false;

    const checkHealth = async () => {
      try {
        const res = await fetch('/api/health');
        if (!res.ok) throw new Error(`health ${res.status}`);
        const data = await res.json();
        if (!cancelled) {
          setHealthInfo(data);
          setHealth(data.indexed === false ? 'offline' : 'online');
        }
      } catch {
        if (!cancelled) setHealth('offline');
      }
    };

    const loadStarters = async () => {
      try {
        const res = await fetch('/api/starters');
        if (!res.ok) throw new Error(`starters ${res.status}`);
        const data = await res.json();
        if (cancelled) return;
        if (Array.isArray(data.categories) && data.categories.length > 0) {
          setCategories(data.categories);
        }
        if (data.pinnedPrompt) setPinnedPrompt(data.pinnedPrompt);
        if (Array.isArray(data.starters)) setStarters(data.starters);
      } catch {
        // Keep bundled fallback chips; chat will show offline status if backend is down.
      }
    };

    checkHealth();
    loadStarters();
    return () => {
      cancelled = true;
    };
  }, [open]);

  const allStarters = useMemo(
    () => [pinnedPrompt, ...starters],
    [pinnedPrompt, starters],
  );

  const visibleStarters = useMemo(() => {
    if (category === '全部问题') {
      return orderStarters(allStarters);
    }
    return orderStarters([
      pinnedPrompt,
      ...starters.filter((item) => item.category === category),
    ]);
  }, [allStarters, category, pinnedPrompt, starters]);

  const categoryFilter = category === '全部问题' ? null : category;

  const sendQuery = async (rawQuery, options = {}) => {
    const query = String(rawQuery || '').trim();
    if (!query || loading) return;

    const {
      categoryOverride = categoryFilter,
      showUserMessage = true,
      intro = '',
    } = options;

    const history = buildHistory(messages);
    const loadingId = nextMessageId();
    const userMessage = showUserMessage
      ? { id: nextMessageId(), role: 'user', text: query }
      : null;

    setMessages((prev) => [
      ...prev,
      ...(userMessage ? [userMessage] : []),
      { id: loadingId, role: 'bot', kind: 'loading', intro },
    ]);
    setLoading(true);

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query,
          category: categoryOverride || null,
          history,
        }),
      });

      if (!response.ok) {
        let detail = '';
        try {
          const errorBody = await response.json();
          detail = errorBody?.detail || '';
        } catch {
          detail = '';
        }
        throw new Error(detail || `HTTP ${response.status}`);
      }

      const data = await response.json();
      const answer = normalizeAnswer(data, query);
      setMessages((prev) =>
        prev.map((message) =>
          message.id === loadingId ? { ...message, kind: 'rag', answer } : message,
        ),
      );
      setHealth('online');
    } catch (error) {
      setMessages((prev) =>
        prev.map((message) =>
          message.id === loadingId
            ? {
                ...message,
                kind: 'error',
                text: `RAG 服务暂时不可用：${error.message || '无法连接后端'}。请确认 backend 已启动（uvicorn main:app --port 8000），或检查 /api/health。`,
              }
            : message,
        ),
      );
      setHealth('offline');
    } finally {
      setLoading(false);
    }
  };

  const askStarter = (starter) => {
    if (!starter) return;
    sendQuery(starter.question, {
      categoryOverride: starter.pinned ? null : categoryFilter,
    });
  };

  const handleCategory = (nextCategory) => {
    setCategory(nextCategory);

    if (nextCategory === '全部问题') {
      setMessages((prev) => [
        ...prev,
        {
          id: nextMessageId(),
          role: 'bot',
          kind: 'category',
          questions: orderStarters(allStarters),
        },
      ]);
      return;
    }

    const firstStarter = starters.find((item) => item.category === nextCategory);
    const query = firstStarter
      ? firstStarter.question
      : `请介绍「${nextCategory}」的重点任务、死线与我该怎么做`;
    sendQuery(query, {
      categoryOverride: nextCategory,
      showUserMessage: false,
      intro: firstStarter
        ? `已切换到「${nextCategory}」，先看这个最常见的问题：`
        : `已切换到「${nextCategory}」，为你检索重点要求：`,
    });
  };

  const handleClear = () => {
    setMessages([]);
    setCategory('全部问题');
    setInput('');
    setLoading(false);
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const query = input.trim();
    if (!query || loading) return;
    setInput('');
    sendQuery(query, { categoryOverride: categoryFilter });
  };

  const handleInternalAction = (tab) => {
    if (onNavigateTab) onNavigateTab(tab);
    setOpen(false);
  };

  const liveProviderLabel = useMemo(() => {
    if (health !== 'online' || !healthInfo?.llm_provider) return '';
    const provider = String(healthInfo.llm_provider).toLowerCase();
    if (provider === 'huggingface' || provider === 'hf') {
      const model = String(healthInfo.llm_model || '').split('/').pop();
      return model ? `Hugging Face · ${model}` : 'Hugging Face';
    }
    if (provider === 'openrouter') return 'OpenRouter';
    if (provider === 'openai') return 'OpenAI';
    if (provider === 'local' || provider === 'none' || provider === 'offline') {
      return '本地回退';
    }
    return String(healthInfo.llm_provider);
  }, [health, healthInfo]);

  return (
    <div className="ph-assistant">
      {open && (
        <section
          aria-label="Project Horizon 小助手"
          className="ph-chat-panel"
          role="dialog"
        >
          <header className="ph-chat-header">
            <div>
              <p className="ph-chat-eyebrow">ChromaDB 向量检索 · RAG 智能问答 · 多步卡片</p>
              <h3>🧭 Project Horizon 小助手</h3>
            </div>
            <div className="ph-chat-header-actions">
              <button
                className="ph-chat-icon-btn"
                onClick={handleClear}
                title="清空对话"
                type="button"
              >
                清空
              </button>
              <button
                aria-label="关闭小助手"
                className="ph-chat-icon-btn close"
                onClick={() => setOpen(false)}
                type="button"
              >
                ✕
              </button>
            </div>
          </header>

          <div aria-label="问题分类" className="ph-chat-cats" role="tablist">
            {categories.map((cat) => (
              <button
                aria-selected={category === cat}
                className={`ph-chat-cat ${category === cat ? 'active' : ''}`}
                key={cat}
                onClick={() => handleCategory(cat)}
                role="tab"
                type="button"
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="ph-chat-questions">
            {visibleStarters.map((starter) => (
              <button
                className={`ph-chat-question-chip ${starter.featured ? 'featured' : ''}`}
                key={starter.id}
                onClick={() => askStarter(starter)}
                type="button"
              >
                {starter.question}
              </button>
            ))}
          </div>

          <div className="ph-chat-body" ref={bodyRef}>
            <div className="ph-chat-row bot">
              <span className="ph-chat-avatar">🧭</span>
              <div className="ph-chat-bubble bot">
                👋 你好！我是 <strong>Project Horizon 小助手</strong>
                。点上面的分类、问题按钮，或直接在下方输入任何关于 Project Horizon
                的疑问，我会从 ChromaDB 知识库检索并用步骤卡片告诉你需要交什么、怎么交、参考文件在哪里。
              </div>
            </div>

            {messages.map((message) => {
              if (message.role === 'user') {
                return (
                  <div className="ph-chat-row user" key={message.id}>
                    <div className="ph-chat-bubble user">{message.text}</div>
                  </div>
                );
              }

              if (message.kind === 'loading') {
                return <LoadingShimmer intro={message.intro} key={message.id} />;
              }

              if (message.kind === 'rag') {
                return (
                  <div className="ph-chat-row bot" key={message.id}>
                    <span className="ph-chat-avatar">🧭</span>
                    <div className="ph-chat-bot-stack">
                      {message.intro && (
                        <div className="ph-chat-bubble bot">{message.intro}</div>
                      )}
                      <RagAnswerCard
                        answer={message.answer}
                        onAskQuestion={(question) =>
                          sendQuery(question, { categoryOverride: categoryFilter })
                        }
                        onNavigateTab={handleInternalAction}
                      />
                    </div>
                  </div>
                );
              }

              if (message.kind === 'error') {
                return (
                  <div className="ph-chat-row bot" key={message.id}>
                    <span className="ph-chat-avatar">🧭</span>
                    <div className="ph-chat-answer ph-rag-error" role="alert">
                      <p className="ph-chat-answer-p">{message.text}</p>
                    </div>
                  </div>
                );
              }

              if (message.kind === 'category') {
                return (
                  <div className="ph-chat-row bot" key={message.id}>
                    <span className="ph-chat-avatar">🧭</span>
                    <div className="ph-chat-bubble bot category-intro">
                      已显示 <strong>全部问题</strong>，点击下方任意问题查看答案 👇
                      <div className="ph-chat-inline-questions">
                        {(message.questions || allStarters).map((item) => (
                          <button
                            className={`ph-chat-question-chip small ${item.featured ? 'featured' : ''}`}
                            key={item.id}
                            onClick={() => askStarter(item)}
                            type="button"
                          >
                            {item.question}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              }

              return null;
            })}
          </div>

          <form className="ph-chat-input-bar" onSubmit={handleSubmit}>
            <input
              aria-label="输入你的 Project Horizon 问题"
              className="ph-chat-input"
              disabled={loading}
              onChange={(event) => setInput(event.target.value)}
              placeholder="输入问题，例如：Henry 的 Rows 12–15 要填什么？"
              type="text"
              value={input}
            />
            <button
              className="ph-chat-send-btn"
              disabled={!input.trim() || loading}
              type="submit"
            >
              发送
            </button>
          </form>

          <footer className={`ph-chat-footer ${health}`}>
            <span
              aria-hidden="true"
              className={`ph-chat-footer-dot ${health}`}
            />
            <span title={healthInfo?.llm_model || undefined}>
              ChromaDB 向量知识库 · RAG 智能驱动
              {liveProviderLabel ? ` · ${liveProviderLabel}` : ''}
              {health === 'offline' ? ' · 后端离线' : ''}
            </span>
          </footer>
        </section>
      )}

      <button
        aria-expanded={open}
        aria-label="打开 Project Horizon 小助手"
        className={`ph-assistant-launcher ${open ? 'open' : ''}`}
        onClick={() => setOpen((prev) => !prev)}
        type="button"
      >
        <span className="ph-assistant-icon">🧭</span>
        <span className="ph-assistant-label">Project Horizon 小助手</span>
        {!open && <span className="ph-assistant-ping" aria-hidden="true" />}
      </button>
    </div>
  );
}

export default HorizonAssistant;
