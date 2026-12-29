import { d3Parts, d3Resources } from '../../data/horizonData';

function PartVisual({ type }) {
  if (type === 'statements') {
    return (
      <div className="ph-d3-visual ph-d3-visual-statements">
        <div className="ph-statement-card">
          <span className="ph-statement-label">Profit &amp; Loss</span>
          <span className="ph-statement-sub">Accrual basis</span>
          <div className="ph-mini-chart">
            <span style={{ height: '42%' }} />
            <span style={{ height: '68%' }} />
            <span style={{ height: '54%' }} />
            <span style={{ height: '86%' }} />
            <span style={{ height: '72%' }} />
          </div>
        </div>
        <div className="ph-statement-card">
          <span className="ph-statement-label">Statement of Financial Position</span>
          <span className="ph-equation">
            Assets <em>=</em> Liabilities <em>+</em> Equity
          </span>
          <div className="ph-area-split">
            <span className="blue" style={{ width: '58%' }} />
            <span className="cyan" style={{ width: '26%' }} />
            <span className="amber" style={{ width: '16%' }} />
          </div>
        </div>
      </div>
    );
  }

  if (type === 'revenue') {
    return (
      <div className="ph-d3-visual ph-d3-visual-revenue">
        <div className="ph-revenue-tile">
          <span>🎓</span>
          <strong>SAF Funding</strong>
          <small>Student Activities Fund</small>
        </div>
        <div className="ph-revenue-tile">
          <span>📈</span>
          <strong>EP Conversion</strong>
          <small>Lead → EP sign-up</small>
        </div>
        <div className="ph-revenue-tile">
          <span>💳</span>
          <strong>Fee Collection</strong>
          <small>Faster, cleaner billing</small>
        </div>
        <div className="ph-revenue-tile">
          <span>🌱</span>
          <strong>Sustainability</strong>
          <small>Non-profit continuity</small>
        </div>
      </div>
    );
  }

  return null;
}

function D3View() {
  return (
    <div className="ph-view">
      <section className="ph-section">
        <div className="ph-section-head">
          <div>
            <p className="ph-eyebrow">Deliverable 3 · PICs: Sylvain &amp; Linda</p>
            <h2>D3: Financial Risk Report</h2>
            <p className="ph-muted">
              Dedicated resource hub and deliverable breakdown for the Financial Risk Report
              (data as at 30 Nov 2026).
            </p>
          </div>
          <span className="ph-pill amber">Proposal due 30 Dec 2026 · Final due 13 Feb 2027</span>
        </div>

        <div className="ph-resource-grid">
          {d3Resources.map((resource) => (
            <a
              className={`ph-resource-card tone-${resource.tone}`}
              href={resource.url}
              key={resource.label}
              rel="noopener noreferrer"
              target="_blank"
            >
              <span className="ph-resource-icon">{resource.icon}</span>
              <span className="ph-resource-body">
                <strong>{resource.label}</strong>
                <small>{resource.description}</small>
              </span>
              <span aria-hidden="true" className="ph-resource-arrow">
                ↗
              </span>
            </a>
          ))}
        </div>
      </section>

      <section className="ph-section">
        <div className="ph-section-head">
          <div>
            <p className="ph-eyebrow">What to Plan in Your Proposal</p>
            <h2>Visual Deliverable Breakdown</h2>
            <p className="ph-muted">
              Three core parts the final report must cover. Use these as the backbone of your
              30 Dec Proposal Word Document.
            </p>
          </div>
        </div>

        <div className="ph-d3-parts">
          {d3Parts.map((part) => (
            <article className={`ph-d3-part accent-${part.accent}`} key={part.id}>
              <div className="ph-d3-part-head">
                <span className="ph-d3-part-icon">{part.icon}</span>
                <div>
                  <span className="ph-d3-part-label">{part.part}</span>
                  <h3>{part.title}</h3>
                </div>
              </div>

              {part.points.length > 0 && (
                <ul className="ph-d3-points">
                  {part.points.map((point) => (
                    <li key={point}>{point}</li>
                  ))}
                </ul>
              )}

              {part.scenarios && (
                <div className="ph-scenario-grid">
                  {part.scenarios.map((scenario) => (
                    <div
                      className={`ph-scenario-card tone-${scenario.tone}`}
                      key={scenario.key}
                    >
                      <span className="ph-scenario-key">Scenario {scenario.key}</span>
                      <strong>{scenario.name}</strong>
                      <p>{scenario.detail}</p>
                    </div>
                  ))}
                </div>
              )}

              <PartVisual type={part.visual} />
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

export default D3View;
