import { useState } from 'react';
import { d1Checklist } from '../../data/horizonData';
import RichText from './RichText';

function D1View() {
  const [checked, setChecked] = useState(
    () => new Set(d1Checklist.filter((item) => item.done).map((item) => item.id)),
  );

  const completedCount = checked.size;
  const totalCount = d1Checklist.length;
  const percent = Math.round((completedCount / totalCount) * 100);

  const toggleItem = (id) => {
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <div className="ph-view">
      <section className="ph-section">
        <div className="ph-section-head">
          <div>
            <p className="ph-eyebrow">Deliverable 1 · PIC: Janko</p>
            <h2>D1: AHK WordPress Website</h2>
            <p className="ph-muted">
              From completed 3D Vite frontend to a live WordPress homepage for AIESEC in
              HSUHK. Tick each item as you complete it.
            </p>
          </div>
          <span className="ph-pill blue">90% Ready — Pending WP Migration &amp; Testing</span>
        </div>

        <div className="ph-d1-progress-card">
          <div className="ph-d1-progress-head">
            <div>
              <p className="ph-muted small">Checklist Progress</p>
              <h3>
                {completedCount} / {totalCount} tasks completed
              </h3>
            </div>
            <span className="ph-d1-percent">{percent}%</span>
          </div>
          <div className="ph-progress-track large">
            <span className="ph-progress-fill" style={{ width: `${percent}%` }} />
          </div>
        </div>

        <div className="ph-checklist-grid">
          {d1Checklist.map((item, index) => {
            const isDone = checked.has(item.id);
            return (
              <label
                className={`ph-checklist-item ${isDone ? 'done' : ''}`}
                key={item.id}
              >
                <input
                  checked={isDone}
                  onChange={() => toggleItem(item.id)}
                  type="checkbox"
                />
                <span aria-hidden="true" className="ph-checkbox-visual">
                  {isDone ? '✓' : ''}
                </span>
                <span className="ph-checklist-content">
                  <span className="ph-checklist-index">Step {index + 1}</span>
                  <span className="ph-checklist-text">
                    <RichText text={item.text} />
                  </span>
                </span>
              </label>
            );
          })}
        </div>

        <div className="ph-info-strip">
          <div className="ph-info-chip">
            <span className="ph-info-label">WP Upload Path</span>
            <code className="ph-inline-code">
              /wp-content/themes/[theme-name]/hsuhk-3d-app/
            </code>
          </div>
          <div className="ph-info-chip">
            <span className="ph-info-label">REST API Feed</span>
            <code className="ph-inline-code">/wp-json/wp/v2/posts?per_page=3&amp;_embed</code>
          </div>
          <div className="ph-info-chip">
            <span className="ph-info-label">Homepage Template</span>
            <code className="ph-inline-code">
              page-hsuhk-home.php · AIESEC HSUHK 3D Home
            </code>
          </div>
        </div>
      </section>
    </div>
  );
}

export default D1View;
