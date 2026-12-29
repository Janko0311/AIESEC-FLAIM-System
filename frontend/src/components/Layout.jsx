import { useState } from 'react';
import Sidebar from './Sidebar';
import MobileNav from './MobileNav';
import Topbar from './Topbar';
import ActionModal from './ActionModal';

function Layout({
  title,
  subtitle,
  children,
  topbarActionLabel = '+ New Task',
  topbarActionHref,
  topbarModalTitle = 'New Task',
  topbarModalMessage = 'This is a frontend-only simulation. No backend data is being saved.',
  hideTopbar = false,
  mobileCompactTopbar = false,
  mobileFullBleed = false,
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="app-shell">
      <Sidebar />
      <MobileNav />

      <main
        className={`main-content ${mobileFullBleed ? 'mobile-full-bleed' : ''}`}
      >
        {!hideTopbar && (
          <Topbar
            compactMobile={mobileCompactTopbar}
            title={title}
            subtitle={subtitle}
            primaryActionLabel={topbarActionLabel}
            primaryActionHref={topbarActionHref}
            onPrimaryAction={() => setOpen(true)}
          />
        )}

        {children}

        <ActionModal
          open={open}
          title={topbarModalTitle}
          message={topbarModalMessage}
          onClose={() => setOpen(false)}
        />
      </main>
    </div>
  );
}

export default Layout;
