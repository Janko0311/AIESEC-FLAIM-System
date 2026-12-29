import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import Dashboard from '../pages/Dashboard';
import ProjectHorizon from '../pages/ProjectHorizon';

function renderApp() {
  return render(
    <MemoryRouter initialEntries={['/dashboard']}>
      <Routes>
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/project-horizon" element={<ProjectHorizon />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('Dashboard Project Horizon launchpad', () => {
  test('renders hero, deadline strip and minimalist team snapshot without old operations content', () => {
    renderApp();

    expect(screen.getByText('AIESEC IN HSUHK • SESSION 2026-2027')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Project Horizon Command Center' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Central hub for proposals, deliverables, and team workflows/i)).toBeInTheDocument();

    expect(
      screen.getByText('⏰ Next Milestone: Project Proposal Submission — 30 Dec 2026, 23:59 (HKT)'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Send Word Doc via WhatsApp to Janko (Project Leader) & update Google Sheet.'),
    ).toBeInTheDocument();

    expect(screen.getByText('D1: AHK WordPress Website')).toBeInTheDocument();
    expect(screen.getByText('Codebase Ready • WP Migration')).toBeInTheDocument();
    expect(screen.getByText('D2: Internal Lead & EP Tracker')).toBeInTheDocument();
    expect(screen.getByText('Proposal Phase (Word Doc Only)')).toBeInTheDocument();
    expect(screen.getByText('D3: Financial Risk Report')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Open D1: AHK WordPress Website in Project Horizon/i }),
    ).toHaveTextContent('PIC: Janko');
    expect(
      screen.getByRole('button', { name: /Open D2: Internal Lead & EP Tracker in Project Horizon/i }),
    ).toHaveTextContent('PIC: Henry');
    expect(
      screen.getByRole('button', { name: /Open D3: Financial Risk Report in Project Horizon/i }),
    ).toHaveTextContent('PICs: Sylvain & Linda');

    // Old monthly operations content and topbar actions are removed
    expect(screen.queryByText(/Monthly Operational Deadlines/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Reimbursement SOP/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Create Reimbursement Case/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /\+\s*New Task/i })).not.toBeInTheDocument();
  });

  test('secondary CTA links to Project Overview Doc in a new tab', () => {
    renderApp();

    const link = screen.getByRole('link', { name: /Open Project Overview Doc/i });
    expect(link).toHaveAttribute(
      'href',
      'https://docs.google.com/document/d/1pQZOl3bLLcp7QagaZ5x9LwbLzDmPBIUGL9-qnKK7Zno/edit?usp=sharing',
    );
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  test('primary CTA navigates to Project Horizon and opens Overview & Workflow', async () => {
    const user = userEvent.setup();
    renderApp();

    await user.click(screen.getByRole('button', { name: /Enter Project Horizon Workspace/i }));

    expect(screen.getByRole('heading', { name: 'Visual Timeline Stepper' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Overview & Workflow' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  test('team snapshot cards navigate to the matching deliverable sub-tab', async () => {
    const user = userEvent.setup();
    renderApp();

    await user.click(
      screen.getByRole('button', { name: /Open D2: Internal Lead & EP Tracker in Project Horizon/i }),
    );

    expect(screen.getByRole('tab', { name: /D2: Lead & EP Tracker/i })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(
      screen.getByText(/submitting a working Google Apps Script prototype/i),
    ).toBeInTheDocument();

    // Assistant internal action returns to the matching tab as well
    const dialogButton = screen.getByRole('button', { name: /打开 Project Horizon 小助手/i });
    await user.click(dialogButton);
    const dialog = screen.getByRole('dialog', { name: /Project Horizon 小助手/i });
    await user.click(within(dialog).getByRole('tab', { name: 'Janko 专属' }));
    await user.click(within(dialog).getByRole('button', { name: /前往 D1 查看完整清单/i }));

    expect(screen.getByRole('tab', { name: /D1: AHK Website/i })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });
});
