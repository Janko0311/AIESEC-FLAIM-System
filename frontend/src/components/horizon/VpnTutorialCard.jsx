import { useEffect, useRef, useState } from 'react';
import RichText from './RichText';

const VPN_SERVER = 'sslvpn.hsu.edu.hk';
const TOTAL_STEPS = 4;

const FORTICLIENT_MAC_URL =
  'https://links.fortinet.com/forticlient/mac/vpnagent';
const ITSC_PDF_GUIDE_URL =
  'https://hsuhk.sharepoint.com/teams/itsc-intranet/ITSC%20Documents/ITSC%20Website%20User%20Guides/2024-08-13%20%20HSUHK%20SSLVPN%20(macOS)%20For%20version%20on%20or%20above%2014.5.pdf';
const TEST_PROPOSAL_SHEET_URL = 'https://google.com';

function ExternalAction({ href, children, variant = '' }) {
  return (
    <a
      className={`ph-chat-action-btn ${variant}`}
      href={href}
      rel="noopener noreferrer"
      target="_blank"
    >
      {children}
      <span aria-hidden="true"> ↗</span>
    </a>
  );
}

function StepOne({ onNext }) {
  return (
    <div className="ph-vpn-step">
      <h4 className="ph-vpn-step-title">
        第 1 步（共 4 步）：下载安装软件
      </h4>

      <ol className="ph-chat-answer-list ordered">
        <li>
          <RichText text="点击下方按钮直接下载 **FortiClient Mac 安装包**（无需翻墙即可直接下载）。" />
        </li>
        <li>
          <RichText text="双击下载好的安装包完成安装；安装过程中如果弹出系统提示，一路点 **「允许 / Allow」** 或 **「好 / OK」**。" />
        </li>
        <li>
          <RichText text="打开软件，勾选协议框，点击 **「I accept」** 进入主界面。" />
        </li>
      </ol>

      <div className="ph-vpn-actions">
        <ExternalAction href={FORTICLIENT_MAC_URL}>
          ⬇️ 下载 FortiClient (Mac 版)
        </ExternalAction>
        <ExternalAction href={ITSC_PDF_GUIDE_URL} variant="secondary">
          📄 查看 ITSC 官方 PDF 指引
        </ExternalAction>
        <button
          className="ph-chat-action-btn vpn-next"
          onClick={onNext}
          type="button"
        >
          下一步：配置 VPN 参数 →
        </button>
      </div>
    </div>
  );
}

function StepTwo({ copied, onCopy, onBack, onNext }) {
  return (
    <div className="ph-vpn-step">
      <h4 className="ph-vpn-step-title">
        第 2 步（共 4 步）：填写 HSUHK VPN 资料
      </h4>

      <p className="ph-chat-answer-p">
        <RichText text="在 FortiClient 界面点击 **「Configure VPN」**，严格按以下内容填写（可直接点击右侧按钮复制）：" />
      </p>

      <ul className="ph-vpn-field-list">
        <li>
          <span>
            <strong>VPN 类型：</strong>选择{' '}
            <code className="ph-inline-code">SSL-VPN</code>
          </span>
        </li>
        <li>
          <span>
            <strong>Connection Name（名称）：</strong>
            <code className="ph-inline-code">HSUHK</code>
          </span>
        </li>
        <li className="ph-vpn-field-copy">
          <span>
            <strong>Remote Gateway（服务器地址）：</strong>
            <code className="ph-inline-code">{VPN_SERVER}</code>
          </span>
          <button
            aria-live="polite"
            className={`ph-vpn-copy-btn ${copied ? 'copied' : ''}`}
            onClick={onCopy}
            type="button"
          >
            {copied ? '✅ 已复制!' : '📋 复制地址'}
          </button>
        </li>
        <li>
          <span>
            <strong>Port（端口）：</strong>
            <code className="ph-inline-code">443</code>
            （勾选 Customize port 后填写）
          </span>
        </li>
      </ul>

      <p className="ph-vpn-warning">
        <RichText text="**⚠️ 必勾两个选项（非常重要）：**" />
      </p>
      <ul className="ph-vpn-tick-list">
        <li>
          <span aria-hidden="true" className="ph-vpn-tick">
            ✅
          </span>
          <code className="ph-inline-code">
            Enable Single Sign On (SSO) for VPN Tunnel
          </code>
        </li>
        <li>
          <span aria-hidden="true" className="ph-vpn-tick">
            ✅
          </span>
          <code className="ph-inline-code">
            Use external browser as user-agent for saml user authentication
          </code>
        </li>
      </ul>

      <p className="ph-chat-answer-p">
        <RichText text="填完点击蓝色的 **「Save」** 保存。" />
      </p>

      <div className="ph-vpn-actions">
        <button
          className="ph-chat-action-btn secondary"
          onClick={onBack}
          type="button"
        >
          ← 上一步
        </button>
        <button
          className="ph-chat-action-btn vpn-next"
          onClick={onNext}
          type="button"
        >
          下一步：登录恒大账号 →
        </button>
      </div>
    </div>
  );
}

function StepThree({ onBack, onTroubleshoot }) {
  return (
    <div className="ph-vpn-step">
      <h4 className="ph-vpn-step-title">
        第 3 步（共 4 步）：登录恒大 M365 账号
      </h4>

      <ol className="ph-chat-answer-list ordered">
        <li>
          <RichText text="回到 FortiClient 主界面，确认 `VPN Name` 选的是 **HSUHK**，点击 **「SAML Login」**。" />
        </li>
        <li>
          <RichText text="电脑会自动弹出浏览器窗口，输入你的 **恒大邮箱**（`xxxxxx@hsu.edu.hk`）和 **M365 密码** 完成登录。" />
        </li>
        <li>
          <RichText text="切回 FortiClient，看到显示 **「VPN Connected」** 且按钮变成红色的 **「Disconnect」**，就代表连接成功！现在可以直接打开 Google Sheets 啦。" />
        </li>
      </ol>

      <div className="ph-vpn-actions">
        <ExternalAction href={TEST_PROPOSAL_SHEET_URL}>
          📊 马上测试打开 Proposal 表格
        </ExternalAction>
        <button
          className="ph-chat-action-btn secondary"
          onClick={onBack}
          type="button"
        >
          ← 上一步
        </button>
        <button
          className="ph-chat-action-btn warn"
          onClick={onTroubleshoot}
          type="button"
        >
          ⚠️ 连不上 / 报错卡住了？点我看解决方法
        </button>
      </div>
    </div>
  );
}

function StepFour({ onBack, onRestart }) {
  return (
    <div className="ph-vpn-step">
      <h4 className="ph-vpn-step-title">
        第 4 步（排坑指南）：遇到报错或一直转圈怎么办？
      </h4>

      <p className="ph-chat-answer-p">
        Mac 首次使用必须开启系统权限，请按以下 3 点检查：
      </p>

      <div className="ph-vpn-troubleshoot-list">
        <div className="ph-vpn-troubleshoot-item">
          <p className="ph-vpn-troubleshoot-head">
            <RichText text="**1️⃣ 开启完全磁盘访问权限：**" />
          </p>
          <p className="ph-chat-answer-p">
            <RichText text="打开 Mac **「系统设置」 > 「隐私与安全性」 > 「完全磁盘访问权限」**，把列表里的 `FortiClient`、`fctservctl2`、`fmon2` 开关全部打开（老系统需先点左下角锁头解锁）。" />
          </p>
        </div>

        <div className="ph-vpn-troubleshoot-item">
          <p className="ph-vpn-troubleshoot-head">
            <RichText text="**2️⃣ 开启登录项与网络扩展（macOS 14+ 必看）：**" />
          </p>
          <p className="ph-chat-answer-p">
            <RichText text="打开 **「系统设置」 > 「通用」 > 「登录项与扩展」**，启用 `FortiClientAgent.app` 与 `Fortinet, Inc.`。" />
          </p>
          <p className="ph-chat-answer-p">
            <RichText text="点击 **「网络扩展」** 右侧的 `ⓘ` 按钮，确保 `FortiTray.app`、`FortiClientNetwork.app`、`FortiClientProxy`、`FortiClientPacketFilter` 全部开启。" />
          </p>
        </div>

        <div className="ph-vpn-troubleshoot-item">
          <p className="ph-vpn-troubleshoot-head">
            <RichText text="**3️⃣ 处理弹窗与重启：**" />
          </p>
          <p className="ph-chat-answer-p">
            <RichText text="遇到「添加 VPN 配置」「过滤网络内容」弹窗一律点 **「允许」**；如果还是报错，**重启一次 Mac** 即可正常连接！" />
          </p>
        </div>
      </div>

      <div className="ph-vpn-actions">
        <button
          className="ph-chat-action-btn secondary"
          onClick={onBack}
          type="button"
        >
          ← 返回第 3 步
        </button>
        <button className="ph-chat-action-btn vpn-next" onClick={onRestart} type="button">
          🔄 重新开始 VPN 教程
        </button>
      </div>
    </div>
  );
}

function VpnTutorialCard({ faq, step = 1, onStepChange }) {
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef(null);
  const cardRef = useRef(null);

  useEffect(
    () => () => {
      window.clearTimeout(copyTimerRef.current);
    },
    [],
  );

  useEffect(() => {
    setCopied(false);
  }, [step]);

  useEffect(() => {
    if (step === 1) return;
    const node = cardRef.current;
    if (node && typeof node.scrollIntoView === 'function') {
      node.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [step]);

  const handleCopyServer = async () => {
    const fallbackCopy = () => {
      const textarea = document.createElement('textarea');
      textarea.value = VPN_SERVER;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.top = '-9999px';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      const succeeded = document.execCommand('copy');
      document.body.removeChild(textarea);
      if (!succeeded) throw new Error('copy failed');
    };

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(VPN_SERVER);
      } else {
        fallbackCopy();
      }
      setCopied(true);
    } catch {
      try {
        fallbackCopy();
        setCopied(true);
      } catch {
        setCopied(false);
      }
    }

    window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => setCopied(false), 2000);
  };

  const goToStep = (nextStep) => {
    if (onStepChange) onStepChange(nextStep);
  };

  return (
    <div
      aria-label="HSUHK Mac VPN 安装教程"
      className="ph-chat-answer ph-vpn-tutorial"
      ref={cardRef}
      role="group"
    >
      <div className="ph-chat-answer-head ph-vpn-head">
        <span className="ph-chat-answer-tag">{faq?.category ?? 'Sylvain & Linda 专属'}</span>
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

      {step === 1 && <StepOne onNext={() => goToStep(2)} />}
      {step === 2 && (
        <StepTwo
          copied={copied}
          onBack={() => goToStep(1)}
          onCopy={handleCopyServer}
          onNext={() => goToStep(3)}
        />
      )}
      {step === 3 && (
        <StepThree
          onBack={() => goToStep(2)}
          onTroubleshoot={() => goToStep(4)}
        />
      )}
      {step === 4 && (
        <StepFour
          onBack={() => goToStep(3)}
          onRestart={() => goToStep(1)}
        />
      )}
    </div>
  );
}

export default VpnTutorialCard;
