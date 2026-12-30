import { useEffect, useRef, useState } from 'react';
import { faqs, horizonLinks } from '../../data/horizonData';
import RichText from './RichText';

const SHEET_URL = horizonLinks.proposalSheet;
const TOTAL_STEPS = 2;
const VPN_FAQ = faqs.find((item) => item.kind === 'vpn-tutorial');

const ROLE_OPTIONS = [
  { id: 'janko', label: '👨‍💻 我是 Janko (AHK Website)' },
  { id: 'henry', label: '🧠 我是 Henry (Internal Lead & EP Tracker)' },
  {
    id: 'sylvain',
    label: '🛡️ 我是 Sylvain / Linda (Financial Risk Report)',
  },
  { id: 'passerby', label: '👀 我只是路过看看整体结构' },
];

const ROLE_BADGES = {
  janko: 'Janko 专属 · AHK Website',
  henry: 'Henry 专属 · Internal Lead & EP Tracker',
  sylvain: 'Sylvain & Linda 专属 · Financial Risk Report',
  passerby: '全局速览 · 填表 3 条铁律',
};

function ExternalAction({ children, href, variant = '' }) {
  return (
    <a
      className={`ph-chat-action-btn ${variant}`.trim()}
      href={href}
      rel="noopener noreferrer"
      target="_blank"
    >
      {children}
      <span aria-hidden="true"> ↗</span>
    </a>
  );
}

function SheetLinkAction() {
  return (
    <ExternalAction href={SHEET_URL}>
      📊 打开 Google Sheet (切到 FLAIM 页)
    </ExternalAction>
  );
}

function ResetRoleAction({ onReset }) {
  return (
    <button
      className="ph-chat-action-btn secondary"
      onClick={onReset}
      type="button"
    >
      🔄 重新选择身份
    </button>
  );
}

function RoleSelector({ onSelect }) {
  return (
    <div aria-label="Project Horizon 填表指南身份选择" className="ph-chat-answer ph-guide-card" role="group">
      <div className="ph-chat-answer-head ph-vpn-head">
        <span className="ph-chat-answer-tag">填表指南 · 身份选择</span>
      </div>

      <p className="ph-chat-answer-p ph-guide-intro">
        欢迎来到 Project Horizon 填表指南！这份 Google Sheet 是我们向 MC/AHK
        汇报项目进度的总表（打开后记得切到底部蓝色的{' '}
        <code className="ph-inline-code">FLAIM</code>
        标签页）。请问你是哪位负责人？点击你的名字，我直接带你去你的专属任务区 👇
      </p>

      <div className="ph-guide-roles">
        {ROLE_OPTIONS.map((role) => (
          <button
            className="ph-guide-role-btn"
            key={role.id}
            onClick={() => onSelect(role.id)}
            type="button"
          >
            {role.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function JankoStepOne({ onNext }) {
  return (
    <>
      <h4 className="ph-vpn-step-title">你的地盘在哪里</h4>
      <p className="ph-chat-answer-p">
        <RichText text="你的专属区域在 **Rows 4–10**，对应 Deliverable **AHK Website (WordPress - AIESEC in HSUHK)**。" />
      </p>
      <ul className="ph-guide-check-list">
        <li>
          <span>
            <strong>Rows 4–6：</strong>
            <code className="ph-inline-code">prototype</code>、
            <code className="ph-inline-code">REST API JS</code>、
            <code className="ph-inline-code">production build</code> 已经全部是{' '}
            <span className="ph-guide-status done">Done</span>（绿色）。
          </span>
        </li>
        <li>
          <span>
            <strong>Row 7：</strong>
            <code className="ph-inline-code">Send handover package</code>（Due{' '}
            <code className="ph-inline-code">26/01/2027</code>）目前是{' '}
            <span className="ph-guide-status pending">Pending</span>（红色），需要重点跟进。
          </span>
        </li>
      </ul>
      <div className="ph-vpn-actions">
        <SheetLinkAction />
        <button
          className="ph-chat-action-btn vpn-next"
          onClick={onNext}
          type="button"
        >
          下一步：你需要填什么 →
        </button>
      </div>
    </>
  );
}

function JankoStepTwo({ onBack, onReset }) {
  return (
    <>
      <h4 className="ph-vpn-step-title">你需要填什么</h4>
      <p className="ph-chat-answer-p">
        <RichText text="打开表格后，请重点检查并补齐以下内容：" />
      </p>
      <ol className="ph-chat-answer-list ordered">
        <li>
          <RichText text="**检查 PIC 列：** 确认 Heidi / MC / Linda / Sylvain / Henry 在 Rows 7–10 的 handover & testing 任务里都已经被正确 tag 到位。" />
        </li>
        <li>
          <RichText text="**维护 Progress 下拉菜单：** 把 `In Progress` / `Done` 状态保持为最新，做完就马上改。" />
        </li>
        <li>
          <RichText text="**更新 Start / End Dates：** 有任何排期变化，记得同步更新起止日期（`DD/MM/YYYY`）。" />
        </li>
      </ol>
      <div className="ph-vpn-actions">
        <SheetLinkAction />
        <button
          className="ph-chat-action-btn secondary"
          onClick={onBack}
          type="button"
        >
          ← 上一步
        </button>
        <ResetRoleAction onReset={onReset} />
      </div>
    </>
  );
}

function HenryStepOne({ onNext }) {
  return (
    <>
      <h4 className="ph-vpn-step-title">你的地盘在哪里</h4>
      <p className="ph-chat-answer-p">
        <RichText text="你的专属区域在 **Rows 12–15**，对应 Deliverable **Internal Lead & EP Tracker (Google Apps Script)**。" />
      </p>
      <div className="ph-guide-note">
        <RichText text="往下找表里名为 **Internal Lead & EP Tracker (Google Apps Script)** 的 Deliverable，Rows 12–15 就是你的 4 项任务。" />
      </div>
      <div className="ph-vpn-actions">
        <SheetLinkAction />
        <button
          className="ph-chat-action-btn vpn-next"
          onClick={onNext}
          type="button"
        >
          下一步：你需要填什么 →
        </button>
      </div>
    </>
  );
}

function HenryStepTwo({ onBack, onReset }) {
  return (
    <>
      <h4 className="ph-vpn-step-title">你需要填什么</h4>
      <p className="ph-chat-answer-p">
        这 4 个任务（<code className="ph-inline-code">idea proposal</code>、
        <code className="ph-inline-code">Agent coding first shot</code>、
        <code className="ph-inline-code">Sign in authentication</code>、
        <code className="ph-inline-code">Codebase refinement</code>）目前都是{' '}
        <span className="ph-guide-status in-progress">In Progress</span>（黄色），
        <strong>但 Columns E &amp; F（Start Date 和 End Date）现在完全是空的！</strong>
      </p>
      <div className="ph-vpn-warning">
        <RichText text="**⚠️ 请马上补齐：** 在 **Columns E & F** 用 `DD/MM/YYYY` 格式（例如 `30/12/2026`）填上每项任务的 **Start Date** 和 **End Date**。" />
      </div>
      <div className="ph-vpn-actions">
        <SheetLinkAction />
        <button
          className="ph-chat-action-btn secondary"
          onClick={onBack}
          type="button"
        >
          ← 上一步
        </button>
        <ResetRoleAction onReset={onReset} />
      </div>
    </>
  );
}

function SylvainStepOne({ onNext }) {
  return (
    <>
      <h4 className="ph-vpn-step-title">你的地盘在哪里</h4>
      <p className="ph-chat-answer-p">
        <RichText text="请往下滚动到 **Rows 20–27**，对应 Deliverable **Financial Risk Report (As at 30 Nov)**。" />
      </p>
      <div className="ph-guide-note">
        <RichText text="Rows 20–27 就是你们负责的 **Financial Risk Report (As at 30 Nov)** 区块，记得在底部先切到蓝色的 `FLAIM` 标签页。" />
      </div>
      <div className="ph-vpn-actions">
        <SheetLinkAction />
        <button
          className="ph-chat-action-btn vpn-next"
          onClick={onNext}
          type="button"
        >
          下一步：你需要填什么 →
        </button>
      </div>
    </>
  );
}

function SylvainStepTwo({ onBack, onOpenVpn, onReset }) {
  return (
    <>
      <h4 className="ph-vpn-step-title">你需要填什么</h4>
      <div className="ph-vpn-warning">
        <RichText text="**⚠️ Rows 20–27 目前完全是空的！** 请按以下 3 步补齐：" />
      </div>
      <ol className="ph-chat-answer-list ordered">
        <li>
          <RichText text="**Column B（`Task`）：** 填入具体子任务，例如 data collection、risk analysis、drafting report。" />
        </li>
        <li>
          <RichText text="**Column C（`PIC`）：** 从下拉菜单中分别选择 `Sylvain` 和 `Linda`。" />
        </li>
        <li>
          <RichText text="**Column D（`Progress`）与日期：** 选择 `In Progress` / `Pending`，并补上 **Start / End Dates**（`DD/MM/YYYY`）。" />
        </li>
      </ol>
      <div className="ph-vpn-actions">
        <SheetLinkAction />
        <button
          className="ph-chat-action-btn secondary"
          onClick={onBack}
          type="button"
        >
          ← 上一步
        </button>
        <button
          className="ph-chat-action-btn warn"
          onClick={onOpenVpn}
          type="button"
        >
          🇨🇳 在内地打不开 Google 表格？打开 Mac 连 HSUHK VPN 教程
        </button>
        <ResetRoleAction onReset={onReset} />
      </div>
    </>
  );
}

function PasserbyCard({ onOpenVpn, onReset }) {
  return (
    <>
      <h4 className="ph-vpn-step-title">填 FLAIM 页的 3 条铁律</h4>
      <ol className="ph-chat-answer-list ordered">
        <li>
          <strong>切对标签页：</strong>底部必须选蓝色的{' '}
          <code className="ph-inline-code">FLAIM</code>（别填到{' '}
          <code className="ph-inline-code">oGX</code> 或{' '}
          <code className="ph-inline-code">TM</code> 去了）。
        </li>
        <li>
          <strong>善用下拉菜单：</strong>
          <code className="ph-inline-code">PIC</code> 和{' '}
          <code className="ph-inline-code">Progress</code>{' '}
          列都有预设下拉选项（Done 绿 / In Progress 黄 / Pending 红），直接点选不要手打。
        </li>
        <li>
          <strong>日期格式统一：</strong>严格按照{' '}
          <code className="ph-inline-code">DD/MM/YYYY</code>（例如{' '}
          <code className="ph-inline-code">30/12/2026</code>）填写起止时间。
        </li>
      </ol>
      <div className="ph-vpn-actions">
        <SheetLinkAction />
        <button
          className="ph-chat-action-btn warn"
          onClick={onOpenVpn}
          type="button"
        >
          🇨🇳 打不开 Google 表格？打开 Mac 连 HSUHK VPN 教程
        </button>
        <ResetRoleAction onReset={onReset} />
      </div>
    </>
  );
}

function SheetGuideCard({ faq, onTriggerFaq }) {
  const [role, setRole] = useState(null);
  const [step, setStep] = useState(1);
  const cardRef = useRef(null);

  useEffect(() => {
    if (!role) return;
    const node = cardRef.current;
    if (node && typeof node.scrollIntoView === 'function') {
      node.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [role, step]);

  const selectRole = (nextRole) => {
    setRole(nextRole);
    setStep(1);
  };

  const resetRole = () => {
    setRole(null);
    setStep(1);
  };

  const openVpnGuide = () => {
    if (onTriggerFaq && VPN_FAQ) {
      onTriggerFaq(VPN_FAQ);
    }
  };

  if (!role) {
    return (
      <div className="ph-guide-wrap" ref={cardRef}>
        <RoleSelector onSelect={selectRole} />
      </div>
    );
  }

  if (role === 'passerby') {
    return (
      <div
        aria-label="Project Horizon 填表指南"
        className="ph-chat-answer ph-guide-card"
        ref={cardRef}
        role="group"
      >
        <div className="ph-chat-answer-head ph-vpn-head">
          <span className="ph-chat-answer-tag">{ROLE_BADGES.passerby}</span>
        </div>
        <PasserbyCard onOpenVpn={openVpnGuide} onReset={resetRole} />
      </div>
    );
  }

  return (
    <div
      aria-label={faq?.question ?? 'Project Horizon 填表指南'}
      className="ph-chat-answer ph-guide-card"
      ref={cardRef}
      role="group"
    >
      <div className="ph-chat-answer-head ph-vpn-head">
        <span className="ph-chat-answer-tag">{ROLE_BADGES[role]}</span>
        <span className="ph-vpn-step-count">
          Step {step} / {TOTAL_STEPS}
        </span>
      </div>

      <div aria-hidden="true" className="ph-vpn-progress">
        {Array.from({ length: TOTAL_STEPS }, (_, index) => (
          <span
            className={index + 1 <= step ? 'active' : ''}
            key={index}
          />
        ))}
      </div>

      <div className="ph-vpn-step">
        {role === 'janko' && step === 1 && (
          <JankoStepOne onNext={() => setStep(2)} />
        )}
        {role === 'janko' && step === 2 && (
          <JankoStepTwo onBack={() => setStep(1)} onReset={resetRole} />
        )}

        {role === 'henry' && step === 1 && (
          <HenryStepOne onNext={() => setStep(2)} />
        )}
        {role === 'henry' && step === 2 && (
          <HenryStepTwo onBack={() => setStep(1)} onReset={resetRole} />
        )}

        {role === 'sylvain' && step === 1 && (
          <SylvainStepOne onNext={() => setStep(2)} />
        )}
        {role === 'sylvain' && step === 2 && (
          <SylvainStepTwo
            onBack={() => setStep(1)}
            onOpenVpn={openVpnGuide}
            onReset={resetRole}
          />
        )}
      </div>
    </div>
  );
}

export default SheetGuideCard;
