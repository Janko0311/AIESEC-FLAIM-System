import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import Layout from '../components/Layout';
import OverviewView from '../components/horizon/OverviewView';
import D1View from '../components/horizon/D1View';
import D2View from '../components/horizon/D2View';
import D3View from '../components/horizon/D3View';
import HorizonAssistant from '../components/horizon/HorizonAssistant';
import {
  HORIZON_DEADLINE,
  horizonLinks,
  subTabs,
} from '../data/horizonData';
import '../project-horizon.css';

function useCountdown(targetIso) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const diff = new Date(targetIso).getTime() - now;

  if (diff <= 0) {
    return { expired: true, days: 0, hours: 0, minutes: 0, seconds: 0 };
  }

  return {
    expired: false,
    days: Math.floor(diff / 86400000),
    hours: Math.floor((diff % 86400000) / 3600000),
    minutes: Math.floor((diff % 3600000) / 60000),
    seconds: Math.floor((diff % 60000) / 1000),
  };
}

const pad = (value) => String(value).padStart(2, '0');

const resolveTab = (location) => {
  const requested =
    location.state?.tab ?? new URLSearchParams(location.search).get('tab');
  return subTabs.some((tab) => tab.id === requested) ? requested : 'overview';
};

function ProjectHorizon() {
  const location = useLocation();
  const [activeTab, setActiveTab] = useState(() => resolveTab(location));
  const countdown = useCountdown(HORIZON_DEADLINE);

  useEffect(() => {
    const requested =
      location.state?.tab ?? new URLSearchParams(location.search).get('tab');
    if (requested && subTabs.some((tab) => tab.id === requested)) {
      setActiveTab(requested);
    }
  }, [location.state, location.search]);

  const handleNavigateTab = (tabId) => {
    setActiveTab(tabId);
    if (typeof document !== 'undefined') {
      const workspace = document.getElementById('ph-workspace');
      if (workspace && typeof workspace.scrollIntoView === 'function') {
        workspace.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
  };

  return (
    <Layout
      title="Project Horizon"
      subtitle="FLAIM project workflow, deliverables & resources"
      topbarActionLabel="📊 Open Proposal Sheet"
      topbarActionHref={horizonLinks.proposalSheet}
      mobileCompactTopbar
      mobileFullBleed
    >
      <div className="ph-page">
        {/* Critical Global Banner */}
        <section aria-label="Proposal submission deadline" className="ph-deadline-banner" role="alert">
          <div className="ph-deadline-main">
            <span aria-hidden="true" className="ph-deadline-siren">
              🚨
            </span>
            <div>
              <p className="ph-deadline-title">
                PROPOSAL SUBMISSION DEADLINE: 30 Dec 2026, 23:59 (HKT)
              </p>
              <p className="ph-deadline-text">
                All PICs must send their completed Proposal Word Document via{' '}
                <strong>WhatsApp to Janko (Project Leader)</strong> before the deadline!{' '}
                <em>(Note: Google Sheet will be locked after 30 Dec 2026).</em>
              </p>
            </div>
          </div>

          <div aria-label="Countdown to proposal deadline" className="ph-countdown">
            {countdown.expired ? (
              <span className="ph-countdown-expired">Deadline passed · Sheet locked</span>
            ) : (
              <>
                {[
                  { value: countdown.days, label: 'Days' },
                  { value: countdown.hours, label: 'Hours' },
                  { value: countdown.minutes, label: 'Mins' },
                  { value: countdown.seconds, label: 'Secs' },
                ].map((unit) => (
                  <div className="ph-countdown-unit" key={unit.label}>
                    <span className="ph-countdown-value">{pad(unit.value)}</span>
                    <span className="ph-countdown-label">{unit.label}</span>
                  </div>
                ))}
              </>
            )}
          </div>
        </section>

        {/* Global Quick-Access Action Bar */}
        <section aria-label="Quick access resources" className="ph-quick-bar">
          <div className="ph-quick-title">
            <span className="ph-eyebrow">Quick Access</span>
            <span className="ph-muted small">Key project documents</span>
          </div>
          <div className="ph-quick-links">
            <a
              className="ph-quick-link primary"
              href={horizonLinks.overviewDoc}
              rel="noopener noreferrer"
              target="_blank"
            >
              <span>📄 Project Overview Doc</span>
              <span aria-hidden="true" className="ph-quick-arrow">
                ↗
              </span>
            </a>
            <a
              className="ph-quick-link"
              href={horizonLinks.proposalSheet}
              rel="noopener noreferrer"
              target="_blank"
            >
              <span>
                📊 Proposal Gantt Chart
                <span className="ph-quick-suffix"> (Google Sheet)</span>
              </span>
              <span aria-hidden="true" className="ph-quick-arrow">
                ↗
              </span>
            </a>
          </div>
        </section>

        {/* Sub-Navigation */}
        <nav aria-label="Project Horizon sections" className="ph-subnav" id="ph-workspace" role="tablist">
          {subTabs.map((tab) => (
            <button
              aria-controls={`ph-panel-${tab.id}`}
              aria-selected={activeTab === tab.id}
              className={`ph-subnav-tab ${activeTab === tab.id ? 'active' : ''}`}
              data-mobile-label={tab.mobileLabel}
              id={`ph-tab-${tab.id}`}
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              role="tab"
              type="button"
            >
              {tab.label}
            </button>
          ))}
        </nav>

        <div
          aria-labelledby={`ph-tab-${activeTab}`}
          className="ph-tab-panel"
          id={`ph-panel-${activeTab}`}
          role="tabpanel"
        >
          {activeTab === 'overview' && <OverviewView onNavigateTab={handleNavigateTab} />}
          {activeTab === 'd1' && <D1View />}
          {activeTab === 'd2' && <D2View />}
          {activeTab === 'd3' && <D3View />}
        </div>
      </div>

      <HorizonAssistant onNavigateTab={handleNavigateTab} />
    </Layout>
  );
}

export default ProjectHorizon;
