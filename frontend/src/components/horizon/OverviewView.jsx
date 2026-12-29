import { useMemo, useState } from 'react';
import {
  deliverables,
  horizonLinks,
  milestones,
  proposalSheetRows,
} from '../../data/horizonData';
import RichText from './RichText';

const sheetFilters = [
  { id: 'all', label: 'All rows (4–26)' },
  { id: 'D1', label: 'D1: AHK Website' },
  { id: 'D2', label: 'D2: Lead & EP Tracker' },
  { id: 'D3', label: 'D3: Financial Risk Report' },
];

function progressTone(progress) {
  const value = parseInt(progress, 10);
  if (value >= 100) return 'done';
  if (value >= 50) return 'high';
  if (value > 0) return 'mid';
  return 'todo';
}

function OverviewView({ onNavigateTab }) {
  const [selectedMilestone, setSelectedMilestone] = useState(2);
  const [sheetFilter, setSheetFilter] = useState('all');
  const [reviewedRows, setReviewedRows] = useState(() => new Set());

  const currentMilestone = milestones.find((item) => item.id === selectedMilestone);

  const filteredRows = useMemo(() => {
    if (sheetFilter === 'all') return proposalSheetRows;
    return proposalSheetRows.filter((row) =>
      row.deliverable.toUpperCase().startsWith(sheetFilter),
    );
  }, [sheetFilter]);

  const toggleReviewed = (rowNumber) => {
    setReviewedRows((prev) => {
      const next = new Set(prev);
      if (next.has(rowNumber)) next.delete(rowNumber);
      else next.add(rowNumber);
      return next;
    });
  };

  return (
    <div className="ph-view">
      {/* Timeline Stepper */}
      <section className="ph-section">
        <div className="ph-section-head">
          <div>
            <p className="ph-eyebrow">Project Roadmap</p>
            <h2>Visual Timeline Stepper</h2>
            <p className="ph-muted">
              Five milestones from release to ICON&apos;27. Click any milestone to view its
              action items.
            </p>
          </div>
          <span className="ph-pill blue">Current phase: 30 Dec 2026 Proposal Submission</span>
        </div>

        <div className="ph-timeline" role="list" aria-label="Project Horizon milestones">
          {milestones.map((milestone, index) => {
            const isSelected = milestone.id === selectedMilestone;
            return (
              <div className="ph-timeline-item" key={milestone.id} role="listitem">
                <button
                  aria-pressed={isSelected}
                  className={`ph-timeline-step ${milestone.current ? 'current' : ''} ${
                    isSelected ? 'selected' : ''
                  }`}
                  onClick={() => setSelectedMilestone(milestone.id)}
                  type="button"
                >
                  <span className="ph-timeline-date">{milestone.date}</span>
                  <span className="ph-timeline-node">
                    <span className="ph-timeline-dot">{milestone.id}</span>
                    {index < milestones.length - 1 && (
                      <span aria-hidden="true" className="ph-timeline-line" />
                    )}
                  </span>
                  <span className="ph-timeline-title">{milestone.title}</span>
                  {milestone.current && (
                    <span className="ph-timeline-current-badge">● Current Phase</span>
                  )}
                </button>
              </div>
            );
          })}
        </div>

        {currentMilestone && (
          <div className="ph-milestone-detail">
            <div className="ph-milestone-detail-head">
              <span className="ph-milestone-number">Milestone {currentMilestone.id}</span>
              <h3>{currentMilestone.title}</h3>
              <p className="ph-muted">{currentMilestone.date}</p>
            </div>
            <p className="ph-milestone-desc">
              <RichText text={currentMilestone.description} />
            </p>
            <ul className="ph-check-list">
              {currentMilestone.details.map((detail) => (
                <li key={detail}>
                  <RichText text={detail} />
                </li>
              ))}
            </ul>
            {currentMilestone.current && (
              <div className="ph-inline-actions">
                <a
                  className="ph-link-btn"
                  href={horizonLinks.proposalSheet}
                  rel="noopener noreferrer"
                  target="_blank"
                >
                  📊 Open Proposal Sheet ↗
                </a>
                <a
                  className="ph-link-btn ghost"
                  href={horizonLinks.overviewDoc}
                  rel="noopener noreferrer"
                  target="_blank"
                >
                  📄 Project Overview Doc ↗
                </a>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Team & Deliverable Cards */}
      <section className="ph-section">
        <div className="ph-section-head">
          <div>
            <p className="ph-eyebrow">Team &amp; Ownership</p>
            <h2>Deliverable Cards</h2>
            <p className="ph-muted">
              Three deliverables, three owners. Open each workspace for detailed checklists,
              blueprints and resources.
            </p>
          </div>
        </div>

        <div className="ph-deliverables-grid">
          {deliverables.map((item) => (
            <article className={`ph-deliverable-card tone-${item.tone}`} key={item.id}>
              <div className="ph-deliverable-top">
                <span className="ph-deliverable-icon">{item.icon}</span>
                <span className="ph-deliverable-tag">{item.tag}</span>
              </div>

              <h3>{item.title}</h3>

              <p className="ph-deliverable-pic">
                <span className="ph-muted">PIC</span>{' '}
                <strong>{item.pic}</strong>
              </p>

              <div className={`ph-status-badge tone-${item.tone}`}>{item.status}</div>

              <div className="ph-progress-track" aria-label={`${item.title} progress`}>
                <span
                  className="ph-progress-fill"
                  style={{ width: `${item.progress}%` }}
                />
              </div>

              <p className="ph-deliverable-summary">{item.summary}</p>

              {item.reminder && (
                <div className="ph-reminder-callout" role="note">
                  <span aria-hidden="true" className="ph-reminder-icon">
                    ⚠️
                  </span>
                  <p>{item.reminder}</p>
                </div>
              )}

              <button
                className="ph-card-action"
                onClick={() => onNavigateTab(item.view)}
                type="button"
              >
                Open {item.tag} workspace →
              </button>
            </article>
          ))}
        </div>
      </section>

      {/* Proposal Sheet Preview / Checklist */}
      <section className="ph-section">
        <div className="ph-section-head">
          <div>
            <p className="ph-eyebrow">FLAIM Tab · Rows 4–26</p>
            <h2>Proposal Sheet Preview &amp; Checklist</h2>
            <p className="ph-muted">
              Mirror of the <strong>FLAIM</strong> tab in{' '}
              <strong>[Project Horizon] Project Proposal</strong>. Use this preview to see
              exactly how each row should be filled out, then submit in the actual Google
              Sheet.
            </p>
          </div>
          <a
            className="ph-link-btn"
            href={horizonLinks.proposalSheet}
            rel="noopener noreferrer"
            target="_blank"
          >
            📊 Open actual Google Sheet ↗
          </a>
        </div>

        <div className="ph-sheet-toolbar">
          <div className="ph-filter-chips">
            {sheetFilters.map((filter) => (
              <button
                className={`ph-filter-chip ${sheetFilter === filter.id ? 'active' : ''}`}
                key={filter.id}
                onClick={() => setSheetFilter(filter.id)}
                type="button"
              >
                {filter.label}
              </button>
            ))}
          </div>
          <span className="ph-review-counter">
            ✓ {reviewedRows.size} / {proposalSheetRows.length} rows reviewed
            <span className="ph-review-hint"> · click row # to tick</span>
          </span>
        </div>

        <div className="ph-sheet-wrapper">
          <table className="ph-sheet-table">
            <thead>
              <tr>
                <th className="ph-row-num-col">#</th>
                <th>Deliverables</th>
                <th>Task</th>
                <th>PIC</th>
                <th>Progress</th>
                <th>Start Date</th>
                <th>End Date</th>
              </tr>
            </thead>
            <tbody>
              {filteredRows.map((row) => {
                const reviewed = reviewedRows.has(row.row);
                return (
                  <tr className={reviewed ? 'reviewed' : ''} key={row.row}>
                    <td className="ph-row-num-col">
                      <button
                        aria-label={`Mark row ${row.row} as reviewed`}
                        aria-pressed={reviewed}
                        className={`ph-row-num-btn ${reviewed ? 'reviewed' : ''}`}
                        onClick={() => toggleReviewed(row.row)}
                        title="Toggle preview review"
                        type="button"
                      >
                        {reviewed ? '✓' : row.row}
                      </button>
                    </td>
                    <td>
                      <span className="ph-sheet-deliverable">{row.deliverable}</span>
                    </td>
                    <td>{row.task}</td>
                    <td>
                      <span className="ph-sheet-pic">{row.pic}</span>
                    </td>
                    <td>
                      <span className={`ph-progress-pill ${progressTone(row.progress)}`}>
                        {row.progress}
                      </span>
                    </td>
                    <td className="ph-sheet-date">{row.startDate}</td>
                    <td className="ph-sheet-date">{row.endDate}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <p className="ph-sheet-footnote">
          Preview only — rows 4–26 in the real <code className="ph-inline-code">FLAIM</code>{' '}
          tab are the submission source of truth. Remember to fill in{' '}
          <strong>Task</strong>, <strong>PIC</strong>, <strong>Start Date</strong> and{' '}
          <strong>End Date</strong> for every task, then send your Proposal Word Document to
          Janko via WhatsApp.
        </p>
      </section>
    </div>
  );
}

export default OverviewView;
