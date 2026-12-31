import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import ProjectHorizon from '../pages/ProjectHorizon';

const SHEET_URL =
  'https://docs.google.com/spreadsheets/d/1iuKl6t_AovZ0EwOeAPVvwffQ7Mm0vpExQh-IYxVeUfE/edit?usp=sharing';
const OVERVIEW_URL =
  'https://docs.google.com/document/d/1pQZOl3bLLcp7QagaZ5x9LwbLzDmPBIUGL9-qnKK7Zno/edit?usp=sharing';

function renderHorizon() {
  return render(
    <MemoryRouter initialEntries={['/project-horizon']}>
      <ProjectHorizon />
    </MemoryRouter>,
  );
}

const jsonResponse = (data, { ok = true, status = 200 } = {}) => ({
  ok,
  status,
  json: async () => data,
});

const STARTERS_PAYLOAD = {
  categories: [
    '全部问题',
    '交稿与死线',
    'Henry 专属',
    'Sylvain & Linda 专属',
    'Janko 专属',
  ],
  pinnedPrompt: {
    id: 'sheet-guide',
    category: '填表指南',
    question:
      '🙋‍♂️ 必看：这个 Google 表格是什么？你是谁、该填哪一行？点我手把手教你！',
    featured: true,
    pinned: true,
  },
  starters: [
    {
      id: 'q1',
      category: '交稿与死线',
      question: '📅 12月30日之前我到底要交什么？怎么交？',
    },
    {
      id: 'q2',
      category: 'Henry 专属',
      question: '💻 Henry 专属：我现在就要把 Lead & EP Tracker 做出来吗？',
    },
    {
      id: 'q3',
      category: 'Sylvain & Linda 专属',
      question:
        '📊 Sylvain & Linda 专属：Financial Risk Report 要包含什么？参考文件在哪里？',
    },
    {
      id: 'q4',
      category: 'Janko 专属',
      question: '🌐 Janko 专属：AHK WordPress Website 目前的进度和待办是什么？',
    },
  ],
};

const makeChatAnswer = (query = '') => {
  if (/必看|Google 表格是什么|该填哪一行/i.test(query)) {
    return {
      badge: '填表指南 · Google Sheet 怎么填',
      steps: [
        {
          stepNumber: 1,
          totalSteps: 2,
          title: '这个 Google Sheet 是什么？',
          summary:
            '它是 **[Project Horizon] Project Proposal** 总表，打开后先切到底部蓝色的 `FLAIM` 标签页。',
          calloutBox: '截止后 Google Sheet 会被锁定。',
          actionLinks: [
            { label: '📊 打开 Google Sheet (切到 FLAIM 页)', url: SHEET_URL },
          ],
          nextButtonText: '下一步：你是谁、该填哪一行？ →',
        },
        {
          stepNumber: 2,
          totalSteps: 2,
          title: '你是谁、该填哪一行？',
          summary:
            '**Henry：** Rows 12–15；**Sylvain & Linda：** Rows 20–27；**Janko：** Rows 4–10。',
          calloutBox: 'Columns E & F 日期请用 `DD/MM/YYYY` 补齐。',
          actionLinks: [{ label: '📄 查看 Project Overview', url: OVERVIEW_URL }],
          nextButtonText: '',
        },
      ],
      followUpQuestions: [
        'Henry 的 Rows 12–15 要填什么？',
        '12月30日之前要交什么？',
      ],
    };
  }

  if (/Henry/i.test(query)) {
    return {
      badge: 'Henry 专属 · Internal Lead & EP Tracker',
      steps: [
        {
          stepNumber: 1,
          totalSteps: 2,
          title: '你的地盘在哪里',
          summary:
            '你的专属区域在 **Rows 12–15**，对应 Deliverable **Internal Lead & EP Tracker (Google Apps Script)**。',
          calloutBox:
            '往下找表里名为 **Internal Lead & EP Tracker (Google Apps Script)** 的 Deliverable，Rows 12–15 就是你的 4 项任务。',
          actionLinks: [
            { label: '📊 打开 Google Sheet (切到 FLAIM 页)', url: SHEET_URL },
          ],
          nextButtonText: '下一步：你需要填什么 →',
        },
        {
          stepNumber: 2,
          totalSteps: 2,
          title: '你需要填什么',
          summary:
            '在 **Columns E & F** 用 `DD/MM/YYYY` 格式（例如 `30/12/2026`）补上 Start Date 和 End Date。',
          calloutBox: '**⚠️ 请马上补齐** Columns E & F。',
          actionLinks: [{ label: '📄 查看 Project Overview', url: OVERVIEW_URL }],
          nextButtonText: '',
        },
      ],
      followUpQuestions: ['Tracker 必做哪几个模块？', '什么时候锁表截止？'],
    };
  }

  if (/Sylvain|Financial Risk/i.test(query)) {
    return {
      badge: 'Sylvain & Linda 专属 · Financial Risk Report',
      steps: [
        {
          stepNumber: 1,
          totalSteps: 1,
          title: 'Rows 20–27 与三大报告板块',
          summary:
            '报告包含 **P&L + SOFP**、**Revenue Maximization（SAF）** 与 **Scenario Risk Analysis**。',
          calloutBox: 'Rows 20–27 目前完全是空的，请尽快补齐。',
          actionLinks: [
            { label: '📈 FLAIM P&L & SOFP Template', url: OVERVIEW_URL },
          ],
          nextButtonText: '',
        },
      ],
      followUpQuestions: ['Scenario Risk Analysis 怎么写？'],
    };
  }

  return {
    badge: '交稿与死线 · Proposal Submission',
    steps: [
      {
        stepNumber: 1,
        totalSteps: 2,
        title: '30 Dec 2026 23:59 前要交两件事',
        summary:
          '**截止时间：** `2026年12月30日 23:59`。填好 FLAIM 分页并撰写 Proposal Word Document。',
        calloutBox: '逾期 Google Sheet 会被锁定。',
        actionLinks: [{ label: '📊 打开 Google Sheet (切到 FLAIM 页)', url: SHEET_URL }],
        nextButtonText: '下一步：怎么交、交给谁？ →',
      },
      {
        stepNumber: 2,
        totalSteps: 2,
        title: '通过 WhatsApp 发给 Janko',
        summary: '把 Proposal Word Document 经 **WhatsApp 发给 Project Leader (Janko)**。',
        calloutBox: '截止后 Google Sheet 会被锁定。',
        actionLinks: [{ label: '📄 查看 Project Overview', url: OVERVIEW_URL }],
        nextButtonText: '',
      },
    ],
    followUpQuestions: ['整个 Project Horizon 的时间线是怎样的？'],
  };
};

function installFetchMock() {
  const fetchMock = vi.fn(async (url, options = {}) => {
    if (url === '/api/health') {
      return jsonResponse({
        status: 'ok',
        indexed: true,
        chunk_count: 11,
        llm_provider: 'huggingface',
        llm_model: 'Qwen/Qwen2.5-72B-Instruct',
      });
    }
    if (url === '/api/starters') {
      return jsonResponse(STARTERS_PAYLOAD);
    }
    if (url === '/api/chat') {
      const body = JSON.parse(options.body || '{}');
      return jsonResponse(makeChatAnswer(body.query));
    }
    return jsonResponse({ detail: 'not found' }, { ok: false, status: 404 });
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('Project Horizon tab', () => {
  test('shows deadline banner, quick-access links and default workflow overview', () => {
    renderHorizon();

    expect(screen.getByText(/PROPOSAL SUBMISSION DEADLINE: 30 Dec 2026, 23:59 \(HKT\)/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Google Sheet will be locked after 30 Dec 2026/i).length).toBeGreaterThan(0);

    const overviewLinks = screen.getAllByRole('link', { name: /Project Overview Doc/i });
    const overviewLink = overviewLinks[0];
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
      name: /Modify\s*Stories & Blog\s*section/i,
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

  test('opens RAG assistant, fetches /api/health and /api/starters, and shows ChromaDB status', async () => {
    const user = userEvent.setup();
    const fetchMock = installFetchMock();
    renderHorizon();

    await user.click(screen.getByRole('button', { name: /打开 Project Horizon 小助手/i }));
    const dialog = screen.getByRole('dialog', { name: /Project Horizon 小助手/i });

    expect(within(dialog).getByText(/ChromaDB 向量检索 · RAG 智能问答/i)).toBeInTheDocument();
    expect(
      within(dialog).getByText(/ChromaDB 向量知识库 · RAG 智能驱动/i),
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith('/api/health');
      expect(fetchMock).toHaveBeenCalledWith('/api/starters');
    });

    const categories = within(dialog).getAllByRole('tab');
    expect(categories.map((tab) => tab.textContent)).toEqual([
      '全部问题',
      '交稿与死线',
      'Henry 专属',
      'Sylvain & Linda 专属',
      'Janko 专属',
    ]);

    await waitFor(() => {
      expect(dialog.querySelector('.ph-chat-footer-dot')).toHaveClass('online');
      expect(
        within(dialog).getByText(/Hugging Face · Qwen2\.5-72B-Instruct/i),
      ).toBeInTheDocument();
    });
  });

  test('pinned banner and quick questions call /api/chat and step through RAG cards', async () => {
    const user = userEvent.setup();
    const fetchMock = installFetchMock();
    renderHorizon();
    await user.click(screen.getByRole('button', { name: /打开 Project Horizon 小助手/i }));
    const dialog = screen.getByRole('dialog', { name: /Project Horizon 小助手/i });

    const guideBanner = within(dialog).getByRole('button', {
      name: /必看：这个 Google 表格是什么？你是谁、该填哪一行？点我手把手教你！/i,
    });
    await user.click(guideBanner);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/chat',
        expect.objectContaining({ method: 'POST' }),
      );
    });
    const chatCall = fetchMock.mock.calls.find(([url]) => url === '/api/chat');
    const sentBody = JSON.parse(chatCall[1].body);
    expect(sentBody.query).toMatch(/必看：这个 Google 表格是什么/);
    expect(sentBody.category).toBeNull();
    expect(Array.isArray(sentBody.history)).toBe(true);

    await waitFor(() => {
      expect(
        within(dialog).getByText('填表指南 · Google Sheet 怎么填'),
      ).toBeInTheDocument();
    });
    expect(within(dialog).getByText('Step 1 / 2')).toBeInTheDocument();
    expect(within(dialog).getByText('这个 Google Sheet 是什么？')).toBeInTheDocument();
    expect(within(dialog).getByText('截止后 Google Sheet 会被锁定。')).toBeInTheDocument();

    const sheetLink = within(dialog).getByRole('link', {
      name: /打开 Google Sheet \(切到 FLAIM 页\)/i,
    });
    expect(sheetLink).toHaveAttribute('href', SHEET_URL);
    expect(sheetLink).toHaveAttribute('target', '_blank');

    await user.click(
      within(dialog).getByRole('button', { name: /下一步：你是谁、该填哪一行/i }),
    );
    expect(within(dialog).getByText('Step 2 / 2')).toBeInTheDocument();
    expect(within(dialog).getAllByText(/Rows 12–15/).length).toBeGreaterThan(0);

    // Follow-up chips appear after the final step and trigger another RAG request.
    const followUp = within(dialog).getByRole('button', {
      name: /Henry 的 Rows 12–15 要填什么？/i,
    });
    await user.click(followUp);
    await waitFor(() => {
      expect(
        within(dialog).getByText('Henry 专属 · Internal Lead & EP Tracker'),
      ).toBeInTheDocument();
    });
    const chatCalls = fetchMock.mock.calls.filter(([url]) => url === '/api/chat');
    expect(chatCalls.length).toBe(2);
    expect(JSON.parse(chatCalls[1][1].body).query).toMatch(/Rows 12–15/);
  });

  test('category pill and free-text input send RAG queries and support multi-step cards', async () => {
    const user = userEvent.setup();
    const fetchMock = installFetchMock();
    renderHorizon();
    await user.click(screen.getByRole('button', { name: /打开 Project Horizon 小助手/i }));
    const dialog = screen.getByRole('dialog', { name: /Project Horizon 小助手/i });

    await user.click(within(dialog).getByRole('tab', { name: 'Henry 专属' }));

    await waitFor(() => {
      const chatCall = fetchMock.mock.calls.find(([url]) => url === '/api/chat');
      expect(chatCall).toBeTruthy();
      expect(JSON.parse(chatCall[1].body).category).toBe('Henry 专属');
    });

    await waitFor(() => {
      expect(
        within(dialog).getByText('Henry 专属 · Internal Lead & EP Tracker'),
      ).toBeInTheDocument();
    });
    expect(within(dialog).getByText('Step 1 / 2')).toBeInTheDocument();
    expect(within(dialog).getAllByText(/Rows 12–15/).length).toBeGreaterThan(0);
    expect(dialog.querySelector('.ph-rag-card').textContent).toMatch(
      /往下找表里名为 Internal Lead & EP Tracker/,
    );

    await user.click(
      within(dialog).getByRole('button', { name: /下一步：你需要填什么/i }),
    );
    expect(within(dialog).getByText('Step 2 / 2')).toBeInTheDocument();
    expect(within(dialog).getByText(/DD\/MM\/YYYY/)).toBeInTheDocument();

    const input = within(dialog).getByRole('textbox', {
      name: /输入你的 Project Horizon 问题/i,
    });
    await user.type(input, 'Henry 的 Rows 12–15 要填什么？');
    await user.click(within(dialog).getByRole('button', { name: '发送' }));

    await waitFor(() => {
      const chatCalls = fetchMock.mock.calls.filter(([url]) => url === '/api/chat');
      expect(chatCalls.length).toBe(2);
      const body = JSON.parse(chatCalls[1][1].body);
      expect(body.query).toBe('Henry 的 Rows 12–15 要填什么？');
      expect(body.category).toBe('Henry 专属');
      expect(body.history.length).toBeGreaterThan(0);
    });

    expect(
      within(dialog).getByText('Henry 的 Rows 12–15 要填什么？'),
    ).toBeInTheDocument();
  });

  test('shows loading shimmer while generating and offline indicator when /api/health fails', async () => {
    const user = userEvent.setup();
    let resolveChat;
    const chatPromise = new Promise((resolve) => {
      resolveChat = resolve;
    });

    vi.stubGlobal(
      'fetch',
      vi.fn((url, options = {}) => {
        if (url === '/api/health') {
          return Promise.resolve(jsonResponse({ status: 'ok', indexed: true }));
        }
        if (url === '/api/starters') {
          return Promise.resolve(jsonResponse(STARTERS_PAYLOAD));
        }
        if (url === '/api/chat') {
          return chatPromise.then(() =>
            jsonResponse(makeChatAnswer(JSON.parse(options.body || '{}').query)),
          );
        }
        return Promise.resolve(jsonResponse({}, { ok: false, status: 404 }));
      }),
    );

    renderHorizon();
    await user.click(screen.getByRole('button', { name: /打开 Project Horizon 小助手/i }));
    const dialog = screen.getByRole('dialog', { name: /Project Horizon 小助手/i });

    await user.click(
      within(dialog).getByRole('button', { name: /12月30日之前我到底要交什么/i }),
    );
    expect(
      within(dialog).getByLabelText(/正在检索 ChromaDB 知识库/i),
    ).toBeInTheDocument();

    resolveChat();
    await waitFor(() => {
      expect(
        within(dialog).getByText('交稿与死线 · Proposal Submission'),
      ).toBeInTheDocument();
    });
    expect(within(dialog).getByText('Step 1 / 2')).toBeInTheDocument();

    // Simulate backend going offline on next open/fetch.
    vi.unstubAllGlobals();
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('offline'))));
    await user.click(within(dialog).getByRole('button', { name: '清空' }));
    await user.click(screen.getByRole('button', { name: '关闭小助手' }));
    await user.click(screen.getByRole('button', { name: /打开 Project Horizon 小助手/i }));

    const reopened = await screen.findByRole('dialog', {
      name: /Project Horizon 小助手/i,
    });
    await waitFor(() => {
      expect(within(reopened).getByText(/后端离线/)).toBeInTheDocument();
    });
    expect(reopened.querySelector('.ph-chat-footer-dot')).toHaveClass('offline');

    await user.click(
      within(reopened).getByRole('button', { name: /12月30日之前我到底要交什么/i }),
    );
    await waitFor(() => {
      expect(
        within(reopened).getByText(/RAG 服务暂时不可用/i),
      ).toBeInTheDocument();
    });
  });
});
