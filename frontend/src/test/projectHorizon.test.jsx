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

  test('interactive FLAIM sheet guide walks through role selection and step cards', async () => {
    const user = userEvent.setup();
    renderHorizon();
    await user.click(screen.getByRole('button', { name: /打开 Project Horizon 小助手/i }));
    const dialog = screen.getByRole('dialog', { name: /Project Horizon 小助手/i });

    const guideBanner = within(dialog).getByRole('button', {
      name: /必看：这个 Google 表格是什么？你是谁、该填哪一行？点我手把手教你！/i,
    });
    await user.click(guideBanner);

    expect(
      within(dialog).getByText(/欢迎来到 Project Horizon 填表指南/i),
    ).toBeInTheDocument();
    const sheetUrl =
      'https://docs.google.com/spreadsheets/d/1iuKl6t_AovZ0EwOeAPVvwffQ7Mm0vpExQh-IYxVeUfE/edit?usp=sharing';

    // Janko flow
    await user.click(
      within(dialog).getByRole('button', { name: /我是 Janko \(AHK Website\)/i }),
    );
    expect(within(dialog).getByText('Janko 专属 · AHK Website')).toBeInTheDocument();
    expect(within(dialog).getByText('Step 1 / 2')).toBeInTheDocument();
    expect(within(dialog).getByText(/Rows 4–10/)).toBeInTheDocument();
    expect(within(dialog).getByText('Send handover package')).toBeInTheDocument();
    expect(within(dialog).getByText('26/01/2027')).toBeInTheDocument();
    const jankoLink = within(dialog).getByRole('link', {
      name: /打开 Google Sheet \(切到 FLAIM 页\)/i,
    });
    expect(jankoLink).toHaveAttribute('href', sheetUrl);
    expect(jankoLink).toHaveAttribute('target', '_blank');

    await user.click(
      within(dialog).getByRole('button', { name: /下一步：你需要填什么/i }),
    );
    expect(within(dialog).getByText('Step 2 / 2')).toBeInTheDocument();
    expect(within(dialog).getByText(/确认 Heidi/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: /上一步/i }));
    expect(within(dialog).getByText('Step 1 / 2')).toBeInTheDocument();
    await user.click(
      within(dialog).getByRole('button', { name: /下一步：你需要填什么/i }),
    );

    // Henry flow
    await user.click(
      within(dialog).getByRole('button', { name: /重新选择身份/i }),
    );
    await user.click(
      within(dialog).getByRole('button', {
        name: /我是 Henry \(Internal Lead & EP Tracker\)/i,
      }),
    );
    expect(
      within(dialog).getByText('Henry 专属 · Internal Lead & EP Tracker'),
    ).toBeInTheDocument();
    await user.click(
      within(dialog).getByRole('button', { name: /下一步：你需要填什么/i }),
    );
    expect(within(dialog).getByText(/现在完全是空的/)).toBeInTheDocument();
    expect(within(dialog).getByText(/DD\/MM\/YYYY/)).toBeInTheDocument();

    // Sylvain & Linda flow + VPN secondary trigger
    await user.click(
      within(dialog).getByRole('button', { name: /重新选择身份/i }),
    );
    await user.click(
      within(dialog).getByRole('button', {
        name: /我是 Sylvain \/ Linda \(Financial Risk Report\)/i,
      }),
    );
    expect(
      within(dialog).getByText('Sylvain & Linda 专属 · Financial Risk Report'),
    ).toBeInTheDocument();
    await user.click(
      within(dialog).getByRole('button', { name: /下一步：你需要填什么/i }),
    );
    expect(within(dialog).getByText(/Rows 20–27 目前完全是空的/)).toBeInTheDocument();
    await user.click(
      within(dialog).getByRole('button', { name: /打开 Mac 连 HSUHK VPN 教程/i }),
    );
    expect(
      within(dialog).getAllByText(/第 1 步（共 4 步）：下载安装软件/).length,
    ).toBeGreaterThan(0);

    // Passerby flow
    await user.click(
      within(dialog).getByRole('button', { name: /重新选择身份/i }),
    );
    await user.click(
      within(dialog).getByRole('button', { name: /我只是路过看看整体结构/i }),
    );
    expect(within(dialog).getByText('全局速览 · 填表 3 条铁律')).toBeInTheDocument();
    expect(within(dialog).getByText(/切对标签页/)).toBeInTheDocument();
    expect(within(dialog).getByText(/善用下拉菜单/)).toBeInTheDocument();
    expect(within(dialog).getByText(/日期格式统一/)).toBeInTheDocument();
  });

  test('interactive HSUHK Mac VPN tutorial works through all four steps', async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });

    renderHorizon();
    await user.click(screen.getByRole('button', { name: /打开 Project Horizon 小助手/i }));
    const dialog = screen.getByRole('dialog', { name: /Project Horizon 小助手/i });

    // Featured preset appears under Sylvain & Linda and 全部问题
    await user.click(within(dialog).getByRole('tab', { name: 'Sylvain & Linda 专属' }));
    expect(
      within(dialog).getAllByRole('button', {
        name: /Sylvain 专属：在内地打不开 Google 表格？手把手教你用 Mac 连 HSUHK VPN/i,
      }).length,
    ).toBeGreaterThan(0);
    await user.click(within(dialog).getByRole('tab', { name: '全部问题' }));
    expect(
      within(dialog).getAllByRole('button', {
        name: /Sylvain 专属：在内地打不开 Google 表格？手把手教你用 Mac 连 HSUHK VPN/i,
      }).length,
    ).toBeGreaterThan(0);

    await user.click(
      within(dialog).getByRole('button', {
        name: /Sylvain 专属：在内地打不开 Google 表格？手把手教你用 Mac 连 HSUHK VPN/i,
      }),
    );

    // Step 1
    expect(within(dialog).getAllByText(/第 1 步（共 4 步）：下载安装软件/).length).toBeGreaterThan(0);
    const download = within(dialog).getByRole('link', { name: /下载 FortiClient \(Mac 版\)/i });
    expect(download).toHaveAttribute(
      'href',
      'https://links.fortinet.com/forticlient/mac/vpnagent',
    );
    expect(download).toHaveAttribute('target', '_blank');
    const pdf = within(dialog).getByRole('link', { name: /查看 ITSC 官方 PDF 指引/i });
    expect(pdf.getAttribute('href')).toContain('HSUHK%20SSLVPN%20(macOS)');
    expect(pdf).toHaveAttribute('target', '_blank');

    // Step 2 — configure + copy server address
    await user.click(within(dialog).getByRole('button', { name: /下一步：配置 VPN 参数/i }));
    expect(within(dialog).getByText(/第 2 步（共 4 步）：填写 HSUHK VPN 资料/)).toBeInTheDocument();
    expect(within(dialog).getByText('sslvpn.hsu.edu.hk')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: /复制地址/i }));
    expect(writeText).toHaveBeenCalledWith('sslvpn.hsu.edu.hk');
    expect(within(dialog).getByRole('button', { name: /已复制!/i })).toBeInTheDocument();

    // Step 3 — login + test sheet link
    await user.click(within(dialog).getByRole('button', { name: /下一步：登录恒大账号/i }));
    expect(within(dialog).getByText(/第 3 步（共 4 步）：登录恒大 M365 账号/)).toBeInTheDocument();
    const testLink = within(dialog).getByRole('link', { name: /马上测试打开 Proposal 表格/i });
    expect(testLink).toHaveAttribute('href', 'https://google.com');
    expect(testLink).toHaveAttribute('target', '_blank');

    // Step 4 — troubleshooting + navigation
    await user.click(
      within(dialog).getByRole('button', { name: /连不上 \/ 报错卡住了？点我看解决方法/i }),
    );
    expect(
      within(dialog).getByText(/第 4 步（排坑指南）：遇到报错或一直转圈怎么办？/),
    ).toBeInTheDocument();
    expect(within(dialog).getByText(/FortiClientPacketFilter/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: /返回第 3 步/i }));
    expect(within(dialog).getByText(/第 3 步（共 4 步）：登录恒大 M365 账号/)).toBeInTheDocument();
    await user.click(
      within(dialog).getByRole('button', { name: /连不上 \/ 报错卡住了？点我看解决方法/i }),
    );
    await user.click(within(dialog).getByRole('button', { name: /重新开始 VPN 教程/i }));
    expect(within(dialog).getAllByText(/第 1 步（共 4 步）：下载安装软件/).length).toBeGreaterThan(0);
  });
});
