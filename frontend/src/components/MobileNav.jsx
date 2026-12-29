import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';

const mobileNavItems = [
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/project-horizon', label: 'Project Horizon' },
  { to: '/finance', label: 'Finance' },
  { to: '/reimbursement', label: 'Reimbursement' },
  { to: '/legal', label: 'Legal' },
  { to: '/admin-im', label: 'Admin & IM' },
  { to: '/stocktake', label: 'Stocktake' },
];

function MobileNav() {
  const [open, setOpen] = useState(false);
  const location = useLocation();

  const isDashboard = location.pathname === '/dashboard';
  const shortcut = isDashboard
    ? { label: 'Horizon', to: '/project-horizon' }
    : { label: 'Home', to: '/dashboard' };

  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!open) return undefined;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);

    const media = window.matchMedia('(min-width: 768px)');
    const handleMediaChange = (event) => {
      if (event.matches) setOpen(false);
    };
    media.addEventListener?.('change', handleMediaChange);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
      media.removeEventListener?.('change', handleMediaChange);
    };
  }, [open]);

  return (
    <div className="mobile-nav">
      <header className="mobile-topbar">
        <Link
          aria-label="FLAIM HSUHK home"
          className="mobile-brand"
          to="/dashboard"
        >
          <span aria-hidden="true" className="mobile-brand-logo">
            F
          </span>
          <span className="mobile-brand-title">FLAIM • HSUHK</span>
        </Link>

        <div className="mobile-topbar-actions">
          <Link
            className={`mobile-shortcut ${isDashboard ? 'accent' : ''}`}
            onClick={() => setOpen(false)}
            to={shortcut.to}
          >
            {shortcut.label}
          </Link>

          <button
            aria-expanded={open}
            aria-label={open ? 'Close navigation menu' : 'Open navigation menu'}
            className={`mobile-hamburger ${open ? 'open' : ''}`}
            onClick={() => setOpen((prev) => !prev)}
            type="button"
          >
            <span aria-hidden="true" className="mobile-hamburger-line" />
            <span aria-hidden="true" className="mobile-hamburger-line" />
          </button>
        </div>
      </header>

      {open && (
        <div
          aria-label="Navigation menu"
          aria-modal="true"
          className="mobile-nav-overlay"
          role="dialog"
        >
          <div className="mobile-nav-overlay-top">
            <span className="mobile-brand">
              <span aria-hidden="true" className="mobile-brand-logo">
                F
              </span>
              <span className="mobile-brand-title">FLAIM • HSUHK</span>
            </span>
            <button
              aria-label="Close navigation menu"
              className="mobile-nav-close"
              onClick={() => setOpen(false)}
              type="button"
            >
              ✕
            </button>
          </div>

          <nav aria-label="Mobile primary navigation" className="mobile-nav-links">
            {mobileNavItems.map((item) => (
              <NavLink
                className={({ isActive }) =>
                  `mobile-nav-link ${isActive ? 'active' : ''}`
                }
                key={item.to}
                onClick={() => setOpen(false)}
                to={item.to}
              >
                {({ isActive }) => (
                  <>
                    <span>{item.label}</span>
                    {isActive && (
                      <span className="mobile-nav-indicator">
                        <span aria-hidden="true" className="mobile-nav-dot" />
                        Active
                      </span>
                    )}
                  </>
                )}
              </NavLink>
            ))}
          </nav>
        </div>
      )}
    </div>
  );
}

export default MobileNav;
