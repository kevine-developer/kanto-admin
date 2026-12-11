'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { AdminShell } from '@/components/layout/AdminShell';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/lib/hooks/useToast';
import {
  betaTestersService,
  BetaTester,
  BetaGroup,
  BetaVersion,
  BetaFeedback,
  BetaEmailTemplate,
  BetaAutomationConfig,
  BetaTesterStats,
  TesterStatus,
} from '@/services/beta-testers.service';
import type { BetaActiveTab } from '@/components/beta-testers/BetaTestersConstants';
import { BetaParticipantsTab } from '@/components/beta-testers/BetaParticipantsTab';
import { BetaGroupsTab } from '@/components/beta-testers/BetaGroupsTab';
import { BetaVersionsTab } from '@/components/beta-testers/BetaVersionsTab';
import { BetaFeedbacksTab } from '@/components/beta-testers/BetaFeedbacksTab';
import { BetaEmailTemplatesTab } from '@/components/beta-testers/BetaEmailTemplatesTab';
import { BetaAutomationsTab } from '@/components/beta-testers/BetaAutomationsTab';

export default function BetaTestersPage() {
  const { toast } = useToast();
  const toastRef = useRef(toast);
  useEffect(() => {
    toastRef.current = toast;
  }, [toast]);

  const [activeTab, setActiveTab] = useState<BetaActiveTab>('participants');
  const [isLoading, setIsLoading] = useState(true);

  // Participants
  const [testers, setTesters] = useState<BetaTester[]>([]);
  const [totalTestersCount, setTotalTestersCount] = useState(0);
  const [stats, setStats] = useState<BetaTesterStats>({
    total: 0,
    androidCount: 0,
    iosCount: 0,
    bothPlatformsCount: 0,
    pendingCount: 0,
    invitedCount: 0,
    activeCount: 0,
    unsubscribedCount: 0,
    feedbacksCount: 0,
  });
  const [search, setSearch] = useState('');
  const [searchDebounced, setSearchDebounced] = useState('');
  const [selectedPlatform, setSelectedPlatform] = useState<'ALL' | 'ANDROID' | 'IOS'>('ALL');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [selectedConfirmationStatus, setSelectedConfirmationStatus] = useState<string>('ALL');
  const [selectedGroupId, setSelectedGroupId] = useState<string>('ALL');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [selectedTesterIds, setSelectedTesterIds] = useState<string[]>([]);
  const [revealedEmails, setRevealedEmails] = useState<Record<string, string>>({});
  const [isRevealingEmail, setIsRevealingEmail] = useState<Record<string, boolean>>({});

  // Cohortes, Versions, Retours, Modèles, Automatisations
  const [groups, setGroups] = useState<BetaGroup[]>([]);
  const [versions, setVersions] = useState<BetaVersion[]>([]);

  const [feedbacks, setFeedbacks] = useState<BetaFeedback[]>([]);
  const [feedbackCategoryFilter, setFeedbackCategoryFilter] = useState('ALL');
  const [feedbackStatusFilter, setFeedbackStatusFilter] = useState('ALL');
  const [feedbackPriorityFilter, setFeedbackPriorityFilter] = useState('ALL');
  const [feedbackPlatformFilter, setFeedbackPlatformFilter] = useState('ALL');
  const [feedbackPage, setFeedbackPage] = useState(1);
  const [feedbackTotal, setFeedbackTotal] = useState(0);
  const [feedbackTotalPages, setFeedbackTotalPages] = useState(1);

  const [templates, setTemplates] = useState<BetaEmailTemplate[]>([]);
  const [selectedTemplateCode, setSelectedTemplateCode] = useState<string>('CONFIRMATION');
  const selectedTemplateCodeRef = useRef(selectedTemplateCode);
  useEffect(() => {
    selectedTemplateCodeRef.current = selectedTemplateCode;
  }, [selectedTemplateCode]);
  const [templateFormSubject, setTemplateFormSubject] = useState('');
  const [templateFormTitle, setTemplateFormTitle] = useState('');
  const [templateFormContentHtml, setTemplateFormContentHtml] = useState('');
  const [templateFormButtonText, setTemplateFormButtonText] = useState('');
  const [templateFormButtonUrl, setTemplateFormButtonUrl] = useState('');
  const [templateFormSecondaryButtonText, setTemplateFormSecondaryButtonText] = useState('');
  const [templateFormSecondaryButtonUrl, setTemplateFormSecondaryButtonUrl] = useState('');
  const [templateTestEmail, setTemplateTestEmail] = useState('');
  const [isSendingTestEmail, setIsSendingTestEmail] = useState(false);

  const [automationConfig, setAutomationConfig] = useState<BetaAutomationConfig | null>(null);
  const [isAutomationLoading, setIsAutomationLoading] = useState(false);

  // Exports RGPD journalisés
  const [isConfirmExportOpen, setIsConfirmExportOpen] = useState(false);
  const [exportType, setExportType] = useState<'CSV' | 'EMAILS' | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [exportedEmailsText, setExportedEmailsText] = useState('');

  // Debounce recherche participants
  useEffect(() => {
    if (search === searchDebounced) return;
    const timer = setTimeout(() => {
      setSearchDebounced(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search, searchDebounced]);

  const applyTemplateToForm = useCallback((tpl: BetaEmailTemplate) => {
    setSelectedTemplateCode(tpl.code);
    setTemplateFormSubject(tpl.subject);
    setTemplateFormTitle(tpl.title);
    setTemplateFormContentHtml(tpl.contentHtml);
    setTemplateFormButtonText(tpl.buttonText || '');
    setTemplateFormButtonUrl(tpl.buttonUrl || '');
    setTemplateFormSecondaryButtonText(tpl.secondaryButtonText || '');
    setTemplateFormSecondaryButtonUrl(tpl.secondaryButtonUrl || '');
  }, []);

  const loadTesters = useCallback(async () => {
    try {
      setIsLoading(true);
      const res = await betaTestersService.getTesters({
        platform: selectedPlatform,
        status: selectedStatus,
        confirmationStatus:
          selectedConfirmationStatus !== 'ALL' ? selectedConfirmationStatus : undefined,
        groupId: selectedGroupId,
        search: searchDebounced.trim() || undefined,
        page,
        limit: 20,
      });

      setTesters(res.data || []);
      setTotalTestersCount(res.total ?? res.data?.length ?? 0);
      setTotalPages(res.totalPages || 1);
      if (res.stats) setStats(res.stats);
    } catch (err: unknown) {
      toastRef.current.error(
        err instanceof Error ? err.message : 'Erreur lors du chargement des participants.',
      );
    } finally {
      setIsLoading(false);
    }
  }, [
    selectedPlatform,
    selectedStatus,
    selectedConfirmationStatus,
    selectedGroupId,
    searchDebounced,
    page,
  ]);

  const loadGroups = useCallback(async () => {
    try {
      const data = await betaTestersService.getGroups();
      setGroups(Array.isArray(data) ? data : []);
    } catch (err: unknown) {
      toastRef.current.error(
        err instanceof Error ? err.message : 'Erreur lors du chargement des cohortes.',
      );
    }
  }, []);

  const loadVersions = useCallback(async () => {
    try {
      const data = await betaTestersService.getVersions();
      setVersions(Array.isArray(data) ? data : []);
    } catch (err: unknown) {
      toastRef.current.error(
        err instanceof Error ? err.message : 'Erreur lors du chargement des versions.',
      );
    }
  }, []);

  const loadFeedbacks = useCallback(async () => {
    try {
      const res = await betaTestersService.getFeedbacks({
        category: feedbackCategoryFilter,
        status: feedbackStatusFilter,
        priority: feedbackPriorityFilter,
        platform: feedbackPlatformFilter,
        page: feedbackPage,
        limit: 20,
      });
      setFeedbacks(res.data || []);
      setFeedbackTotal(res.total ?? res.data?.length ?? 0);
      setFeedbackTotalPages(res.totalPages || 1);
    } catch (err: unknown) {
      toastRef.current.error(
        err instanceof Error ? err.message : 'Erreur lors du chargement des retours.',
      );
    }
  }, [
    feedbackCategoryFilter,
    feedbackStatusFilter,
    feedbackPriorityFilter,
    feedbackPlatformFilter,
    feedbackPage,
  ]);

  const loadTemplates = useCallback(async () => {
    try {
      const list = await betaTestersService.getTemplates();
      setTemplates(Array.isArray(list) ? list : []);
      if (list.length > 0) {
        const found = list.find((t) => t.code === selectedTemplateCodeRef.current) || list[0];
        applyTemplateToForm(found);
      }
    } catch (err: unknown) {
      toastRef.current.error(
        err instanceof Error ? err.message : 'Erreur lors du chargement des modèles.',
      );
    }
  }, [applyTemplateToForm]);

  const loadAutomationConfig = useCallback(async () => {
    try {
      setIsAutomationLoading(true);
      const config = await betaTestersService.getAutomationConfig();
      setAutomationConfig(config);
    } catch (err: unknown) {
      toastRef.current.error(
        err instanceof Error ? err.message : 'Erreur lors du chargement des automatisations.',
      );
    } finally {
      setIsAutomationLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === 'participants') {
      loadTesters();
      loadGroups();
    } else if (activeTab === 'groups') {
      loadGroups();
    } else if (activeTab === 'versions') {
      loadVersions();
    } else if (activeTab === 'feedbacks') {
      loadFeedbacks();
    } else if (activeTab === 'templates') {
      loadTemplates();
    } else if (activeTab === 'automations') {
      loadAutomationConfig();
    }
  }, [
    activeTab,
    loadTesters,
    loadGroups,
    loadVersions,
    loadFeedbacks,
    loadTemplates,
    loadAutomationConfig,
  ]);

  // Actions participants
  const handleToggleRevealEmail = async (testerId: string) => {
    if (revealedEmails[testerId]) {
      setRevealedEmails((prev) => {
        const next = { ...prev };
        delete next[testerId];
        return next;
      });
      return;
    }

    try {
      setIsRevealingEmail((prev) => ({ ...prev, [testerId]: true }));
      const res = await betaTestersService.revealEmail(testerId);
      setRevealedEmails((prev) => ({ ...prev, [testerId]: res.email }));
      toast.success('Adresse révélée (consultation tracée dans le journal d’audit).');
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Erreur lors du démasquage.');
    } finally {
      setIsRevealingEmail((prev) => ({ ...prev, [testerId]: false }));
    }
  };

  const handleBulkAction = async (
    action:
      | 'INVITE_ANDROID'
      | 'INVITE_IOS'
      | 'INVITE_BOTH'
      | 'ASSIGN_GROUP'
      | 'CHANGE_STATUS'
      | 'DELETE',
    targetGroupId?: string,
    targetStatus?: string,
  ) => {
    if (selectedTesterIds.length === 0) return;
    try {
      const res = await betaTestersService.bulkAction({
        testerIds: selectedTesterIds,
        action,
        targetGroupId,
        targetStatus,
      });
      toast.success(res.message);
      setSelectedTesterIds([]);
      await loadTesters();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Erreur lors de l’action groupée.');
    }
  };

  const handleSendAndroidInvite = async (tester: BetaTester) => {
    try {
      await betaTestersService.sendAndroidInvite(tester.id);
      toast.success(`Invitation Google Play expédiée à ${tester.maskedEmail || tester.email}`);
      await loadTesters();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Erreur envoi invitation Android.');
    }
  };

  const handleSendIosInvite = async (tester: BetaTester) => {
    try {
      await betaTestersService.sendIosInvite(tester.id);
      toast.success(`Invitation TestFlight expédiée à ${tester.maskedEmail || tester.email}`);
      await loadTesters();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Erreur envoi invitation iOS.');
    }
  };

  const handleUpdateTesterDetail = async (
    testerId: string,
    payload: {
      status?: TesterStatus;
      confirmationStatus?: string;
      notes?: string;
      groupId?: string | null;
    },
  ): Promise<BetaTester | null> => {
    try {
      const updatedStatus = await betaTestersService.updateStatus(
        testerId,
        payload.status,
        payload.notes,
        payload.confirmationStatus,
      );
      let finalTester = updatedStatus;
      if (payload.groupId !== undefined) {
        finalTester = await betaTestersService.updateTester(testerId, {
          groupId: payload.groupId,
        });
      }
      toast.success('Fiche participant mise à jour.');
      await loadTesters();
      return finalTester;
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Erreur lors de la mise à jour.');
      return null;
    }
  };

  const handleDeleteTester = async (testerId: string) => {
    try {
      await betaTestersService.deleteTester(testerId);
      toast.success('Participant supprimé.');
      await loadTesters();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Erreur lors de la suppression.');
    }
  };

  // Actions exports RGPD
  const handleConfirmExport = async () => {
    if (!exportType) return;
    try {
      setIsExporting(true);
      if (exportType === 'CSV') {
        const res = await betaTestersService.exportCsv({
          platform: selectedPlatform,
          status: selectedStatus,
        });
        const blob = new Blob([res.csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.setAttribute('href', url);
        link.setAttribute(
          'download',
          `kanto_beta_testers_${new Date().toISOString().slice(0, 10)}.csv`,
        );
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        toast.success(`${res.count} testeur(s) exporté(s) en CSV (action journalisée).`);
        setIsConfirmExportOpen(false);
      } else {
        const res = await betaTestersService.exportEmails(selectedStatus);
        setExportedEmailsText((res.emails || []).join(', '));
        setIsConfirmExportOpen(false);
        setIsExportModalOpen(true);
        toast.success(`${res.count} adresse(s) récupérée(s) (action journalisée).`);
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Erreur lors de l’export sécurisé.');
    } finally {
      setIsExporting(false);
    }
  };

  // Actions cohortes
  const handleSaveGroup = async (
    editingId: string | null,
    payload: {
      name: string;
      description?: string;
      color: string;
      targetPlatforms: string[];
      isDefault: boolean;
    },
  ) => {
    try {
      if (editingId) {
        await betaTestersService.updateGroup(editingId, payload);
        toast.success('Cohorte mise à jour.');
      } else {
        await betaTestersService.createGroup(payload);
        toast.success('Cohorte créée.');
      }
      await loadGroups();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Erreur sauvegarde cohorte.');
    }
  };

  const handleDeleteGroup = async (groupId: string) => {
    try {
      await betaTestersService.deleteGroup(groupId);
      toast.success('Cohorte supprimée.');
      await loadGroups();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Erreur suppression cohorte.');
    }
  };

  // Actions versions
  const handleCreateVersion = async (payload: {
    version: string;
    buildNumber: number;
    platform: 'ANDROID' | 'IOS' | 'ALL';
    title?: string;
    releaseNotes?: string;
    knownIssues?: string;
    downloadUrl?: string;
    status: string;
    notifyTesters: boolean;
  }) => {
    try {
      await betaTestersService.createVersion(payload);
      toast.success(`Version v${payload.version} enregistrée.`);
      await loadVersions();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Erreur création version.');
    }
  };

  const handleUpdateVersion = async (id: string, payload: Partial<BetaVersion>) => {
    try {
      await betaTestersService.updateVersion(id, payload);
      toast.success('Version mise à jour.');
      await loadVersions();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Erreur modification version.');
    }
  };

  const handleDeleteVersion = async (id: string) => {
    try {
      await betaTestersService.deleteVersion(id);
      toast.success('Version supprimée.');
      await loadVersions();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Erreur suppression version.');
    }
  };

  const handleNotifyVersion = async (id: string) => {
    try {
      const res = await betaTestersService.notifyVersion(id);
      toast.success(res.message);
      await loadVersions();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Erreur notification version.');
    }
  };

  // Actions retours
  const handleUpdateFeedback = async (
    id: string,
    partial: { status?: string; priority?: string; internalNotes?: string },
  ) => {
    try {
      await betaTestersService.updateFeedback(id, partial);
      toast.success('Retour mis à jour.');
      await loadFeedbacks();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Erreur mise à jour retour.');
    }
  };

  const handleDeleteFeedback = async (id: string) => {
    try {
      await betaTestersService.deleteFeedback(id);
      toast.success('Retour supprimé.');
      await loadFeedbacks();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Erreur suppression retour.');
    }
  };

  // Actions modèles e-mails
  const handleSaveTemplate = async () => {
    try {
      await betaTestersService.updateTemplate(selectedTemplateCode, {
        subject: templateFormSubject,
        title: templateFormTitle,
        contentHtml: templateFormContentHtml,
        buttonText: templateFormButtonText || undefined,
        buttonUrl: templateFormButtonUrl || undefined,
        secondaryButtonText: templateFormSecondaryButtonText || null,
        secondaryButtonUrl: templateFormSecondaryButtonUrl || null,
      });
      toast.success('Modèle d’e-mail enregistré.');
      await loadTemplates();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Erreur sauvegarde modèle.');
    }
  };

  const handleSendTestEmail = async () => {
    if (!templateTestEmail.trim() || !templateTestEmail.includes('@')) {
      toast.error('Veuillez saisir une adresse e-mail valide pour le test.');
      return;
    }
    try {
      setIsSendingTestEmail(true);
      await betaTestersService.sendTestEmail(selectedTemplateCode, templateTestEmail.trim());
      toast.success(`E-mail de test envoyé à ${templateTestEmail.trim()}.`);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Erreur envoi e-mail test.');
    } finally {
      setIsSendingTestEmail(false);
    }
  };

  // Actions automatisations
  const handleToggleAutomation = async (partial: Partial<BetaAutomationConfig>) => {
    try {
      const updated = await betaTestersService.updateAutomationConfig(partial);
      setAutomationConfig(updated);
      toast.success('Paramètres d’automatisation mis à jour.');
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Erreur mise à jour automatisation.');
    }
  };

  const handleSaveAutomationConfig = async (payload: Partial<BetaAutomationConfig>) => {
    try {
      const updated = await betaTestersService.updateAutomationConfig(payload);
      setAutomationConfig(updated);
      toast.success('Configuration des liens et relances enregistrée.');
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Erreur sauvegarde configuration.');
    }
  };

  const handleRefreshActiveTab = () => {
    if (activeTab === 'participants') loadTesters();
    else if (activeTab === 'groups') loadGroups();
    else if (activeTab === 'versions') loadVersions();
    else if (activeTab === 'feedbacks') loadFeedbacks();
    else if (activeTab === 'templates') loadTemplates();
    else if (activeTab === 'automations') loadAutomationConfig();
  };

  const TABS: ReadonlyArray<{ id: BetaActiveTab; label: string }> = [
    { id: 'participants', label: `Participants (${stats.total})` },
    { id: 'groups', label: `Cohortes (${groups.length})` },
    { id: 'versions', label: 'Versions' },
    { id: 'feedbacks', label: `Retours (${stats.feedbacksCount})` },
    { id: 'templates', label: `E-mails (${templates.length || 10})` },
    { id: 'automations', label: 'Automatisations' },
  ];

  return (
    <AdminShell>
      <div className="w-full space-y-5 pb-10">
        <PageHeader
          title="Programme Bêta Kanto MG"
          description="Gestion des bêta-testeurs Android (Google Play) et iOS (TestFlight), cohortes, versions et retours."
          actions={
            <div className="flex items-center gap-2 flex-wrap">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setExportType('CSV');
                  setIsConfirmExportOpen(true);
                }}
              >
                Export CSV
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setExportType('EMAILS');
                  setIsConfirmExportOpen(true);
                }}
              >
                Copier e-mails
              </Button>
              <Button variant="outline" size="sm" onClick={handleRefreshActiveTab}>
                Actualiser
              </Button>
            </div>
          }
        />

        {/* 4 KPIs synthétiques responsive tablette/bureau */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="p-4 rounded-xl border border-[var(--card-border)] bg-[var(--card)]">
            <div className="text-[11px] text-[var(--text-muted)]">Participants inscrits</div>
            <div className="text-lg font-semibold font-mono text-[var(--foreground)] mt-0.5">
              {stats.total}
            </div>
            <div className="text-[11px] text-[var(--text-subtle)] mt-0.5">
              {stats.androidCount} Android · {stats.iosCount} iOS
            </div>
          </div>

          <div className="p-4 rounded-xl border border-[var(--card-border)] bg-[var(--card)]">
            <div className="text-[11px] text-[var(--text-muted)]">En attente &amp; Invités</div>
            <div className="text-lg font-semibold font-mono text-[var(--foreground)] mt-0.5">
              {stats.pendingCount}
            </div>
            <div className="text-[11px] text-[var(--text-subtle)] mt-0.5">
              {stats.invitedCount} invité(s)
            </div>
          </div>

          <div className="p-4 rounded-xl border border-[var(--card-border)] bg-[var(--card)]">
            <div className="text-[11px] text-[var(--text-muted)]">Confirmés &amp; Installés</div>
            <div className="text-lg font-semibold font-mono text-[var(--accent-text)] mt-0.5">
              {stats.confirmedCount ?? 0}
            </div>
            <div className="text-[11px] text-[var(--text-subtle)] mt-0.5">
              {stats.installedCount ?? 0} installé(s)
            </div>
          </div>

          <div className="p-4 rounded-xl border border-[var(--card-border)] bg-[var(--card)]">
            <div className="text-[11px] text-[var(--text-muted)]">Retours &amp; Bugs</div>
            <div className="text-lg font-semibold font-mono text-[var(--foreground)] mt-0.5">
              {stats.feedbacksCount}
            </div>
            <div className="text-[11px] text-[var(--text-subtle)] mt-0.5">
              {stats.unsubscribedCount} désinscrit(s)
            </div>
          </div>
        </div>

        {/* Navigation par onglets accessible */}
        <div className="border-b border-[var(--card-border)] pb-3">
          <div
            role="tablist"
            aria-label="Sections du programme bêta"
            className="flex items-center gap-1 p-1 rounded-lg border border-[var(--card-border)] bg-[var(--card)] overflow-x-auto w-full md:w-fit"
          >
            {TABS.map((tab) => {
              const isSelected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  id={`tab-beta-${tab.id}`}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  aria-controls={`panel-beta-${tab.id}`}
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition whitespace-nowrap cursor-pointer ${
                    isSelected
                      ? 'bg-[var(--accent)] text-white'
                      : 'text-[var(--text-muted)] hover:text-[var(--foreground)]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Contenu de l'onglet actif */}
        <div
          id={`panel-beta-${activeTab}`}
          role="tabpanel"
          aria-labelledby={`tab-beta-${activeTab}`}
        >
          {activeTab === 'participants' && (
            <BetaParticipantsTab
              testers={testers}
              groups={groups}
              isLoading={isLoading}
              page={page}
              totalPages={totalPages}
              totalCount={totalTestersCount}
              search={search}
              onSearchChange={setSearch}
              selectedPlatform={selectedPlatform}
              onPlatformChange={(val) => {
                setSelectedPlatform(val);
                setPage(1);
              }}
              selectedStatus={selectedStatus}
              onStatusChange={(val) => {
                setSelectedStatus(val);
                setPage(1);
              }}
              selectedConfirmationStatus={selectedConfirmationStatus}
              onConfirmationStatusChange={(val) => {
                setSelectedConfirmationStatus(val);
                setPage(1);
              }}
              selectedGroupId={selectedGroupId}
              onGroupIdChange={(val) => {
                setSelectedGroupId(val);
                setPage(1);
              }}
              onPageChange={setPage}
              selectedTesterIds={selectedTesterIds}
              onToggleSelect={(id) =>
                setSelectedTesterIds((prev) =>
                  prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
                )
              }
              onSelectAll={(checked) =>
                setSelectedTesterIds(checked ? testers.map((t) => t.id) : [])
              }
              onBulkAction={handleBulkAction}
              revealedEmails={revealedEmails}
              isRevealingEmail={isRevealingEmail}
              onToggleRevealEmail={handleToggleRevealEmail}
              onSendAndroidInvite={handleSendAndroidInvite}
              onSendIosInvite={handleSendIosInvite}
              onUpdateDetail={handleUpdateTesterDetail}
              onDeleteTester={handleDeleteTester}
            />
          )}

          {activeTab === 'groups' && (
            <BetaGroupsTab
              groups={groups}
              onSaveGroup={handleSaveGroup}
              onDeleteGroup={handleDeleteGroup}
            />
          )}

          {activeTab === 'versions' && (
            <BetaVersionsTab
              versions={versions}
              onCreateVersion={handleCreateVersion}
              onUpdateVersion={handleUpdateVersion}
              onDeleteVersion={handleDeleteVersion}
              onNotifyVersion={handleNotifyVersion}
            />
          )}

          {activeTab === 'feedbacks' && (
            <BetaFeedbacksTab
              feedbacks={feedbacks}
              totalCount={feedbackTotal}
              page={feedbackPage}
              totalPages={feedbackTotalPages}
              categoryFilter={feedbackCategoryFilter}
              onCategoryFilterChange={(val) => {
                setFeedbackCategoryFilter(val);
                setFeedbackPage(1);
              }}
              statusFilter={feedbackStatusFilter}
              onStatusFilterChange={(val) => {
                setFeedbackStatusFilter(val);
                setFeedbackPage(1);
              }}
              priorityFilter={feedbackPriorityFilter}
              onPriorityFilterChange={(val) => {
                setFeedbackPriorityFilter(val);
                setFeedbackPage(1);
              }}
              platformFilter={feedbackPlatformFilter}
              onPlatformFilterChange={(val) => {
                setFeedbackPlatformFilter(val);
                setFeedbackPage(1);
              }}
              onPageChange={setFeedbackPage}
              onUpdateFeedback={handleUpdateFeedback}
              onDeleteFeedback={handleDeleteFeedback}
            />
          )}

          {activeTab === 'templates' && (
            <BetaEmailTemplatesTab
              templates={templates}
              selectedCode={selectedTemplateCode}
              onSelectTemplate={applyTemplateToForm}
              subject={templateFormSubject}
              onSubjectChange={setTemplateFormSubject}
              title={templateFormTitle}
              onTitleChange={setTemplateFormTitle}
              contentHtml={templateFormContentHtml}
              onContentHtmlChange={setTemplateFormContentHtml}
              buttonText={templateFormButtonText}
              onButtonTextChange={setTemplateFormButtonText}
              buttonUrl={templateFormButtonUrl}
              onButtonUrlChange={setTemplateFormButtonUrl}
              secondaryButtonText={templateFormSecondaryButtonText}
              onSecondaryButtonTextChange={setTemplateFormSecondaryButtonText}
              secondaryButtonUrl={templateFormSecondaryButtonUrl}
              onSecondaryButtonUrlChange={setTemplateFormSecondaryButtonUrl}
              onSaveTemplate={handleSaveTemplate}
              testEmail={templateTestEmail}
              onTestEmailChange={setTemplateTestEmail}
              isSendingTestEmail={isSendingTestEmail}
              onSendTestEmail={handleSendTestEmail}
            />
          )}

          {activeTab === 'automations' && (
            <BetaAutomationsTab
              key={automationConfig?.id ?? 'loading'}
              config={automationConfig}
              isLoading={isAutomationLoading}
              onRetry={loadAutomationConfig}
              onToggleAutomation={handleToggleAutomation}
              onSaveConfig={handleSaveAutomationConfig}
            />
          )}
        </div>
      </div>

      {/* Modale confirmation export sécurisé RGPD */}
      <Modal
        isOpen={isConfirmExportOpen}
        onClose={() => {
          if (!isExporting) setIsConfirmExportOpen(false);
        }}
        title="Contrôle de sécurité — Export RGPD"
        subtitle="Action journalisée dans l’audit de sécurité"
        maxWidth="md"
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isExporting}
              onClick={() => setIsConfirmExportOpen(false)}
            >
              Annuler
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              isLoading={isExporting}
              onClick={handleConfirmExport}
            >
              Confirmer l’export
            </Button>
          </div>
        }
      >
        <div className="space-y-2.5 text-xs text-[var(--text-muted)] leading-relaxed">
          <p>
            Vous allez exporter{' '}
            <strong className="text-[var(--foreground)]">
              {exportType === 'CSV'
                ? 'l’ensemble des participants en CSV'
                : 'la liste des adresses e-mail'}
            </strong>{' '}
            (filtres : plateforme <span className="font-mono">{selectedPlatform}</span>, statut{' '}
            <span className="font-mono">{selectedStatus}</span>).
          </p>
          <p>
            Cette extraction est enregistrée dans le journal d’audit. Les fichiers CSV intègrent une
            protection contre l’injection de formules (CWE-1236).
          </p>
        </div>
      </Modal>

      {/* Modale copie des e-mails */}
      <Modal
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        title="Export des adresses e-mail"
        subtitle="Usage restreint aux consoles Google Play et App Store Connect"
        maxWidth="lg"
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsExportModalOpen(false)}
            >
              Fermer
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => {
                navigator.clipboard.writeText(exportedEmailsText);
                toast.success('Adresses copiées dans le presse-papier.');
              }}
            >
              Copier tout
            </Button>
          </div>
        }
      >
        <textarea
          readOnly
          aria-label="Adresses e-mail exportées"
          rows={8}
          value={exportedEmailsText}
          className="w-full p-3 text-xs font-mono rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--foreground)] select-all"
        />
      </Modal>
    </AdminShell>
  );
}
