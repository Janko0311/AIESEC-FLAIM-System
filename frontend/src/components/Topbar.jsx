function Topbar({
  title = 'FLAIM Control Panel',
  subtitle = 'Welcome back',
  onPrimaryAction,
  primaryActionLabel = '+ New Task',
  primaryActionHref,
  compactMobile = false,
}) {
  return (
    <header className={`topbar ${compactMobile ? 'compact-mobile' : ''}`}>
      <div>
        <p className="muted small">{subtitle}</p>
        <h2>{title}</h2>
      </div>

      <div className="topbar-actions">
        <input
          className="search-input"
          type="text"
          placeholder="Search records, claims, contracts..."
        />
        {primaryActionHref ? (
          <a
            className="btn-primary"
            href={primaryActionHref}
            rel="noopener noreferrer"
            target="_blank"
          >
            {primaryActionLabel}
          </a>
        ) : (
          <button className="btn-primary" onClick={onPrimaryAction}>
            {primaryActionLabel}
          </button>
        )}
      </div>
    </header>
  );
}

export default Topbar;
