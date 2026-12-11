'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Plus,
  Search,
  Send,
  Square,
  Copy,
  Download,
  Save,
  RefreshCw,
  Trash2,
  Pencil,
  Check,
  X,
  FileText,
  BookOpen,
  Layers,
  BarChart3,
  MessageSquare,
  PenTool,
  Wrench,
  AlertTriangle,
  History,
} from 'lucide-react';
import {
  kantoAiService,
  AI_PLATFORMS,
  AI_LANGUAGES,
  AiConversationSummary,
  AiConversationDetail,
  AiDeliverable,
  AiKnowledgeDocument,
  AiFeatureItem,
  AiMarketingDraft,
  AiUsageSummary,
  AiSourceTrace,
  AiToolTrace,
} from '@/services/kanto-ai.service';
import { PageHeader } from '@/components/layout/PageHeader';
import { AdminShell } from '@/components/layout/AdminShell';
import { Button, ConfirmModal } from '@/components/ui';
import { useToast } from '@/lib/hooks/useToast';
import { KnowledgePanel } from './components/KnowledgePanel';
import { FeatureRegistryPanel } from './components/FeatureRegistryPanel';
import { DraftsAndUsagePanel } from './components/DraftsAndUsagePanel';

type WorkspaceTab = 'studio' | 'knowledge' | 'features' | 'drafts';
type StudioPane = 'sessions' | 'chat' | 'atelier';

const TONE_OPTIONS = [
  'Éditorial Kanto MG',
  'Chaleureux & Culturel',
  'Pédagogique',
  'Institutionnel',
  'Sobre & Direct',
];

const STARTER_PROMPTS = [
  {
    label: 'Post Facebook bilingue',
    text: 'Rédige un post Facebook bilingue (FR / MG) présentant la richesse des Ohabolana et des Angano dans Kanto MG, avec un ton authentique et un appel à l’action sobre.',
  },
  {
    label: 'Script vidéo courte',
    text: 'Propose un script de vidéo courte (Reels / TikTok, 45 secondes) expliquant un proverbe malgache connu avec sa signification culturelle et une mise en scène réaliste.',
  },
  {
    label: 'Note d’annonce bêta',
    text: 'Prépare une annonce concise invitant la communauté à tester les nouveautés de Kanto MG, sans surenchère marketing et en restant fidèle aux fonctionnalités disponibles.',
  },
];

function createEmptyDeliverable(): AiDeliverable {
  return {
    title: '',
    platform: 'FACEBOOK',
    language: 'BILINGUAL',
    tone: 'Éditorial Kanto MG',
    body: '',
    hashtags: [],
    cta: '',
    visualConcept: '',
    visualAspectRatio: '4:5',
    imagePrompt: '',
  };
}

function countWords(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).length;
}

export default function KantoAiStudioPage() {
  const { toast } = useToast();
  const toastRef = useRef(toast);
  useEffect(() => {
    toastRef.current = toast;
  }, [toast]);

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('studio');
  const [studioPane, setStudioPane] = useState<StudioPane>('chat');
  const [showTabletSessions, setShowTabletSessions] = useState(false);

  const [conversations, setConversations] = useState<AiConversationSummary[]>([]);
  const [selectedConvId, setSelectedConvId] = useState<string | null>(null);
  const [conversationDetail, setConversationDetail] = useState<AiConversationDetail | null>(
    null,
  );
  const [searchConv, setSearchConv] = useState('');
  const [debouncedSearchConv, setDebouncedSearchConv] = useState('');

  const [knowledgeDocs, setKnowledgeDocs] = useState<AiKnowledgeDocument[]>([]);
  const [features, setFeatures] = useState<AiFeatureItem[]>([]);
  const [drafts, setDrafts] = useState<AiMarketingDraft[]>([]);
  const [usage, setUsage] = useState<AiUsageSummary | null>(null);

  const [isLoadingInitial, setIsLoadingInitial] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isLoadingConv, setIsLoadingConv] = useState(false);

  // Contrôles du compositeur
  const [promptInput, setPromptInput] = useState('');
  const [selectedPlatform, setSelectedPlatform] = useState('FACEBOOK');
  const [selectedLanguage, setSelectedLanguage] = useState('BILINGUAL');
  const [selectedTone, setSelectedTone] = useState('Éditorial Kanto MG');
  const [selectedObjective, setSelectedObjective] = useState('');
  const [selectedModel, setSelectedModel] = useState('');

  // État du flux SSE
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const [streamSources, setStreamSources] = useState<AiSourceTrace[]>([]);
  const [streamTools, setStreamTools] = useState<AiToolTrace[]>([]);
  const abortControllerRef = useRef<AbortController | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  // Éditeur de livrable (Atelier)
  const [editorDeliverable, setEditorDeliverable] = useState<AiDeliverable | null>(null);
  const [editingDraftId, setEditingDraftId] = useState<string | null>(null);
  const [sourceMessageId, setSourceMessageId] = useState<string | null>(null);
  const [isSavingDraft, setIsSavingDraft] = useState(false);

  // Renommage et suppression de session
  const [editingTitleId, setEditingTitleId] = useState<string | null>(null);
  const [editingTitleValue, setEditingTitleValue] = useState('');
  const [sessionToDelete, setSessionToDelete] = useState<AiConversationSummary | null>(null);
  const [isDeletingSession, setIsDeletingSession] = useState(false);

  useEffect(() => {
    if (searchConv === debouncedSearchConv) return;
    const timer = setTimeout(() => {
      setDebouncedSearchConv(searchConv);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchConv, debouncedSearchConv]);

  const loadConversations = useCallback(async (searchQuery?: string) => {
    try {
      const list = await kantoAiService.listConversations(searchQuery);
      setConversations(list);
      return list;
    } catch (error) {
      toastRef.current.error(
        error instanceof Error ? error.message : 'Erreur de chargement des sessions.',
      );
      return [];
    }
  }, []);

  const loadGovernanceData = useCallback(async () => {
    const [docs, feats, drfs, usg] = await Promise.all([
      kantoAiService.listKnowledge(),
      kantoAiService.listFeatures(),
      kantoAiService.listDrafts(),
      kantoAiService.getUsageSummary(30),
    ]);
    setKnowledgeDocs(docs);
    setFeatures(feats);
    setDrafts(drfs);
    setUsage(usg);
    setSelectedModel((prev) => prev || usg?.defaultModel || '');
  }, []);

  const loadAll = useCallback(async () => {
    setIsLoadingInitial(true);
    setLoadError(null);
    try {
      const [list] = await Promise.all([
        kantoAiService.listConversations(),
        loadGovernanceData(),
      ]);
      setConversations(list);
      if (list.length > 0) {
        setSelectedConvId((prev) => prev || list[0].id);
      }
    } catch (error) {
      const msg =
        error instanceof Error
          ? error.message
          : 'Impossible d’initialiser Kanto AI Studio.';
      setLoadError(msg);
      toastRef.current.error(msg);
    } finally {
      setIsLoadingInitial(false);
    }
  }, [loadGovernanceData]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const isFirstSearchRun = useRef(true);
  useEffect(() => {
    if (isFirstSearchRun.current) {
      isFirstSearchRun.current = false;
      return;
    }
    loadConversations(debouncedSearchConv);
  }, [debouncedSearchConv, loadConversations]);

  const openConversation = useCallback(async (convId: string) => {
    setIsLoadingConv(true);
    try {
      const detail = await kantoAiService.getConversation(convId);
      setConversationDetail(detail);
      if (detail.defaultPlatform) setSelectedPlatform(detail.defaultPlatform);
      if (detail.defaultLanguage) setSelectedLanguage(detail.defaultLanguage);
      if (detail.defaultTone) setSelectedTone(detail.defaultTone);

      const latestWithDeliverable = [...detail.messages]
        .reverse()
        .find((m) => Boolean(m.deliverableJson));
      if (latestWithDeliverable?.deliverableJson) {
        setEditorDeliverable(latestWithDeliverable.deliverableJson);
        setSourceMessageId(latestWithDeliverable.id);
        setEditingDraftId(null);
      }
    } catch (error) {
      toastRef.current.error(
        error instanceof Error ? error.message : 'Erreur de chargement de la session.',
      );
    } finally {
      setIsLoadingConv(false);
    }
  }, []);

  useEffect(() => {
    if (selectedConvId) {
      openConversation(selectedConvId);
    } else {
      setConversationDetail(null);
    }
  }, [selectedConvId, openConversation]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [conversationDetail?.messages.length, streamingText]);

  const handleNewConversation = async () => {
    try {
      const created = await kantoAiService.createConversation({
        title: 'Nouvelle session éditoriale',
        defaultPlatform: selectedPlatform,
        defaultLanguage: selectedLanguage,
        defaultTone: selectedTone,
      });
      await loadConversations(debouncedSearchConv);
      setSelectedConvId(created.id);
      setEditorDeliverable(null);
      setEditingDraftId(null);
      setSourceMessageId(null);
      setActiveTab('studio');
      setStudioPane('chat');
      toastRef.current.success('Nouvelle session créée.');
    } catch (error) {
      toastRef.current.error(
        error instanceof Error ? error.message : 'Impossible de créer une session.',
      );
    }
  };

  const handleConfirmDeleteConversation = async () => {
    if (!sessionToDelete) return;
    setIsDeletingSession(true);
    try {
      await kantoAiService.deleteConversation(sessionToDelete.id);
      const updated = await loadConversations(debouncedSearchConv);
      if (selectedConvId === sessionToDelete.id) {
        setSelectedConvId(updated[0]?.id || null);
        setConversationDetail(null);
      }
      setSessionToDelete(null);
      toastRef.current.success('Session supprimée.');
    } catch (error) {
      toastRef.current.error(
        error instanceof Error ? error.message : 'Suppression impossible.',
      );
    } finally {
      setIsDeletingSession(false);
    }
  };

  const handleRenameSubmit = async (id: string) => {
    if (!editingTitleValue.trim()) {
      setEditingTitleId(null);
      return;
    }
    try {
      await kantoAiService.updateConversation(id, {
        title: editingTitleValue.trim(),
      });
      setEditingTitleId(null);
      await loadConversations(debouncedSearchConv);
      if (selectedConvId === id) {
        await openConversation(id);
      }
    } catch (error) {
      toastRef.current.error(
        error instanceof Error ? error.message : 'Renommage impossible.',
      );
    }
  };

  const runStreamCallbacks = (convId: string) => ({
    onChunk: (delta: string) => {
      setStreamingText((prev) => prev + delta);
    },
    onSources: (sources: AiSourceTrace[]) => {
      setStreamSources(sources);
    },
    onToolResult: (trace: AiToolTrace) => {
      setStreamTools((prev) => [...prev, trace]);
    },
    onDeliverable: ({
      messageId,
      deliverable,
    }: {
      messageId: string;
      deliverable: AiDeliverable;
    }) => {
      setEditorDeliverable(deliverable);
      setSourceMessageId(messageId);
      setEditingDraftId(null);
    },
    onDone: async () => {
      setIsStreaming(false);
      setStreamingText('');
      setStreamSources([]);
      setStreamTools([]);
      await Promise.all([
        openConversation(convId),
        loadConversations(debouncedSearchConv),
        loadGovernanceData(),
      ]);
    },
    onError: (msg: string) => {
      toastRef.current.error(msg);
      setIsStreaming(false);
    },
  });

  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const content = promptInput.trim();
    if (!content || isStreaming) return;

    let convId = selectedConvId;
    if (!convId) {
      try {
        const created = await kantoAiService.createConversation({
          title: content.slice(0, 56),
          defaultPlatform: selectedPlatform,
          defaultLanguage: selectedLanguage,
          defaultTone: selectedTone,
        });
        convId = created.id;
        setSelectedConvId(convId);
        await loadConversations(debouncedSearchConv);
      } catch (error) {
        toastRef.current.error(
          error instanceof Error ? error.message : 'Création de session échouée.',
        );
        return;
      }
    }

    setPromptInput('');
    setIsStreaming(true);
    setStreamingText('');
    setStreamSources([]);
    setStreamTools([]);
    setStudioPane('chat');

    setConversationDetail((prev) =>
      prev
        ? {
            ...prev,
            messages: [
              ...prev.messages,
              {
                id: `temp-${Date.now()}`,
                conversationId: convId!,
                role: 'USER',
                content,
                inputTokens: 0,
                outputTokens: 0,
                estimatedCostUsd: 0,
                latencyMs: 0,
                createdAt: new Date().toISOString(),
              },
            ],
          }
        : null,
    );

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      await kantoAiService.streamMessage(
        convId,
        {
          content,
          platform: selectedPlatform,
          language: selectedLanguage,
          tone: selectedTone,
          objective: selectedObjective.trim() || undefined,
          model: selectedModel || undefined,
        },
        runStreamCallbacks(convId),
        controller.signal,
      );
    } catch (error) {
      if ((error as Error).name !== 'AbortError') {
        toastRef.current.error(
          error instanceof Error ? error.message : 'Erreur lors de la génération.',
        );
      }
      setIsStreaming(false);
    } finally {
      abortControllerRef.current = null;
    }
  };

  const handleStopStream = () => {
    abortControllerRef.current?.abort();
    setIsStreaming(false);
  };

  const handleRegenerate = async () => {
    if (!selectedConvId || isStreaming) return;
    setIsStreaming(true);
    setStreamingText('');
    setStreamSources([]);
    setStreamTools([]);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      await kantoAiService.regenerateReply(
        selectedConvId,
        runStreamCallbacks(selectedConvId),
        controller.signal,
        selectedModel || undefined,
      );
    } catch (error) {
      if ((error as Error).name !== 'AbortError') {
        toastRef.current.error(
          error instanceof Error ? error.message : 'Régénération impossible.',
        );
      }
      setIsStreaming(false);
    } finally {
      abortControllerRef.current = null;
    }
  };

  const handleCopyText = async (text: string, label = 'Contenu') => {
    try {
      await navigator.clipboard.writeText(text);
      toastRef.current.success(`${label} copié dans le presse-papiers.`);
    } catch {
      toastRef.current.error('Copie impossible dans ce navigateur.');
    }
  };

  const handleCopyFullDeliverable = async () => {
    if (!editorDeliverable) return;
    const parts = [
      editorDeliverable.body,
      editorDeliverable.cta ? `\n${editorDeliverable.cta}` : '',
      editorDeliverable.hashtags.length > 0
        ? `\n${editorDeliverable.hashtags.map((h) => (h.startsWith('#') ? h : `#${h}`)).join(' ')}`
        : '',
    ]
      .filter(Boolean)
      .join('\n');
    await handleCopyText(parts, 'Livrable complet');
  };

  const handleExportMarkdown = () => {
    if (!editorDeliverable) return;
    const md = [
      `# ${editorDeliverable.title || 'Livrable Kanto MG'}`,
      `- Plateforme : ${editorDeliverable.platform}`,
      `- Langue : ${editorDeliverable.language}`,
      editorDeliverable.tone ? `- Ton : ${editorDeliverable.tone}` : '',
      '',
      '## Contenu',
      editorDeliverable.body,
      '',
      editorDeliverable.cta ? `## Appel à l’action\n${editorDeliverable.cta}\n` : '',
      editorDeliverable.hashtags.length > 0
        ? `## Hashtags\n${editorDeliverable.hashtags.join(' ')}\n`
        : '',
      editorDeliverable.visualConcept
        ? `## Direction visuelle (${editorDeliverable.visualAspectRatio || 'libre'})\n${editorDeliverable.visualConcept}\n`
        : '',
      editorDeliverable.imagePrompt
        ? `## Prompt visuel\n${editorDeliverable.imagePrompt}\n`
        : '',
    ]
      .filter((line) => line !== '')
      .join('\n');

    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(editorDeliverable.title || 'livrable-kanto')
      .toLowerCase()
      .replace(/[^a-z0-9]+/gi, '-')}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSaveDraft = async (status: 'DRAFT' | 'READY' | 'APPROVED') => {
    if (!editorDeliverable || !editorDeliverable.body.trim()) {
      toastRef.current.error('Le corps du livrable ne peut pas être vide.');
      return;
    }

    setIsSavingDraft(true);
    try {
      if (editingDraftId) {
        await kantoAiService.updateDraft(editingDraftId, {
          title: editorDeliverable.title || 'Sans titre',
          platform: editorDeliverable.platform,
          language: editorDeliverable.language,
          tone: editorDeliverable.tone,
          body: editorDeliverable.body,
          hashtags: editorDeliverable.hashtags,
          cta: editorDeliverable.cta,
          visualConcept: editorDeliverable.visualConcept,
          visualAspectRatio: editorDeliverable.visualAspectRatio,
          imagePrompt: editorDeliverable.imagePrompt,
          status,
        });
        toastRef.current.success('Brouillon mis à jour.');
      } else {
        const created = await kantoAiService.saveDraft({
          title: editorDeliverable.title || 'Livrable Kanto MG',
          platform: editorDeliverable.platform,
          language: editorDeliverable.language,
          tone: editorDeliverable.tone,
          body: editorDeliverable.body,
          hashtags: editorDeliverable.hashtags,
          cta: editorDeliverable.cta,
          visualConcept: editorDeliverable.visualConcept,
          visualAspectRatio: editorDeliverable.visualAspectRatio,
          imagePrompt: editorDeliverable.imagePrompt,
          status,
          conversationId: selectedConvId || undefined,
          sourceMessageId: sourceMessageId || undefined,
        });
        setEditingDraftId(created.id);
        toastRef.current.success(
          status === 'APPROVED' ? 'Contenu validé et enregistré.' : 'Brouillon sauvegardé.',
        );
      }
      await loadGovernanceData();
    } catch (error) {
      toastRef.current.error(
        error instanceof Error ? error.message : 'Sauvegarde impossible.',
      );
    } finally {
      setIsSavingDraft(false);
    }
  };

  const tabs: {
    id: WorkspaceTab;
    label: string;
    count?: number;
    icon: React.ReactNode;
  }[] = [
    { id: 'studio', label: 'Studio éditorial', icon: <MessageSquare size={14} /> },
    {
      id: 'knowledge',
      label: 'Base documentaire',
      count: knowledgeDocs.length,
      icon: <BookOpen size={14} />,
    },
    {
      id: 'features',
      label: 'Registre produit',
      count: features.length,
      icon: <Layers size={14} />,
    },
    {
      id: 'drafts',
      label: 'Brouillons & Usage',
      count: drafts.length,
      icon: <BarChart3 size={14} />,
    },
  ];

  const renderSessionsColumn = (closeOnSelect = false) => (
    <div
      className="rounded-xl border flex flex-col overflow-hidden h-[68vh] xl:h-full"
      style={{ background: 'var(--card)', borderColor: 'var(--card-border)' }}
    >
      <div
        className="p-3 border-b space-y-2.5 shrink-0"
        style={{ borderColor: 'var(--card-border)' }}
      >
        <div className="flex items-center justify-between">
          <span
            className="text-xs font-semibold uppercase tracking-wider"
            style={{ color: 'var(--text-subtle)' }}
          >
            Sessions ({conversations.length})
          </span>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleNewConversation}
            leftIcon={<Plus size={13} />}
          >
            Nouvelle
          </Button>
        </div>

        <div className="relative">
          <Search
            size={14}
            className="absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
            style={{ color: 'var(--text-subtle)' }}
          />
          <input
            type="text"
            value={searchConv}
            onChange={(e) => setSearchConv(e.target.value)}
            placeholder="Filtrer les sessions..."
            aria-label="Filtrer les sessions"
            className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border outline-none focus:border-[var(--accent)]"
            style={{
              background: 'var(--input-bg)',
              borderColor: 'var(--input-border)',
              color: 'var(--foreground)',
            }}
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {conversations.length === 0 ? (
          <div className="py-10 px-4 text-center space-y-2">
            <p className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
              Aucune session trouvée
            </p>
            <Button variant="outline" size="sm" onClick={handleNewConversation}>
              Démarrer une session
            </Button>
          </div>
        ) : (
          conversations.map((conv) => {
            const isSelected = conv.id === selectedConvId;
            return (
              <div
                key={conv.id}
                className="group rounded-lg px-2.5 py-2 transition-colors border"
                style={{
                  background: isSelected ? 'var(--accent-light)' : 'transparent',
                  borderColor: isSelected ? 'var(--accent)' : 'transparent',
                }}
              >
                {editingTitleId === conv.id ? (
                  <div className="flex items-center gap-1">
                    <input
                      type="text"
                      value={editingTitleValue}
                      onChange={(e) => setEditingTitleValue(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleRenameSubmit(conv.id);
                        if (e.key === 'Escape') setEditingTitleId(null);
                      }}
                      aria-label="Nouveau titre de la session"
                      className="flex-1 px-2 py-1 text-xs rounded border outline-none focus:border-[var(--accent)]"
                      style={{
                        background: 'var(--input-bg)',
                        borderColor: 'var(--input-border)',
                        color: 'var(--foreground)',
                      }}
                      autoFocus
                    />
                    <button
                      type="button"
                      onClick={() => handleRenameSubmit(conv.id)}
                      aria-label="Valider le titre"
                      className="p-1 rounded hover:bg-[var(--card-hover)] text-emerald-600"
                    >
                      <Check size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingTitleId(null)}
                      aria-label="Annuler le renommage"
                      className="p-1 rounded hover:bg-[var(--card-hover)]"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      <X size={13} />
                    </button>
                  </div>
                ) : (
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedConvId(conv.id);
                        if (closeOnSelect) {
                          setShowTabletSessions(false);
                          setStudioPane('chat');
                        }
                      }}
                      className="flex-1 text-left min-w-0"
                    >
                      <p
                        className="text-xs font-medium truncate"
                        style={{
                          color: isSelected ? 'var(--accent-text)' : 'var(--foreground)',
                        }}
                      >
                        {conv.title}
                      </p>
                      <div
                        className="flex items-center gap-2 mt-0.5 text-[11px]"
                        style={{ color: 'var(--text-subtle)' }}
                      >
                        <span>{conv.defaultPlatform || 'Général'}</span>
                        <span>·</span>
                        <span className="tabular-nums">
                          {conv._count?.messages ?? 0} msg
                        </span>
                      </div>
                    </button>

                    <div className="flex items-center gap-0.5 opacity-80 xl:opacity-0 xl:group-hover:opacity-100 transition-opacity shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingTitleId(conv.id);
                          setEditingTitleValue(conv.title);
                        }}
                        aria-label={`Renommer la session ${conv.title}`}
                        title="Renommer"
                        className="p-1 rounded hover:bg-[var(--card-hover)]"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        <Pencil size={12} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setSessionToDelete(conv)}
                        aria-label={`Supprimer la session ${conv.title}`}
                        title="Supprimer"
                        className="p-1 rounded hover:bg-red-500/10 text-red-600 dark:text-red-400"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );

  const renderChatColumn = () => (
    <div
      className="rounded-xl border flex flex-col overflow-hidden h-[72vh] xl:h-full"
      style={{ background: 'var(--card)', borderColor: 'var(--card-border)' }}
    >
      {/* En-tête de la discussion + paramètres rapides */}
      <div
        className="px-4 py-2.5 border-b flex flex-wrap items-center justify-between gap-2 shrink-0"
        style={{ borderColor: 'var(--card-border)', background: 'var(--input-bg)' }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setShowTabletSessions((v) => !v)}
            className="hidden lg:inline-flex xl:hidden items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-medium transition-colors hover:bg-[var(--card-hover)]"
            style={{
              background: showTabletSessions ? 'var(--accent-light)' : 'var(--card)',
              borderColor: showTabletSessions ? 'var(--accent)' : 'var(--card-border)',
              color: showTabletSessions ? 'var(--accent-text)' : 'var(--foreground)',
            }}
          >
            <History size={13} />
            Sessions ({conversations.length})
          </button>
          <span
            className="text-xs font-semibold truncate"
            style={{ color: 'var(--foreground)' }}
          >
            {conversationDetail?.title || 'Nouvel espace de rédaction'}
          </span>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {usage?.supportedModels && usage.supportedModels.length > 0 && (
            <select
              value={selectedModel}
              onChange={(e) => setSelectedModel(e.target.value)}
              aria-label="Modèle IA"
              className="px-2 py-1 text-xs rounded-lg border outline-none focus:border-[var(--accent)]"
              style={{
                background: 'var(--card)',
                borderColor: 'var(--card-border)',
                color: 'var(--foreground)',
              }}
            >
              {usage.supportedModels.map((model) => (
                <option key={model} value={model}>
                  {model}
                </option>
              ))}
            </select>
          )}
          {conversationDetail && conversationDetail.messages.length > 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleRegenerate}
              disabled={isStreaming}
              leftIcon={<RefreshCw size={12} />}
            >
              Régénérer
            </Button>
          )}
        </div>
      </div>

      {/* Historique des messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {isLoadingConv ? (
          <div className="py-12 text-center space-y-2">
            <RefreshCw
              size={20}
              className="mx-auto animate-spin"
              style={{ color: 'var(--accent)' }}
            />
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Chargement de l’échange...
            </p>
          </div>
        ) : !conversationDetail || conversationDetail.messages.length === 0 ? (
          <div className="py-6 space-y-5 max-w-lg mx-auto">
            <div className="text-center space-y-1.5">
              <p className="text-sm font-semibold" style={{ color: 'var(--foreground)' }}>
                Rédiger un contenu ancré sur Kanto MG
              </p>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                L’assistant s’appuie uniquement sur la base documentaire validée et le
                registre produit afin d’éviter toute promesse inexacte.
              </p>
            </div>

            <div className="space-y-2">
              <p
                className="text-[11px] font-semibold uppercase tracking-wider"
                style={{ color: 'var(--text-subtle)' }}
              >
                Points de départ rapides
              </p>
              <div className="grid grid-cols-1 gap-2">
                {STARTER_PROMPTS.map((starter) => (
                  <button
                    key={starter.label}
                    type="button"
                    onClick={() => setPromptInput(starter.text)}
                    className="p-3 rounded-xl border text-left transition-colors hover:bg-[var(--card-hover)]"
                    style={{
                      background: 'var(--input-bg)',
                      borderColor: 'var(--card-border)',
                    }}
                  >
                    <p
                      className="text-xs font-semibold"
                      style={{ color: 'var(--foreground)' }}
                    >
                      {starter.label}
                    </p>
                    <p
                      className="text-xs mt-0.5 line-clamp-2"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      {starter.text}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          conversationDetail.messages.map((msg) => {
            const isUser = msg.role === 'USER';
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
              >
                <div
                  className="max-w-[92%] rounded-xl px-3.5 py-2.5 border text-sm leading-relaxed"
                  style={{
                    background: isUser ? 'var(--accent-light)' : 'var(--input-bg)',
                    borderColor: isUser ? 'var(--accent)' : 'var(--card-border)',
                    color: 'var(--foreground)',
                  }}
                >
                  <div className="flex items-center justify-between gap-4 mb-1">
                    <span
                      className="text-[11px] font-semibold"
                      style={{
                        color: isUser ? 'var(--accent-text)' : 'var(--text-subtle)',
                      }}
                    >
                      {isUser ? 'Équipe Kanto MG' : 'Assistant Kanto AI'}
                    </span>
                    {!isUser && (
                      <button
                        type="button"
                        onClick={() => handleCopyText(msg.content, 'Réponse')}
                        aria-label="Copier cette réponse"
                        title="Copier"
                        className="p-1 rounded hover:bg-[var(--card-hover)]"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        <Copy size={12} />
                      </button>
                    )}
                  </div>

                  <p className="whitespace-pre-wrap text-xs sm:text-[13px]">{msg.content}</p>

                  {msg.sourcesJson && msg.sourcesJson.length > 0 && (
                    <div
                      className="mt-2.5 pt-2 border-t flex flex-wrap gap-1.5"
                      style={{ borderColor: 'var(--card-border)' }}
                    >
                      {msg.sourcesJson.map((src, idx) => (
                        <span
                          key={`${src.documentId}-${idx}`}
                          className="px-2 py-0.5 rounded-md border text-[11px]"
                          style={{
                            background: 'var(--card)',
                            borderColor: 'var(--card-border)',
                            color: 'var(--text-muted)',
                          }}
                        >
                          {src.title} (v{src.version})
                        </span>
                      ))}
                    </div>
                  )}

                  {msg.toolCallsJson && msg.toolCallsJson.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {msg.toolCallsJson.map((t, idx) => (
                        <span
                          key={`${t.toolName}-${idx}`}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono"
                          style={{
                            background: 'var(--card)',
                            color: 'var(--text-subtle)',
                          }}
                        >
                          <Wrench size={10} />
                          {t.toolName} ({t.durationMs} ms)
                        </span>
                      ))}
                    </div>
                  )}

                  {msg.deliverableJson && (
                    <div
                      className="mt-2.5 pt-2 border-t flex items-center justify-between gap-2"
                      style={{ borderColor: 'var(--card-border)' }}
                    >
                      <span
                        className="text-[11px] font-medium truncate"
                        style={{ color: 'var(--accent-text)' }}
                      >
                        Livrable structuré : {msg.deliverableJson.title || 'Sans titre'}
                      </span>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setEditorDeliverable(msg.deliverableJson!);
                          setSourceMessageId(msg.id);
                          setEditingDraftId(null);
                          setStudioPane('atelier');
                        }}
                      >
                        Ouvrir dans l’Atelier
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}

        {isStreaming && (
          <div className="flex flex-col items-start">
            <div
              className="max-w-[92%] rounded-xl px-3.5 py-2.5 border text-sm space-y-2"
              style={{
                background: 'var(--input-bg)',
                borderColor: 'var(--accent)',
                color: 'var(--foreground)',
              }}
            >
              <div className="flex items-center gap-2 text-[11px] font-semibold" style={{ color: 'var(--accent-text)' }}>
                <RefreshCw size={12} className="animate-spin" />
                <span>Rédaction en cours...</span>
              </div>
              {streamTools.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {streamTools.map((t, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono"
                      style={{ background: 'var(--card)', color: 'var(--text-subtle)' }}
                    >
                      <Wrench size={10} />
                      {t.toolName}
                    </span>
                  ))}
                </div>
              )}
              {streamingText ? (
                <p className="whitespace-pre-wrap text-xs sm:text-[13px]">
                  {streamingText}
                </p>
              ) : null}
              {streamSources.length > 0 && (
                <div className="flex flex-wrap gap-1 pt-1">
                  {streamSources.map((s, idx) => (
                    <span
                      key={idx}
                      className="px-2 py-0.5 rounded border text-[10px]"
                      style={{
                        background: 'var(--card)',
                        borderColor: 'var(--card-border)',
                        color: 'var(--text-muted)',
                      }}
                    >
                      {s.title}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
        <div ref={chatEndRef} />
      </div>

      {/* Compositeur */}
      <form
        onSubmit={handleSendMessage}
        className="p-3 border-t space-y-2.5 shrink-0"
        style={{ borderColor: 'var(--card-border)', background: 'var(--card)' }}
      >
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <select
            value={selectedPlatform}
            onChange={(e) => setSelectedPlatform(e.target.value)}
            aria-label="Plateforme cible"
            className="px-2.5 py-1.5 text-xs rounded-lg border outline-none focus:border-[var(--accent)]"
            style={{
              background: 'var(--input-bg)',
              borderColor: 'var(--input-border)',
              color: 'var(--foreground)',
            }}
          >
            {AI_PLATFORMS.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </select>

          <select
            value={selectedLanguage}
            onChange={(e) => setSelectedLanguage(e.target.value)}
            aria-label="Langue du contenu"
            className="px-2.5 py-1.5 text-xs rounded-lg border outline-none focus:border-[var(--accent)]"
            style={{
              background: 'var(--input-bg)',
              borderColor: 'var(--input-border)',
              color: 'var(--foreground)',
            }}
          >
            {AI_LANGUAGES.map((l) => (
              <option key={l.value} value={l.value}>
                {l.label}
              </option>
            ))}
          </select>

          <select
            value={selectedTone}
            onChange={(e) => setSelectedTone(e.target.value)}
            aria-label="Ton éditorial"
            className="px-2.5 py-1.5 text-xs rounded-lg border outline-none focus:border-[var(--accent)]"
            style={{
              background: 'var(--input-bg)',
              borderColor: 'var(--input-border)',
              color: 'var(--foreground)',
            }}
          >
            {TONE_OPTIONS.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>

        <input
          type="text"
          value={selectedObjective}
          onChange={(e) => setSelectedObjective(e.target.value)}
          placeholder="Objectif éditorial optionnel (ex. mise en avant d’un conte, recrutement bêta...)"
          aria-label="Objectif éditorial optionnel"
          className="w-full px-3 py-1.5 text-xs rounded-lg border outline-none focus:border-[var(--accent)]"
          style={{
            background: 'var(--input-bg)',
            borderColor: 'var(--input-border)',
            color: 'var(--foreground)',
          }}
        />

        <div className="flex items-end gap-2">
          <textarea
            rows={2}
            value={promptInput}
            onChange={(e) => setPromptInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSendMessage();
              }
            }}
            placeholder="Décrivez le contenu ou le message à rédiger..."
            aria-label="Prompt éditorial"
            className="flex-1 px-3 py-2 text-xs sm:text-sm rounded-lg border outline-none focus:border-[var(--accent)] resize-none"
            style={{
              background: 'var(--input-bg)',
              borderColor: 'var(--input-border)',
              color: 'var(--foreground)',
            }}
          />

          {isStreaming ? (
            <Button
              type="button"
              variant="danger"
              size="md"
              onClick={handleStopStream}
              leftIcon={<Square size={14} />}
            >
              Arrêter
            </Button>
          ) : (
            <Button
              type="submit"
              variant="primary"
              size="md"
              disabled={!promptInput.trim()}
              leftIcon={<Send size={14} />}
            >
              Générer
            </Button>
          )}
        </div>
      </form>
    </div>
  );

  const renderAtelierColumn = () => (
    <div
      className="rounded-xl border flex flex-col overflow-hidden h-[72vh] xl:h-full"
      style={{ background: 'var(--card)', borderColor: 'var(--card-border)' }}
    >
      <div
        className="px-4 py-2.5 border-b flex items-center justify-between gap-2 shrink-0"
        style={{ borderColor: 'var(--card-border)', background: 'var(--input-bg)' }}
      >
        <div className="flex items-center gap-2">
          <PenTool size={14} style={{ color: 'var(--accent)' }} />
          <span className="text-xs font-semibold" style={{ color: 'var(--foreground)' }}>
            Atelier de révision
          </span>
          {editingDraftId && (
            <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-[var(--accent-light)] text-[var(--accent-text)]">
              Brouillon lié
            </span>
          )}
        </div>

        <div className="flex items-center gap-1">
          {editorDeliverable ? (
            <>
              <button
                type="button"
                onClick={handleCopyFullDeliverable}
                aria-label="Copier le livrable complet"
                title="Copier le livrable"
                className="p-1.5 rounded-lg hover:bg-[var(--card-hover)]"
                style={{ color: 'var(--text-muted)' }}
              >
                <Copy size={14} />
              </button>
              <button
                type="button"
                onClick={handleExportMarkdown}
                aria-label="Exporter en Markdown"
                title="Exporter .md"
                className="p-1.5 rounded-lg hover:bg-[var(--card-hover)]"
                style={{ color: 'var(--text-muted)' }}
              >
                <Download size={14} />
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditorDeliverable(null);
                  setEditingDraftId(null);
                  setSourceMessageId(null);
                }}
                aria-label="Fermer le livrable actif"
                title="Fermer"
                className="p-1.5 rounded-lg hover:bg-[var(--card-hover)]"
                style={{ color: 'var(--text-muted)' }}
              >
                <X size={14} />
              </button>
            </>
          ) : (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setEditorDeliverable(createEmptyDeliverable());
                setEditingDraftId(null);
                setSourceMessageId(null);
              }}
              leftIcon={<Plus size={13} />}
            >
              Saisie manuelle
            </Button>
          )}
        </div>
      </div>

      {!editorDeliverable ? (
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-3">
          <FileText size={26} style={{ color: 'var(--text-subtle)' }} />
          <div className="space-y-1 max-w-xs">
            <p className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>
              Aucun livrable sélectionné
            </p>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Générez un contenu dans la discussion ou créez un livrable vierge pour le
              relire, l’ajuster et l’enregistrer dans les brouillons.
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setEditorDeliverable(createEmptyDeliverable())}
            leftIcon={<Plus size={13} />}
          >
            Créer un livrable vierge
          </Button>
        </div>
      ) : (
        <>
          <div className="flex-1 overflow-y-auto p-4 space-y-3.5">
            <div>
              <label
                htmlFor="atelier-title"
                className="block text-[11px] font-medium mb-1"
                style={{ color: 'var(--text-subtle)' }}
              >
                Titre du livrable
              </label>
              <input
                id="atelier-title"
                type="text"
                value={editorDeliverable.title}
                onChange={(e) =>
                  setEditorDeliverable({ ...editorDeliverable, title: e.target.value })
                }
                placeholder="Ex. Campagne Ohabolana — Facebook"
                className="w-full px-3 py-1.5 text-sm font-medium rounded-lg border outline-none focus:border-[var(--accent)]"
                style={{
                  background: 'var(--input-bg)',
                  borderColor: 'var(--input-border)',
                  color: 'var(--foreground)',
                }}
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label
                  htmlFor="atelier-platform"
                  className="block text-[11px] font-medium mb-1"
                  style={{ color: 'var(--text-subtle)' }}
                >
                  Plateforme
                </label>
                <select
                  id="atelier-platform"
                  value={editorDeliverable.platform}
                  onChange={(e) =>
                    setEditorDeliverable({
                      ...editorDeliverable,
                      platform: e.target.value,
                    })
                  }
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg border outline-none focus:border-[var(--accent)]"
                  style={{
                    background: 'var(--input-bg)',
                    borderColor: 'var(--input-border)',
                    color: 'var(--foreground)',
                  }}
                >
                  {AI_PLATFORMS.map((p) => (
                    <option key={p.value} value={p.value}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="atelier-language"
                  className="block text-[11px] font-medium mb-1"
                  style={{ color: 'var(--text-subtle)' }}
                >
                  Langue
                </label>
                <select
                  id="atelier-language"
                  value={editorDeliverable.language}
                  onChange={(e) =>
                    setEditorDeliverable({
                      ...editorDeliverable,
                      language: e.target.value,
                    })
                  }
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg border outline-none focus:border-[var(--accent)]"
                  style={{
                    background: 'var(--input-bg)',
                    borderColor: 'var(--input-border)',
                    color: 'var(--foreground)',
                  }}
                >
                  {AI_LANGUAGES.map((l) => (
                    <option key={l.value} value={l.value}>
                      {l.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label
                  htmlFor="atelier-body"
                  className="text-[11px] font-medium"
                  style={{ color: 'var(--text-subtle)' }}
                >
                  Texte éditorial
                </label>
                <span className="text-[11px] tabular-nums" style={{ color: 'var(--text-subtle)' }}>
                  {countWords(editorDeliverable.body)} mots · {editorDeliverable.body.length}{' '}
                  car.
                </span>
              </div>
              <textarea
                id="atelier-body"
                rows={8}
                value={editorDeliverable.body}
                onChange={(e) =>
                  setEditorDeliverable({ ...editorDeliverable, body: e.target.value })
                }
                className="w-full px-3 py-2 text-xs sm:text-[13px] leading-relaxed rounded-lg border outline-none focus:border-[var(--accent)]"
                style={{
                  background: 'var(--input-bg)',
                  borderColor: 'var(--input-border)',
                  color: 'var(--foreground)',
                }}
              />
            </div>

            <div>
              <label
                htmlFor="atelier-cta"
                className="block text-[11px] font-medium mb-1"
                style={{ color: 'var(--text-subtle)' }}
              >
                Appel à l’action (CTA)
              </label>
              <input
                id="atelier-cta"
                type="text"
                value={editorDeliverable.cta || ''}
                onChange={(e) =>
                  setEditorDeliverable({ ...editorDeliverable, cta: e.target.value })
                }
                placeholder="Ex. Découvrez l’application Kanto MG..."
                className="w-full px-3 py-1.5 text-xs rounded-lg border outline-none focus:border-[var(--accent)]"
                style={{
                  background: 'var(--input-bg)',
                  borderColor: 'var(--input-border)',
                  color: 'var(--foreground)',
                }}
              />
            </div>

            <div>
              <label
                htmlFor="atelier-hashtags"
                className="block text-[11px] font-medium mb-1"
                style={{ color: 'var(--text-subtle)' }}
              >
                Hashtags (séparés par des espaces)
              </label>
              <input
                id="atelier-hashtags"
                type="text"
                value={editorDeliverable.hashtags.join(' ')}
                onChange={(e) =>
                  setEditorDeliverable({
                    ...editorDeliverable,
                    hashtags: e.target.value
                      .split(/[\s,]+/)
                      .map((h) => h.trim())
                      .filter(Boolean),
                  })
                }
                className="w-full px-3 py-1.5 text-xs rounded-lg border outline-none focus:border-[var(--accent)]"
                style={{
                  background: 'var(--input-bg)',
                  borderColor: 'var(--input-border)',
                  color: 'var(--foreground)',
                }}
              />
            </div>

            <div>
              <label
                htmlFor="atelier-visual"
                className="block text-[11px] font-medium mb-1"
                style={{ color: 'var(--text-subtle)' }}
              >
                Note visuelle / Concept créatif
              </label>
              <textarea
                id="atelier-visual"
                rows={2}
                value={editorDeliverable.visualConcept || ''}
                onChange={(e) =>
                  setEditorDeliverable({
                    ...editorDeliverable,
                    visualConcept: e.target.value,
                  })
                }
                className="w-full px-3 py-1.5 text-xs rounded-lg border outline-none focus:border-[var(--accent)]"
                style={{
                  background: 'var(--input-bg)',
                  borderColor: 'var(--input-border)',
                  color: 'var(--foreground)',
                }}
              />
            </div>
          </div>

          <div
            className="p-3 border-t flex items-center justify-between gap-2 shrink-0"
            style={{ borderColor: 'var(--card-border)', background: 'var(--input-bg)' }}
          >
            <Button
              variant="outline"
              size="sm"
              isLoading={isSavingDraft}
              onClick={() => handleSaveDraft('DRAFT')}
              leftIcon={<Save size={13} />}
            >
              Brouillon
            </Button>
            <Button
              variant="primary"
              size="sm"
              isLoading={isSavingDraft}
              onClick={() => handleSaveDraft('APPROVED')}
              leftIcon={<Check size={13} />}
            >
              Valider
            </Button>
          </div>
        </>
      )}
    </div>
  );

  return (
    <AdminShell>
    <div className="space-y-5 pb-6">
      <PageHeader
        title="Kanto AI Studio"
        description="Rédaction bilingue FR/MG ancrée dans la documentation Kanto MG, suivi des livrables et registre produit."
        badge={
          usage ? (
            <span
              className={`px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                usage.isConfigured
                  ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20'
                  : 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20'
              }`}
            >
              {usage.isConfigured ? `${usage.provider} · prêt` : 'Clé IA non configurée'}
            </span>
          ) : undefined
        }
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={loadAll}
              disabled={isLoadingInitial}
              leftIcon={
                <RefreshCw size={14} className={isLoadingInitial ? 'animate-spin' : ''} />
              }
            >
              Actualiser
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={handleNewConversation}
              leftIcon={<Plus size={14} />}
            >
              Nouvelle session
            </Button>
          </div>
        }
      />

      {/* Onglets principaux */}
      <div
        role="tablist"
        aria-label="Sections de Kanto AI Studio"
        className="flex items-center gap-1.5 overflow-x-auto pb-1"
      >
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-semibold whitespace-nowrap transition-colors"
              style={{
                background: active ? 'var(--accent-light)' : 'var(--card)',
                borderColor: active ? 'var(--accent)' : 'var(--card-border)',
                color: active ? 'var(--accent-text)' : 'var(--text-muted)',
              }}
            >
              {tab.icon}
              <span>{tab.label}</span>
              {typeof tab.count === 'number' && (
                <span
                  className="px-1.5 py-0.5 rounded-full text-[10px] tabular-nums"
                  style={{
                    background: active ? 'var(--card)' : 'var(--input-bg)',
                    color: active ? 'var(--accent-text)' : 'var(--text-subtle)',
                  }}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {isLoadingInitial ? (
        <div
          className="p-10 rounded-xl border text-center space-y-2"
          style={{ background: 'var(--card)', borderColor: 'var(--card-border)' }}
        >
          <RefreshCw
            size={22}
            className="mx-auto animate-spin"
            style={{ color: 'var(--accent)' }}
          />
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Initialisation de Kanto AI Studio...
          </p>
        </div>
      ) : loadError ? (
        <div
          className="p-8 rounded-xl border text-center space-y-3"
          style={{ background: 'var(--card)', borderColor: 'var(--card-border)' }}
        >
          <AlertTriangle size={28} className="mx-auto text-red-500" />
          <div>
            <p className="text-sm font-semibold" style={{ color: 'var(--foreground)' }}>
              Impossible de charger Kanto AI Studio
            </p>
            <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
              {loadError}
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={loadAll}>
            Réessayer
          </Button>
        </div>
      ) : (
        <>
          {activeTab === 'studio' && (
            <div className="space-y-3">
              {/* Sélecteur de volet sur mobile & tablette portrait (< lg) */}
              <div
                className="grid grid-cols-3 gap-1.5 p-1 rounded-xl border lg:hidden"
                style={{
                  background: 'var(--card)',
                  borderColor: 'var(--card-border)',
                }}
              >
                <button
                  type="button"
                  onClick={() => setStudioPane('sessions')}
                  aria-pressed={studioPane === 'sessions'}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors"
                  style={{
                    background:
                      studioPane === 'sessions' ? 'var(--accent-light)' : 'transparent',
                    color:
                      studioPane === 'sessions'
                        ? 'var(--accent-text)'
                        : 'var(--text-muted)',
                  }}
                >
                  Sessions ({conversations.length})
                </button>
                <button
                  type="button"
                  onClick={() => setStudioPane('chat')}
                  aria-pressed={studioPane === 'chat'}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors"
                  style={{
                    background:
                      studioPane === 'chat' ? 'var(--accent-light)' : 'transparent',
                    color:
                      studioPane === 'chat' ? 'var(--accent-text)' : 'var(--text-muted)',
                  }}
                >
                  Discussion
                </button>
                <button
                  type="button"
                  onClick={() => setStudioPane('atelier')}
                  aria-pressed={studioPane === 'atelier'}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors"
                  style={{
                    background:
                      studioPane === 'atelier' ? 'var(--accent-light)' : 'transparent',
                    color:
                      studioPane === 'atelier'
                        ? 'var(--accent-text)'
                        : 'var(--text-muted)',
                  }}
                >
                  Atelier{editorDeliverable ? ' •' : ''}
                </button>
              </div>

              {/* Panneau Sessions repliable en mode tablette paysage (lg uniquement) */}
              {showTabletSessions && (
                <div className="hidden lg:block xl:hidden">
                  {renderSessionsColumn(true)}
                </div>
              )}

              {/* Grille principale : 1 col (< lg), 2 cols (lg), 3 cols (xl) */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 xl:h-[calc(100vh-250px)] xl:min-h-[580px]">
                <div
                  className={`${
                    studioPane === 'sessions' ? 'block' : 'hidden'
                  } xl:block lg:col-span-12 xl:col-span-3 xl:h-full`}
                >
                  {renderSessionsColumn()}
                </div>

                <div
                  className={`${
                    studioPane === 'chat' ? 'block' : 'hidden'
                  } lg:block lg:col-span-7 xl:col-span-5 xl:h-full`}
                >
                  {renderChatColumn()}
                </div>

                <div
                  className={`${
                    studioPane === 'atelier' ? 'block' : 'hidden'
                  } lg:block lg:col-span-5 xl:col-span-4 xl:h-full`}
                >
                  {renderAtelierColumn()}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'knowledge' && (
            <KnowledgePanel documents={knowledgeDocs} onRefresh={loadGovernanceData} />
          )}

          {activeTab === 'features' && (
            <FeatureRegistryPanel features={features} onRefresh={loadGovernanceData} />
          )}

          {activeTab === 'drafts' && (
            <DraftsAndUsagePanel
              drafts={drafts}
              usage={usage}
              onRefresh={loadGovernanceData}
              onOpenInEditor={(deliverable, draftId) => {
                setEditorDeliverable(deliverable);
                setEditingDraftId(draftId);
                setSourceMessageId(null);
                setActiveTab('studio');
                setStudioPane('atelier');
              }}
            />
          )}
        </>
      )}

      <ConfirmModal
        isOpen={Boolean(sessionToDelete)}
        onClose={() => setSessionToDelete(null)}
        onConfirm={handleConfirmDeleteConversation}
        title="Supprimer cette session éditoriale ?"
        description={
          sessionToDelete
            ? `La conversation « ${sessionToDelete.title} » et ses messages associés seront supprimés.`
            : ''
        }
        confirmText="Supprimer la session"
        variant="danger"
        isLoading={isDeletingSession}
      />
    </div>
    </AdminShell>
  );
}
