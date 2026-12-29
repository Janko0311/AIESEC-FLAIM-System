import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import HorizonAssistant from '../components/horizon/HorizonAssistant';
import '../project-horizon.css';
import '../dashboard.css';

const snapshotCards = [
  {
    id: 'd1',
    icon: '🌐',
    title: 'D1: AHK WordPress Website',
    picLabel: 'PIC',
    pic: 'Janko',
    badge: 'Codebase Ready • WP Migration',
    note: 'Finalizing WordPress template & mobile testing.',
    tone: 'ready',
  },
  {
    id: 'd2',
    icon: '📊',
    title: 'D2: Internal Lead & EP Tracker',
    picLabel: 'PIC',
    pic: 'Henry',
    badge: 'Proposal Phase (Word Doc Only)',
    note: '⚠️ Submit proposal structure & timeline first (no prototype yet).',
    tone: 'proposal',
    warning: true,
  },
  {
    id: 'd3',
    icon: '📈',
    title: 'D3: Financial Risk Report',
    picLabel: 'PICs',
    pic: 'Sylvain & Linda',
    badge: 'Proposal Phase',
    note: 'P&L, Balance Sheet (as at 30 Nov) & scenario risk plan.',
    tone: 'proposal',
  },
];

function Dashboard() {
  const navigate = useNavigate();

  const openHorizon = (tab = 'overview') => {
    navigate('/project-horizon', { state: { tab } });
  };

  return (
    <Layout
      title="Dashboard"
      subtitle="Project Horizon launchpad"
      hideTopbar
      mobileFullBleed
    >
      <div className="dash-page">
        {/* A. Hero Welcome Card */}
        <section aria-labelledby="dash-hero-title" className="dash-hero">
          <div className="dash-hero-content">
            <p className="dash-eyebrow">AIESEC IN HSUHK • SESSION 2026-2027</p>
            <h1 id="dash-hero-title">Project Horizon Command Center</h1>
            <p className="dash-subtitle">
              Finance, Legal, Administration &amp; Information Management — Central hub for
              proposals, deliverables, and team workflows.
            </p>

            <div className="dash-hero-actions">
              <button
                className="dash-cta-primary"
                onClick={() => openHorizon('overview')}
                type="button"
              >
                🚀 Enter Project Horizon Workspace →
              </button>
              <a
                className="dash-cta-secondary"
                href="https://docs.google.com/document/d/1pQZOl3bLLcp7QagaZ5x9LwbLzDmPBIUGL9-qnKK7Zno/edit?usp=sharing"
                rel="noopener noreferrer"
                target="_blank"
              >
                📄 Open Project Overview Doc ↗
              </a>
            </div>
          </div>
        </section>

        {/* B. Compact Deadline & Action Strip */}
        <section aria-label="Next milestone" className="dash-deadline-strip">
          <p className="dash-deadline-left">
            ⏰ Next Milestone: Project Proposal Submission — 30 Dec 2026, 23:59 (HKT)
          </p>
          <p className="dash-deadline-right">
            Send Word Doc via WhatsApp to Janko (Project Leader) &amp; update Google Sheet.
          </p>
        </section>

        {/* C. Minimalist 3-Card Team Snapshot */}
        <section aria-label="Team snapshot" className="dash-cards">
          {snapshotCards.map((card) => (
            <button
              aria-label={`Open ${card.title} in Project Horizon`}
              className={`dash-card tone-${card.tone} ${
                card.warning ? 'is-warning' : ''
              }`}
              key={card.id}
              onClick={() => openHorizon(card.id)}
              type="button"
            >
              <span className="dash-card-top">
                <span aria-hidden="true" className="dash-card-icon">
                  {card.icon}
                </span>
                <span aria-hidden="true" className="dash-card-arrow">
                  →
                </span>
              </span>
              <span className="dash-card-title">{card.title}</span>
              <span className="dash-card-pic">
                {card.picLabel}: <strong>{card.pic}</strong>
              </span>
              <span className="dash-card-badge">{card.badge}</span>
              <span className="dash-card-note">{card.note}</span>
            </button>
          ))}
        </section>
      </div>

      <HorizonAssistant onNavigateTab={(tab) => openHorizon(tab)} />
    </Layout>
  );
}

export default Dashboard;
