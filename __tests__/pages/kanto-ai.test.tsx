import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import KantoAiStudioPage from '@/app/kanto-ai/page';
import {
  kantoAiService,
  type AiConversationDetail,
  type AiConversationSummary,
  type AiUsageSummary,
} from '@/services/kanto-ai.service';
import { renderWithProviders } from '../utils/test-utils';

vi.mock('@/components/layout/AdminShell', () => ({
  AdminShell: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="mock-admin-shell">{children}</div>
  ),
}));

vi.mock('@/services/kanto-ai.service', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/kanto-ai.service')>();
  return {
    ...actual,
    kantoAiService: {
      listConversations: vi.fn(),
      createConversation: vi.fn(),
      getConversation: vi.fn(),
      updateConversation: vi.fn(),
      deleteConversation: vi.fn(),
      streamMessage: vi.fn(),
      regenerateReply: vi.fn(),
      listKnowledge: vi.fn(),
      createKnowledge: vi.fn(),
      updateKnowledge: vi.fn(),
      reindexKnowledge: vi.fn(),
      deleteKnowledge: vi.fn(),
      listFeatures: vi.fn(),
      updateFeature: vi.fn(),
      listDrafts: vi.fn(),
      saveDraft: vi.fn(),
      updateDraft: vi.fn(),
      deleteDraft: vi.fn(),
      getUsageSummary: vi.fn(),
    },
  };
});

const MOCK_CONVERSATIONS: AiConversationSummary[] = [
  {
    id: 'conv-1',
    title: 'Campagne Ohabolana',
    defaultPlatform: 'FACEBOOK',
    defaultLanguage: 'BILINGUAL',
    defaultTone: 'Éditorial Kanto MG',
    campaignId: null,
    lastMessageAt: '2026-12-10T10:00:00.000Z',
    createdAt: '2026-12-10T09:00:00.000Z',
    _count: { messages: 2, drafts: 1 },
  },
];

const MOCK_CONV_DETAIL: AiConversationDetail = {
  ...MOCK_CONVERSATIONS[0],
  messages: [
    {
      id: 'msg-1',
      conversationId: 'conv-1',
      role: 'USER',
      content: 'Prépare un post sur les proverbes malgaches.',
      inputTokens: 0,
      outputTokens: 0,
      estimatedCostUsd: 0,
      latencyMs: 0,
      createdAt: '2026-12-10T09:01:00.000Z',
    },
    {
      id: 'msg-2',
      conversationId: 'conv-1',
      role: 'ASSISTANT',
      content: 'Voici une proposition fidèle à la ligne éditoriale Kanto MG.',
      inputTokens: 120,
      outputTokens: 210,
      estimatedCostUsd: 0.001,
      latencyMs: 850,
      createdAt: '2026-12-10T09:02:00.000Z',
    },
  ],
};

const MOCK_USAGE: AiUsageSummary = {
  periodDays: 30,
  provider: 'Gemini',
  defaultModel: 'gemini-2.5-flash',
  isConfigured: true,
  supportedModels: ['gemini-2.5-flash', 'gemini-2.5-pro'],
  quota: { dailyUsed: 4, dailyLimit: 100, monthlyBudgetUsd: 20 },
  totals: { requests: 12, inputTokens: 1000, outputTokens: 2000, estimatedCostUsd: 0.02 },
  byModel: [],
  recentLogs: [],
};

describe('KantoAiStudioPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Element.prototype.scrollIntoView = vi.fn();

    vi.mocked(kantoAiService.listConversations).mockResolvedValue(MOCK_CONVERSATIONS);
    vi.mocked(kantoAiService.getConversation).mockResolvedValue(MOCK_CONV_DETAIL);
    vi.mocked(kantoAiService.listKnowledge).mockResolvedValue([]);
    vi.mocked(kantoAiService.listFeatures).mockResolvedValue([]);
    vi.mocked(kantoAiService.listDrafts).mockResolvedValue([]);
    vi.mocked(kantoAiService.getUsageSummary).mockResolvedValue(MOCK_USAGE);
    vi.mocked(kantoAiService.deleteConversation).mockResolvedValue();
    vi.mocked(kantoAiService.saveDraft).mockResolvedValue({
      id: 'draft-1',
      title: 'Nouveau post',
      platform: 'FACEBOOK',
      language: 'BILINGUAL',
      body: 'Texte validé pour Facebook',
      hashtags: [],
      status: 'APPROVED',
      updatedAt: '2026-12-10T10:00:00.000Z',
    });
  });

  it('charge la session initiale sans appel redondant et affiche les messages', async () => {
    renderWithProviders(<KantoAiStudioPage />);

    await waitFor(() => {
      expect(
        screen.getByText(/Voici une proposition fidèle à la ligne éditoriale Kanto MG/i),
      ).toBeInTheDocument();
    });

    expect(screen.getByText(/Gemini · prêt/i)).toBeInTheDocument();
    expect(kantoAiService.listConversations).toHaveBeenCalledTimes(1);
    expect(kantoAiService.getConversation).toHaveBeenCalledWith('conv-1');
  });

  it('bascule entre les onglets de gouvernance', async () => {
    const user = userEvent.setup();
    renderWithProviders(<KantoAiStudioPage />);

    await waitFor(() => {
      expect(screen.getByRole('tab', { name: /Base documentaire/i })).toBeInTheDocument();
    });

    await user.click(screen.getByRole('tab', { name: /Base documentaire/i }));
    expect(screen.getByRole('tab', { name: /Base documentaire/i })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  it('supprime une session via ConfirmModal sans utiliser window.confirm', async () => {
    const confirmSpy = vi.spyOn(window, 'confirm');
    const user = userEvent.setup();
    renderWithProviders(<KantoAiStudioPage />);

    await waitFor(() => {
      expect(
        screen.getAllByRole('button', { name: /Supprimer la session Campagne Ohabolana/i })
          .length,
      ).toBeGreaterThan(0);
    });

    const delButtons = screen.getAllByRole('button', {
      name: /Supprimer la session Campagne Ohabolana/i,
    });
    await user.click(delButtons[0]);

    expect(
      screen.getByText(/Supprimer cette session éditoriale \?/i),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Supprimer la session$/i }));

    await waitFor(() => {
      expect(kantoAiService.deleteConversation).toHaveBeenCalledWith('conv-1');
    });
    expect(confirmSpy).not.toHaveBeenCalled();
    confirmSpy.mockRestore();
  });

  it('permet de rédiger et valider un livrable manuel dans l’Atelier', async () => {
    const user = userEvent.setup();
    renderWithProviders(<KantoAiStudioPage />);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Saisie manuelle/i })).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /Saisie manuelle/i }));
    await user.type(screen.getByLabelText(/Titre du livrable/i), 'Nouveau post');
    await user.type(
      screen.getByLabelText(/Texte éditorial/i),
      'Texte validé pour Facebook',
    );
    await user.click(screen.getByRole('button', { name: /^Valider$/i }));

    await waitFor(() => {
      expect(kantoAiService.saveDraft).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Nouveau post',
          body: 'Texte validé pour Facebook',
          status: 'APPROVED',
        }),
      );
    });
  });
});
