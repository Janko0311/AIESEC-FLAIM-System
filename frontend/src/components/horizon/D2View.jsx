import { d2Blueprint, horizonLinks } from '../../data/horizonData';

function BlueprintWireframe({ type }) {
  if (type === 'architecture') {
    return (
      <div className="ph-wire ph-wire-architecture">
        <div className="ph-wire-node blue">
          <span className="ph-wire-node-title">Apps Script Web App</span>
          <span className="ph-wire-node-sub">UI · role-based views</span>
        </div>
        <div className="ph-wire-arrows">
          <span>⇄</span>
          <small>read / write</small>
        </div>
        <div className="ph-wire-node cyan">
          <span className="ph-wire-node-title">Google Sheets Backend</span>
          <span className="ph-wire-node-sub">Leads · CC · EP data</span>
        </div>
      </div>
    );
  }

  if (type === 'funnel') {
    const bars = [
      { label: 'Leads', width: '100%' },
      { label: 'CC Scheduled / Done', width: '78%' },
      { label: 'EP Sign-ups', width: '56%' },
      { label: 'Approved', width: '34%' },
    ];
    return (
      <div className="ph-wire ph-wire-funnel">
        {bars.map((bar) => (
          <div className="ph-funnel-row" key={bar.label}>
            <span className="ph-funnel-label">{bar.label}</span>
            <span className="ph-funnel-track">
              <span className="ph-funnel-bar" style={{ width: bar.width }} />
            </span>
          </div>
        ))}
      </div>
    );
  }

  if (type === 'tracker') {
    return (
      <div className="ph-wire ph-wire-table">
        <div className="ph-wire-table-row head">
          <span>Lead</span>
          <span>Stage</span>
          <span>CC Status</span>
          <span>Follow-up</span>
        </div>
        <div className="ph-wire-table-row">
          <span>A. Chan</span>
          <span>Contacted</span>
          <span className="ph-wire-pill blue">Scheduled</span>
          <span>Fri</span>
        </div>
        <div className="ph-wire-table-row">
          <span>M. Lee</span>
          <span>Qualified</span>
          <span className="ph-wire-pill green">Done</span>
          <span>Next week</span>
        </div>
      </div>
    );
  }

  if (type === 'privacy') {
    return (
      <div className="ph-wire ph-wire-privacy">
        <div className="ph-privacy-panel">
          <span className="ph-privacy-role">General Member</span>
          <span className="ph-privacy-field">EP Name · Status</span>
          <span className="ph-privacy-field locked">🔒 Screening answers — hidden</span>
        </div>
        <div className="ph-privacy-panel admin">
          <span className="ph-privacy-role">Exco / Admin</span>
          <span className="ph-privacy-field">EP Name · Status</span>
          <span className="ph-privacy-field visible">✓ Confidential screening visible</span>
        </div>
      </div>
    );
  }

  return (
    <div className="ph-wire ph-wire-timeline">
      <div className="ph-wire-timeline-labels">
        <span>Jan 2027</span>
        <span>Feb 2027</span>
        <span>13 Feb</span>
      </div>
      <div className="ph-wire-timeline-track">
        <span style={{ width: '26%' }} className="blue" />
        <span style={{ width: '24%' }} className="cyan" />
        <span style={{ width: '28%' }} className="indigo" />
        <span style={{ width: '22%' }} className="amber" />
      </div>
      <div className="ph-wire-timeline-months">
        <span>Schema &amp; backend</span>
        <span>Dashboard</span>
        <span>Trackers</span>
        <span>UAT</span>
      </div>
    </div>
  );
}

function D2View() {
  return (
    <div className="ph-view">
      <section className="ph-warning-banner" role="alert">
        <div className="ph-warning-icon">⚠️</div>
        <div>
          <h2>STOP &amp; READ BEFORE BUILDING</h2>
          <p>
            For the <strong>30 Dec 2026</strong> deadline, you are{' '}
            <strong>NOT</strong> submitting a working Google Apps Script prototype! You only
            need to submit a <strong>Project Proposal (Word Document)</strong> outlining your
            system structure, fields, and timeline, plus fill in your tasks in the Proposal
            Google Sheet.
          </p>
        </div>
      </section>

      <section className="ph-section">
        <div className="ph-section-head">
          <div>
            <p className="ph-eyebrow">Deliverable 2 · PIC: Henry</p>
            <h2>Proposal Structure Blueprint</h2>
            <p className="ph-muted">
              A visual wireframe guide for Henry&apos;s Proposal Word Document — mirror these
              five sections when drafting your submission.
            </p>
          </div>
          <a
            className="ph-link-btn"
            href={horizonLinks.proposalSheet}
            rel="noopener noreferrer"
            target="_blank"
          >
            📊 Fill Proposal Sheet Timeline ↗
          </a>
        </div>

        <div className="ph-blueprint-grid">
          {d2Blueprint.map((item) => (
            <article className="ph-blueprint-card" key={item.id}>
              <div className="ph-blueprint-head">
                <span className="ph-blueprint-num">{item.id}</span>
                <div>
                  <h3>{item.title}</h3>
                  <p className="ph-muted">{item.description}</p>
                </div>
              </div>

              <BlueprintWireframe type={item.wireframe} />

              <p className="ph-blueprint-note">
                <span aria-hidden="true">✏️</span> Include in Word Doc: {item.wireframeNote}
              </p>
            </article>
          ))}
        </div>
      </section>

      <section className="ph-section ph-d2-reminder-strip">
        <div className="ph-d2-reminder-item">
          <span className="ph-d2-reminder-key">30 Dec Deliverable</span>
          <span>Proposal Word Document + FLAIM tab timeline (rows 4–26)</span>
        </div>
        <div className="ph-d2-reminder-item">
          <span className="ph-d2-reminder-key">Do NOT build yet</span>
          <span>No prototype, no Apps Script code until the proposal is approved</span>
        </div>
        <div className="ph-d2-reminder-item">
          <span className="ph-d2-reminder-key">Submission Method</span>
          <span>WhatsApp the Word Doc to Janko before 30 Dec 2026, 23:59 HKT</span>
        </div>
      </section>
    </div>
  );
}

export default D2View;
