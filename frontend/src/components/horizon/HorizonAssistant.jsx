import { useEffect, useRef, useState } from 'react';
import { faqCategories, faqs } from '../../data/horizonData';
import RichText from './RichText';
import SheetGuideCard from './SheetGuideCard';
import VpnTutorialCard from './VpnTutorialCard';

let messageCounter = 0;
const nextMessageId = () => {
  messageCounter += 1;
  return `ph-msg-${messageCounter}`;
};

const featuredFirstFaqs = [...faqs].sort(
  (a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)),
);

function AnswerCard({
  faq,
  onNavigateTab,
  onAskQuestion,
  onTriggerFaq,
  vpnStep,
  onVpnStepChange,
}) {
  const followups = onAskQuestion
    ? faqs.filter((other) => other.category === faq.category && other.id !== faq.id)
    : [];

  if (faq.kind === 'sheet-guide') {
    return <SheetGuideCard faq={faq} onTriggerFaq={onTriggerFaq} />;
  }

  if (faq.kind === 'vpn-tutorial') {
    return (
      <VpnTutorialCard
        faq={faq}
        onStepChange={onVpnStepChange}
        step={vpnStep}
      />
    );
  }

  return (
    <div className="ph-chat-answer">
      <div className="ph-chat-answer-head">
        <span className="ph-chat-answer-tag">{faq.category}</span>
      </div>

      {faq.blocks.map((block, index) => {
        if (block.type === 'p') {
          return (
            <p className="ph-chat-answer-p" key={index}>
              <RichText text={block.text} />
            </p>
          );
        }

        if (block.type === 'list') {
          const ListTag = block.ordered ? 'ol' : 'ul';
          return (
            <ListTag
              className={`ph-chat-answer-list ${block.ordered ? 'ordered' : 'bullet'}`}
              key={index}
            >
              {block.items.map((item, itemIndex) => (
                <li key={itemIndex}>
                  <RichText text={item} />
                </li>
              ))}
            </ListTag>
          );
        }

        return null;
      })}

      {faq.actions && faq.actions.length > 0 && (
        <div className="ph-chat-actions">
          {faq.actions.map((action) =>
            action.external ? (
              <a
                className="ph-chat-action-btn"
                href={action.url}
                key={action.label}
                rel="noopener noreferrer"
                target="_blank"
              >
                {action.label} ↗
              </a>
            ) : (
              <button
                className="ph-chat-action-btn secondary"
                key={action.label}
                onClick={() => onNavigateTab(action.tab)}
                type="button"
              >
                {action.label}
              </button>
            ),
          )}
        </div>
      )}

      {followups.length > 0 && (
        <div className="ph-chat-followups">
          <span className="ph-chat-followups-label">继续问：</span>
          {followups.map((other) => (
            <button
              className="ph-chat-mini-question"
              key={other.id}
              onClick={() => onAskQuestion(other)}
              type="button"
            >
              {other.question}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function HorizonAssistant({ onNavigateTab }) {
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState('全部问题');
  const [messages, setMessages] = useState([]);
  const [vpnStep, setVpnStep] = useState(1);
  const bodyRef = useRef(null);

  const visibleFaqs =
    category === '全部问题'
      ? featuredFirstFaqs
      : featuredFirstFaqs.filter(
          (faq) => faq.category === category || faq.pinned,
        );

  useEffect(() => {
    if (bodyRef.current) {
      bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
    }
  }, [messages, open]);

  useEffect(() => {
    if (!open) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open]);

  const askQuestion = (faq) => {
    if (faq.kind === 'vpn-tutorial') {
      setVpnStep(1);
    }
    setMessages((prev) => [
      ...prev,
      { id: nextMessageId(), role: 'user', text: faq.question },
      { id: nextMessageId(), role: 'bot', kind: 'answer', faqId: faq.id },
    ]);
  };

  const handleCategory = (nextCategory) => {
    setCategory(nextCategory);
    const categoryFaqs =
      nextCategory === '全部问题'
        ? faqs
        : faqs.filter((faq) => faq.category === nextCategory);

    setMessages((prev) => [
      ...prev,
      {
        id: nextMessageId(),
        role: 'bot',
        kind: 'category',
        category: nextCategory,
        faqId: nextCategory === '全部问题' ? null : categoryFaqs[0]?.id ?? null,
      },
    ]);
  };

  const handleClear = () => {
    setMessages([]);
    setCategory('全部问题');
    setVpnStep(1);
  };

  const handleInternalAction = (tab) => {
    onNavigateTab(tab);
    setOpen(false);
  };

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
              <p className="ph-chat-eyebrow">本地规则问答 · 无需联网 · 即点即答</p>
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
            {faqCategories.map((cat) => (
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
            {visibleFaqs.map((faq) => (
              <button
                className={`ph-chat-question-chip ${faq.featured ? 'featured' : ''}`}
                key={faq.id}
                onClick={() => askQuestion(faq)}
                type="button"
              >
                {faq.question}
              </button>
            ))}
          </div>

          <div className="ph-chat-body" ref={bodyRef}>
            <div className="ph-chat-row bot">
              <span className="ph-chat-avatar">🧭</span>
              <div className="ph-chat-bubble bot">
                👋 你好！我是 <strong>Project Horizon 小助手</strong>
                。点上面的分类或问题按钮，我会马上用中文告诉你需要交什么、怎么交、参考文件在哪里。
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

              if (message.kind === 'answer') {
                const faq = faqs.find((item) => item.id === message.faqId);
                if (!faq) return null;
                return (
                  <div className="ph-chat-row bot" key={message.id}>
                    <span className="ph-chat-avatar">🧭</span>
                    <AnswerCard
                      faq={faq}
                      onNavigateTab={handleInternalAction}
                      onTriggerFaq={askQuestion}
                      onVpnStepChange={setVpnStep}
                      vpnStep={vpnStep}
                    />
                  </div>
                );
              }

              if (message.kind === 'category') {
                const faq = faqs.find((item) => item.id === message.faqId);
                return (
                  <div className="ph-chat-row bot" key={message.id}>
                    <span className="ph-chat-avatar">🧭</span>
                    <div className="ph-chat-bubble bot category-intro">
                      {message.category === '全部问题' ? (
                        <>
                          已显示 <strong>全部问题</strong>
                          ，点击下方任意问题查看答案 👇
                          <div className="ph-chat-inline-questions">
                            {featuredFirstFaqs.map((item) => (
                              <button
                                className={`ph-chat-question-chip small ${item.featured ? 'featured' : ''}`}
                                key={item.id}
                                onClick={() => askQuestion(item)}
                                type="button"
                              >
                                {item.question}
                              </button>
                            ))}
                          </div>
                        </>
                      ) : (
                        <>
                          已切换到 <strong>「{message.category}」</strong>
                          {faq ? '，先看这个最常见的问题：' : '。'}
                        </>
                      )}
                      {faq && (
                        <div className="ph-chat-embedded-answer">
                          <AnswerCard
                            faq={faq}
                            onAskQuestion={askQuestion}
                            onNavigateTab={handleInternalAction}
                            onTriggerFaq={askQuestion}
                            onVpnStepChange={setVpnStep}
                            vpnStep={vpnStep}
                          />
                        </div>
                      )}
                    </div>
                  </div>
                );
              }

              return null;
            })}
          </div>

          <footer className="ph-chat-footer">
            <span className="ph-chat-footer-dot" />
            内置规则知识库 · 不调用任何外部 AI API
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
