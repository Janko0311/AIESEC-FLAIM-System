import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import ProjectHorizon from '../pages/ProjectHorizon';

function renderHorizon() {
  return render(
    <MemoryRouter initialEntries={['/project-horizon']}>
      <ProjectHorizon />
    </MemoryRouter>,
  );
}

describe('Project Horizon tab', () => {
  test('shows deadline banner, quick-access links and default workflow overview', () => {
    renderHorizon();

    expect(screen.getByText(/PROPOSAL SUBMISSION DEADLINE: 30 Dec 2026, 23:59 \(HKT\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Google Sheet will be locked after 30 Dec 2026/i)).toBeInTheDocument();

    const overviewLink = screen.getByRole('link', { name: /Project Overview Doc/i });
    expect(overviewLink).toHaveAttribute(
      'href',
      'https://docs.google.com/document/d/1pQZOl3bLLcp7QagaZ5x9LwbLzDmPBIUGL9-qnKK7Zno/edit?usp=sharing',
    );
    expect(overviewLink).toHaveAttribute('target', '_blank');

    const sheetLinks = screen.getAllByRole('link', { name: /Proposal Gantt Chart|Open Proposal Sheet|Open actual Google Sheet|Open Proposal Sheet/i });
    expect(sheetLinks.length).toBeGreaterThan(0);
    sheetLinks.forEach((link) => {
      expect(link).toHaveAttribute(
        'href',
        'https://docs.google.com/spreadsheets/d/1iuKl6t_AovZ0EwOeAPVvwffQ7Mm0vpExQh-IYxVeUfE/edit?usp=sharing',
      );
    });

    expect(screen.getByText('Project Release')).toBeInTheDocument();
    expect(screen.getByText("Final Project Presentation")).toBeInTheDocument();
    expect(screen.getByText(/REMINDER FOR HENRY/i)).toBeInTheDocument();

    expect(screen.getByRole('columnheader', { name: 'Deliverables' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Task' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'PIC' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Progress' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Start Date' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'End Date' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Mark row 4 as reviewed' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Mark row 26 as reviewed' })).toBeInTheDocument();
  });

  test('switches between D1, D2 and D3 sub-views with interactive checklist', async () => {
    const user = userEvent.setup();
    renderHorizon();

    await user.click(screen.getByRole('tab', { name: /D1: AHK Website/i }));
    expect(screen.getByText(/Frontend 3D Vite Codebase/i)).toBeInTheDocument();
    expect(screen.getByText(/1 \/ 6 tasks completed/i)).toBeInTheDocument();

    const step2 = screen.getByRole('checkbox', {
      name: /Modify Stories & Blog section/i,
    });
    await user.click(step2);
    expect(screen.getByText(/2 \/ 6 tasks completed/i)).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /D2: Lead & EP Tracker/i }));
    expect(
      screen.getByText(/submitting a working Google Apps Script prototype/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/System Architecture/i)).toBeInTheDocument();
    expect(screen.getByText(/Timeline & HR Allocation/i)).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /D3: Financial Risk Report/i }));
    const resources = [
      /FLAIM P&L & SOFP Template/i,
      /2627 HSU FLAIM Reimbursement Master Tracker/i,
      /AIESEC Reporting Standards \(Folder\)/i,
      /HSUHK SAF Funding Guidelines \(PDF\)/i,
    ];
    resources.forEach((name) => {
      const link = screen.getByRole('link', { name });
      expect(link).toHaveAttribute('target', '_blank');
    });
    expect(screen.getByText(/Scenario A \(Low oGX Performance\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Scenario B \(High Performance\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Scenario C \(Crisis & Refunds\)/i)).toBeInTheDocument();
  });

  test('Chinese FAQ helper renders preset answers and action buttons without API calls', async () => {
    const user = userEvent.setup();
    renderHorizon();

    await user.click(screen.getByRole('button', { name: /打开 Project Horizon 小助手/i }));

    const dialog = screen.getByRole('dialog', { name: /Project Horizon 小助手/i });
    expect(within(dialog).getByText(/本地规则问答/i)).toBeInTheDocument();

    // Category pill immediately renders a structured answer card
    await user.click(within(dialog).getByRole('tab', { name: 'Henry 专属' }));
    expect(within(dialog).getByText(/不需要！千万别现在写代码做 Prototype/i)).toBeInTheDocument();
    expect(within(dialog).getByRole('link', { name: /打开 Proposal 表格填写排期/i })).toBeInTheDocument();

    // Preset question Q1
    await user.click(within(dialog).getByRole('button', { name: /12月30日之前我到底要交什么/i }));
    expect(
      within(dialog).getAllByText(/2026年12月30日 23:59/).length,
    ).toBeGreaterThan(0);
    expect(within(dialog).getByText(/WhatsApp 发给 Project Leader \(Janko\)/)).toBeInTheDocument();
    expect(within(dialog).getAllByRole('link', { name: /打开 Proposal 表格/i }).length).toBeGreaterThan(0);
    expect(within(dialog).getAllByRole('link', { name: /查看 Project Overview/i }).length).toBeGreaterThan(0);

    // Preset question Q3 with Sylvain & Linda filter
    await user.click(within(dialog).getByRole('tab', { name: 'Sylvain & Linda 专属' }));
    expect(within(dialog).getAllByText(/创收讨论 \(Revenue Maximization\)/).length).toBeGreaterThan(0);
    expect(within(dialog).getAllByText(/情景风险分析 \(Scenario Risk Analysis\)/).length).toBeGreaterThan(0);

    // Janko category
    await user.click(within(dialog).getByRole('tab', { name: 'Janko 专属' }));
    expect(within(dialog).getAllByText(/AHK WordPress Website/).length).toBeGreaterThan(0);
    expect(within(dialog).getAllByText(/a320_takeoff_scene\.glb/).length).toBeGreaterThan(0);

    // Internal action button navigates to D1 view and closes helper
    await user.click(within(dialog).getByRole('button', { name: /前往 D1 查看完整清单/i }));
    expect(screen.getByText(/D1: AHK WordPress Website/)).toBeInTheDocument();
  });
});
