'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { ArrowUpRight, Loader2, Search } from 'lucide-react';
import { AdminShell } from '@/components/layout/AdminShell';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Input, Textarea, Select } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { Pagination } from '@/components/ui/Pagination';
import { useToast } from '@/lib/hooks/useToast';
import { systemService } from '@/services/system.service';
import type {
  NotificationCatalogItem,
  NotificationCatalogResponse,
  NotificationItem,
  NotificationTriggerType,
} from '@/types';

export const DEFAULT_PLAYSTORE_URL =
  'https://play.google.com/store/apps/details?id=com.devengalere.kantomg';

type NotificationsTab = 'manual' | 'catalog' | 'internal';

const CATEGORIES = [
  { id: 'culture', label: 'Culture & Angano', shortLabel: 'Culture', color: '#C0392B' },
  { id: 'game', label: 'Jeux & Défis', shortLabel: 'Jeux', color: '#C58B38' },
  { id: 'duel', label: 'Duels JvJ', shortLabel: 'Duel', color: '#E05615' },
  { id: 'civic', label: 'Patrimoine & Histoire', shortLabel: 'Patrimoine', color: '#4A6741' },
  { id: 'community', label: 'Communauté', shortLabel: 'Communauté', color: '#2E6B8A' },
  { id: 'reward', label: 'Niveaux & Récompenses', shortLabel: 'Récompense', color: '#C58B38' },
  { id: 'system', label: 'Système & VIP', shortLabel: 'Système', color: '#4A6741' },
] as const;

const CATEGORY_FILTER_OPTIONS = [
  { label: 'Toutes les catégories', value: 'ALL' },
  ...CATEGORIES.map((c) => ({ label: c.label, value: c.id })),
];

const TRIGGER_LABELS: Record<NotificationTriggerType, string> = {
  EVENT: 'Événement',
  CRON: 'Planifié (Cron)',
  SMART_LOCAL: 'Rappel mobile',
};

const PRESET_ROUTES = [
  { label: 'Aucun lien (Informatif)', value: '' },
  { label: 'Google Play Store (Mise à jour)', value: DEFAULT_PLAYSTORE_URL },
  { label: 'Accueil Kanto MG', value: '/(tabs)/(home)' },
  { label: 'Contes & Angano', value: '/(screens)/categoriesAllScreen/conteListScreen' },
  { label: 'Tous les proverbes & dictons', value: '/(screens)/categoriesAllScreen/listItemAll' },
  { label: 'Apprendre & Révisions SRS', value: '/(screens)/apprendre/reviews' },
  { label: 'Musée des billets malgaches', value: '/(screens)/civiqueList/billetsScreen' },
  { label: 'Présidents de Madagascar', value: '/(screens)/civiqueList/presidentsScreen' },
  { label: 'Grandes dates historiques', value: '/(screens)/civiqueList/datesScreen' },
  { label: 'Dictionnaire Raki-teny', value: '/(screens)/rakiTenyScreen' },
  { label: 'Vintana & Découverte', value: '/(tabs)/explore' },
  { label: 'Événements culturels', value: '/(screens)/events' },
  { label: 'Défis quotidiens', value: '/(screens)/challenges' },
  { label: 'Section Jeux (Quiz)', value: '/(screens)/gamesAllScreen/quizGame' },
];

interface CulturalPreset {
  id: string;
  name: string;
  category: string;
  titleMg: string;
  titleFr: string;
  messageMg: string;
  messageFr: string;
  badgeText: string;
  badgeType: string;
  targetRoute: string;
}

const CULTURAL_PRESETS: CulturalPreset[] = [
  {
    id: 'playstore_update',
    name: 'Mise à jour Play Store',
    category: 'system',
    titleMg: 'Fanavaozana Kanto vaovao azo alaina',
    titleFr: 'Nouvelle mise à jour Kanto disponible',
    messageMg:
      "Misy fanatsarana sy endri-javatra vaovao azo alaina ao amin'ny Google Play Store. Havaozy izao ny fampiharana Kanto.",
    messageFr:
      'Une nouvelle version de Kanto est disponible sur le Google Play Store avec des améliorations et correctifs.',
    badgeText: 'Mise à jour',
    badgeType: 'update',
    targetRoute: DEFAULT_PLAYSTORE_URL,
  },
  {
    id: 'ohabolana',
    name: 'Ohabolana anio',
    category: 'culture',
    titleMg: 'Ohabolana anio',
    titleFr: 'Proverbe malgache du jour',
    messageMg:
      "Ny hevitra no mahery fa tsy ny sandry. Diniho ny hevitra lalina fonosin'ity ohabolana ity.",
    messageFr:
      'La réflexion surpasse la force brute. Découvrez le sens profond de ce proverbe ancestral.',
    badgeText: 'Ohabolana',
    badgeType: 'new',
    targetRoute: '/(screens)/categoriesAllScreen/listItemAll',
  },
  {
    id: 'angano',
    name: 'Angano vaovao',
    category: 'culture',
    titleMg: 'Angano vaovao azon-tsary sy feo',
    titleFr: 'Nouveau conte traditionnel disponible',
    messageMg:
      "Misy angano vaovao miandry anao ao amin'ny Kanto. Henoy sy vakio am-pilaminana izany.",
    messageFr:
      'Un nouveau récit traditionnel malgache vient enrichir la collection Angano.',
    badgeText: 'Angano',
    badgeType: 'new',
    targetRoute: '/(screens)/categoriesAllScreen/conteListScreen',
  },
  {
    id: 'patrimoine_billets',
    name: 'Musée & Histoire',
    category: 'civic',
    titleMg: 'Tantaran’ny vola taratasy sy ny Firenena',
    titleFr: 'Musée des billets et grandes dates',
    messageMg:
      "Tsidiho ny tsipika ara-potoana vaovao momba ny vola taratasy sy ny tantaran'i Madagasikara.",
    messageFr:
      'Parcourez la frise chronologique du Musée des billets et des grandes dates de Madagascar.',
    badgeText: 'Tantara',
    badgeType: 'civic',
    targetRoute: '/(screens)/civiqueList/billetsScreen',
  },
  {
    id: 'apprendre_srs',
    name: 'Cours & Révisions',
    category: 'culture',
    titleMg: 'Fianarana teny malagasy ao amin’ny Kanto',
    titleFr: 'Votre parcours Apprendre vous attend',
    messageMg:
      "Tohizo ny lesona ary hamafiso ireo teny nianaranao tamin'ny famerenana fohy anio.",
    messageFr:
      'Poursuivez vos leçons et consolidez vos notions grâce à une courte séance de révision.',
    badgeText: 'Fianarana',
    badgeType: 'info',
    targetRoute: '/(screens)/apprendre/reviews',
  },
  {
    id: 'fanamby',
    name: 'Défi culturel',
    category: 'game',
    titleMg: 'Fanamby lalao vaovao anio',
    titleFr: 'Défi culturel du jour disponible',
    messageMg:
      "Andramo ny fahalalanao momba ny tantaran'i Madagasikara amin'ny fanamby anio.",
    messageFr:
      "Testez vos connaissances sur l'histoire et la culture de Madagascar dès maintenant.",
    badgeText: 'Fanamby',
    badgeType: 'streak',
    targetRoute: '/(screens)/challenges',
  },
];

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getCategoryMeta(category: string) {
  return CATEGORIES.find((c) => c.id === category) ?? CATEGORIES[0];
}

function getRecipientLabel(item: NotificationItem): { primary: string; secondary?: string } {
  if (item.user?.name) {
    return {
      primary: item.user.name,
      secondary: item.user.email || item.user.id,
    };
  }
  if (item.user?.email) {
    return { primary: item.user.email };
  }
  if (item.userId) {
    return { primary: `Utilisateur ${item.userId.slice(0, 8)}…` };
  }
  return { primary: 'Système interne' };
}

export default function NotificationsManagementPage() {
  const { toast } = useToast();

  // Navigation par onglets : Diffusions manuelles vs Logs app interne
  const [activeTab, setActiveTab] = useState<NotificationsTab>('manual');

  // Diffusions manuelles
  const [manualNotifications, setManualNotifications] = useState<NotificationItem[]>([]);
  const [isLoadingManual, setIsLoadingManual] = useState(true);
  const [manualError, setManualError] = useState<string | null>(null);
  const [manualSearch, setManualSearch] = useState('');
  const [manualCategoryFilter, setManualCategoryFilter] = useState('ALL');
  const [deleteTarget, setDeleteTarget] = useState<NotificationItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Logs app interne (paginés côté serveur)
  const [internalLogs, setInternalLogs] = useState<NotificationItem[]>([]);
  const [isLoadingLogs, setIsLoadingLogs] = useState(false);
  const [logsError, setLogsError] = useState<string | null>(null);
  const [logsPage, setLogsPage] = useState(1);
  const [logsSearch, setLogsSearch] = useState('');
  const [logsSearchDebounced, setLogsSearchDebounced] = useState('');
  const [logsCategoryFilter, setLogsCategoryFilter] = useState('ALL');
  const [logsMeta, setLogsMeta] = useState({ total: 0, page: 1, limit: 20, totalPages: 1 });
  const [logsSummary, setLogsSummary] = useState({ totalInternal: 0, totalUnreadInternal: 0 });
  const [selectedLogDetail, setSelectedLogDetail] = useState<NotificationItem | null>(null);

  // Catalogue & règles des notifications automatiques de l'application
  const [catalogItems, setCatalogItems] = useState<NotificationCatalogItem[]>([]);
  const [catalogSummary, setCatalogSummary] = useState<NotificationCatalogResponse['summary']>({
    total: 0,
    enabledCount: 0,
    disabledCount: 0,
    customizedCount: 0,
    byTriggerType: { EVENT: 0, CRON: 0, SMART_LOCAL: 0 },
  });
  const [isLoadingCatalog, setIsLoadingCatalog] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [catalogSearch, setCatalogSearch] = useState('');
  const [catalogCategoryFilter, setCatalogCategoryFilter] = useState('ALL');
  const [catalogTriggerFilter, setCatalogTriggerFilter] = useState('ALL');
  const [catalogStatusFilter, setCatalogStatusFilter] = useState('ALL');
  const [togglingKey, setTogglingKey] = useState<string | null>(null);
  const [testingKey, setTestingKey] = useState<string | null>(null);
  const [editingTemplate, setEditingTemplate] = useState<NotificationCatalogItem | null>(null);
  const [editForm, setEditForm] = useState({
    enabled: true,
    titleMg: '',
    titleFr: '',
    messageMg: '',
    messageFr: '',
    badgeText: '',
    targetRoute: '',
  });
  const [isSavingTemplate, setIsSavingTemplate] = useState(false);

  // Actions globales & Modales
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isTestingPush, setIsTestingPush] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isUpdateModalOpen, setIsUpdateModalOpen] = useState(false);

  // Formulaire de diffusion manuelle générale
  const [titleMg, setTitleMg] = useState('');
  const [titleFr, setTitleFr] = useState('');
  const [messageMg, setMessageMg] = useState('');
  const [messageFr, setMessageFr] = useState('');
  const [category, setCategory] = useState('culture');
  const [badgeText, setBadgeText] = useState('');
  const [badgeType, setBadgeType] = useState('new');
  const [targetRoute, setTargetRoute] = useState('');

  // Formulaire de mise à jour Play Store
  const [updateVersion, setUpdateVersion] = useState('v0.0.8');
  const [updateType, setUpdateType] = useState<'features' | 'fixes' | 'major'>('features');
  const [updatePlayStoreUrl, setUpdatePlayStoreUrl] = useState(DEFAULT_PLAYSTORE_URL);
  const [updateTitleMg, setUpdateTitleMg] = useState('Fanavaozana Kanto vaovao azo alaina !');
  const [updateTitleFr, setUpdateTitleFr] = useState('Nouvelle mise à jour Kanto disponible !');
  const [updateMessageMg, setUpdateMessageMg] = useState(
    "Misy fanatsarana sy endri-javatra vaovao azo alaina ao amin'ny Google Play Store. Havaozy izao ny fampiharana Kanto !",
  );
  const [updateMessageFr, setUpdateMessageFr] = useState(
    'Une nouvelle version de Kanto est disponible sur le Google Play Store avec des améliorations et correctifs.',
  );
  const [updateBadgeText, setUpdateBadgeText] = useState('Mise à jour v0.0.8');

  const loadManualNotifications = useCallback(async () => {
    try {
      setIsLoadingManual(true);
      setManualError(null);
      const data = await systemService.getNotifications('manual');
      const onlyManual = Array.isArray(data)
        ? data.filter((item) => item.isBroadcast && !item.userId)
        : [];
      setManualNotifications(onlyManual);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Impossible de charger les diffusions manuelles';
      setManualError(msg);
      toast.error(msg);
    } finally {
      setIsLoadingManual(false);
    }
  }, [toast]);

  const loadInternalLogs = useCallback(
    async (
      targetPage = logsPage,
      targetCategory = logsCategoryFilter,
      targetSearch = logsSearchDebounced,
    ) => {
      try {
        setIsLoadingLogs(true);
        setLogsError(null);
        const res = await systemService.getInternalNotificationLogs({
          page: targetPage,
          limit: 20,
          category: targetCategory,
          search: targetSearch,
        });
        setInternalLogs(Array.isArray(res?.data) ? res.data : []);
        if (res?.meta) setLogsMeta(res.meta);
        if (res?.summary) setLogsSummary(res.summary);
      } catch (err: unknown) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Impossible de charger les journaux de notifications internes';
        setLogsError(msg);
      } finally {
        setIsLoadingLogs(false);
      }
    },
    [logsCategoryFilter, logsPage, logsSearchDebounced],
  );

  // Debounce sur la recherche des logs internes
  useEffect(() => {
    if (logsSearch === logsSearchDebounced) return;
    const timer = setTimeout(() => {
      setLogsSearchDebounced(logsSearch);
      setLogsPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [logsSearch, logsSearchDebounced]);

  // Chargement initial des diffusions manuelles, du catalogue et du résumé des logs internes
  const loadNotificationCatalog = useCallback(async () => {
    try {
      setIsLoadingCatalog(true);
      setCatalogError(null);
      const res = await systemService.getNotificationCatalog();
      setCatalogItems(Array.isArray(res?.items) ? res.items : []);
      if (res?.summary) {
        setCatalogSummary(res.summary);
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Impossible de charger le catalogue des notifications';
      setCatalogError(msg);
    } finally {
      setIsLoadingCatalog(false);
    }
  }, []);

  useEffect(() => {
    loadManualNotifications();
    loadNotificationCatalog();
  }, [loadManualNotifications, loadNotificationCatalog]);

  useEffect(() => {
    loadInternalLogs(logsPage, logsCategoryFilter, logsSearchDebounced);
  }, [loadInternalLogs, logsPage, logsCategoryFilter, logsSearchDebounced]);

  const filteredCatalogItems = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    return catalogItems.filter((item) => {
      if (catalogCategoryFilter !== 'ALL' && item.category !== catalogCategoryFilter) {
        return false;
      }
      if (catalogTriggerFilter !== 'ALL' && item.triggerType !== catalogTriggerFilter) {
        return false;
      }
      if (catalogStatusFilter === 'ENABLED' && !item.enabled) return false;
      if (catalogStatusFilter === 'DISABLED' && item.enabled) return false;
      if (!q) return true;
      return [
        item.key,
        item.name,
        item.description,
        item.titleMg,
        item.titleFr,
        item.messageMg,
        item.messageFr,
        item.targetRoute,
      ].some((field) => field?.toLowerCase().includes(q));
    });
  }, [
    catalogItems,
    catalogSearch,
    catalogCategoryFilter,
    catalogTriggerFilter,
    catalogStatusFilter,
  ]);

  const handleToggleCatalogEnabled = async (item: NotificationCatalogItem) => {
    if (item.key === 'SECURITY_PASSWORD_CHANGED') {
      toast.error('Les alertes de sécurité critiques restent toujours actives.');
      return;
    }
    try {
      setTogglingKey(item.key);
      const updated = await systemService.updateNotificationTemplate(item.key, {
        enabled: !item.enabled,
      });
      setCatalogItems((prev) =>
        prev.map((c) => (c.key === item.key ? updated : c)),
      );
      setCatalogSummary((prev) => {
        const nextEnabled = prev.enabledCount + (updated.enabled ? 1 : -1);
        return {
          ...prev,
          enabledCount: Math.max(0, nextEnabled),
          disabledCount: Math.max(0, prev.total - nextEnabled),
        };
      });
      toast.success(
        `Notification « ${updated.name} » ${updated.enabled ? 'activée' : 'désactivée'}.`,
      );
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : 'Impossible de mettre à jour le statut.',
      );
    } finally {
      setTogglingKey(null);
    }
  };

  const openEditTemplateModal = (item: NotificationCatalogItem) => {
    setEditingTemplate(item);
    setEditForm({
      enabled: item.enabled,
      titleMg: item.titleMg,
      titleFr: item.titleFr,
      messageMg: item.messageMg,
      messageFr: item.messageFr,
      badgeText: item.badgeText,
      targetRoute: item.targetRoute,
    });
  };

  const handleSaveTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTemplate) return;
    if (!editForm.titleMg.trim() || !editForm.messageMg.trim()) {
      toast.error('Le titre et le message en malgache sont requis.');
      return;
    }
    try {
      setIsSavingTemplate(true);
      const updated = await systemService.updateNotificationTemplate(editingTemplate.key, {
        enabled: editForm.enabled,
        titleMg: editForm.titleMg.trim(),
        titleFr: editForm.titleFr.trim(),
        messageMg: editForm.messageMg.trim(),
        messageFr: editForm.messageFr.trim(),
        badgeText: editForm.badgeText.trim(),
        targetRoute: editForm.targetRoute.trim(),
      });
      setCatalogItems((prev) =>
        prev.map((c) => (c.key === editingTemplate.key ? updated : c)),
      );
      toast.success(`Modèle « ${updated.name} » mis à jour.`);
      setEditingTemplate(null);
      await loadNotificationCatalog();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Erreur lors de la sauvegarde.');
    } finally {
      setIsSavingTemplate(false);
    }
  };

  const handleResetTemplate = async () => {
    if (!editingTemplate) return;
    try {
      setIsSavingTemplate(true);
      const reset = await systemService.resetNotificationTemplate(editingTemplate.key);
      setCatalogItems((prev) =>
        prev.map((c) => (c.key === editingTemplate.key ? reset : c)),
      );
      setEditForm({
        enabled: reset.enabled,
        titleMg: reset.titleMg,
        titleFr: reset.titleFr,
        messageMg: reset.messageMg,
        messageFr: reset.messageFr,
        badgeText: reset.badgeText,
        targetRoute: reset.targetRoute,
      });
      toast.success(`Modèle « ${reset.name} » réinitialisé par défaut.`);
      await loadNotificationCatalog();
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : 'Impossible de réinitialiser ce modèle.',
      );
    } finally {
      setIsSavingTemplate(false);
    }
  };

  const handleTestCatalogPush = async (item: NotificationCatalogItem) => {
    try {
      setTestingKey(item.key);
      const res = await systemService.testCatalogNotification(item.key);
      if (res.success) {
        toast.success(res.message);
      } else {
        toast.error(res.message);
      }
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : 'Échec de l’envoi de l’aperçu push.',
      );
    } finally {
      setTestingKey(null);
    }
  };

  const filteredManualNotifications = useMemo(() => {
    const q = manualSearch.trim().toLowerCase();
    return manualNotifications.filter((item) => {
      if (manualCategoryFilter !== 'ALL' && item.category !== manualCategoryFilter) {
        return false;
      }
      if (!q) return true;
      return [
        item.titleMg,
        item.titleFr,
        item.messageMg,
        item.messageFr,
        item.badgeText,
        item.targetRoute,
      ].some((field) => field?.toLowerCase().includes(q));
    });
  }, [manualCategoryFilter, manualNotifications, manualSearch]);

  const resetForm = () => {
    setTitleMg('');
    setTitleFr('');
    setMessageMg('');
    setMessageFr('');
    setCategory('culture');
    setBadgeText('');
    setBadgeType('new');
    setTargetRoute('');
  };

  const handleApplyPreset = (preset: CulturalPreset) => {
    setTitleMg(preset.titleMg);
    setTitleFr(preset.titleFr);
    setMessageMg(preset.messageMg);
    setMessageFr(preset.messageFr);
    setCategory(preset.category);
    setBadgeText(preset.badgeText);
    setBadgeType(preset.badgeType);
    setTargetRoute(preset.targetRoute);
  };

  const handleTestPush = async () => {
    try {
      setIsTestingPush(true);
      const res = await systemService.sendTestPush();
      if (res.success) {
        toast.success(res.message || 'Test push exécuté avec succès.');
      } else {
        toast.error(res.message || 'Échec du test push.');
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Erreur lors du test push.');
    } finally {
      setIsTestingPush(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!titleMg.trim() || !messageMg.trim()) {
      toast.error('Le titre et le message en malgache sont requis.');
      return;
    }
    try {
      setIsSubmitting(true);
      const catObj = getCategoryMeta(category);
      await systemService.createNotification({
        titleMg: titleMg.trim(),
        titleFr: titleFr.trim() || undefined,
        messageMg: messageMg.trim(),
        messageFr: messageFr.trim() || undefined,
        category,
        badgeText: badgeText.trim() || undefined,
        badgeType,
        iconName: targetRoute.includes('play.google.com')
          ? 'cloud-download-outline'
          : category === 'game'
            ? 'flame-outline'
            : category === 'civic'
              ? 'scale-outline'
              : 'bulb-outline',
        iconColor: targetRoute.includes('play.google.com') ? '#10B981' : catObj.color,
        targetRoute: targetRoute.trim() || undefined,
        isBroadcast: true,
      });
      toast.success('Notification manuelle diffusée avec succès.');
      setIsModalOpen(false);
      resetForm();
      setActiveTab('manual');
      await loadManualNotifications();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Échec de diffusion.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmitPlayStoreUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!updateTitleMg.trim() || !updateMessageMg.trim()) {
      toast.error('Le titre et le message en malgache sont obligatoires.');
      return;
    }

    try {
      setIsSubmitting(true);
      await systemService.createNotification({
        titleMg: updateTitleMg.trim(),
        titleFr: updateTitleFr.trim() || undefined,
        messageMg: updateMessageMg.trim(),
        messageFr: updateMessageFr.trim() || undefined,
        category: 'system',
        badgeText: updateBadgeText.trim() || 'Mise à jour',
        badgeType: 'update',
        iconName: 'cloud-download-outline',
        iconColor: '#10B981',
        targetRoute: updatePlayStoreUrl.trim(),
        isBroadcast: true,
      });

      toast.success(`Mise à jour (${updateVersion}) diffusée vers le Play Store.`);
      setIsUpdateModalOpen(false);
      setActiveTab('manual');
      await loadManualNotifications();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Échec de diffusion Play Store.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      setIsDeleting(true);
      await systemService.deleteNotification(deleteTarget.id);
      setManualNotifications((prev) => prev.filter((n) => n.id !== deleteTarget.id));
      toast.success('Diffusion supprimée de l’historique.');
      setDeleteTarget(null);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Erreur lors de la suppression.');
    } finally {
      setIsDeleting(false);
    }
  };

  const playStoreCount = manualNotifications.filter(
    (n) => n.targetRoute?.includes('play.google.com') || n.badgeType === 'update',
  ).length;
  const cultureCount = manualNotifications.filter((n) => n.category === 'culture').length;
  const gameCount = manualNotifications.filter((n) => n.category === 'game').length;

  return (
    <AdminShell>
      <div className="w-full space-y-5 pb-10">
        <PageHeader
          title="Notifications Push & Alertes"
          description="Diffusions manuelles vers les appareils et journal technique des notifications internes de l’application."
          actions={
            <div className="flex items-center gap-2 flex-wrap">
              <Button
                variant="outline"
                size="sm"
                onClick={handleTestPush}
                isLoading={isTestingPush}
              >
                Test Push
              </Button>

              <Button
                variant="secondary"
                size="sm"
                onClick={() => setIsUpdateModalOpen(true)}
              >
                Alerte Play Store
              </Button>

              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  resetForm();
                  setIsModalOpen(true);
                }}
              >
                Diffuser une notification
              </Button>
            </div>
          }
        />

        {/* Onglets : Diffusions manuelles vs Logs internes */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--card-border)] pb-3">
          <div
            role="tablist"
            aria-label="Vues des notifications"
            className="inline-flex items-center p-1 rounded-lg border border-[var(--card-border)] bg-[var(--card)] gap-1 self-start"
          >
            <button
              id="tab-manual-notifications"
              type="button"
              role="tab"
              aria-selected={activeTab === 'manual'}
              aria-controls="panel-manual-notifications"
              onClick={() => setActiveTab('manual')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition cursor-pointer flex items-center gap-2 ${
                activeTab === 'manual'
                  ? 'bg-[var(--accent)] text-white'
                  : 'text-[var(--text-muted)] hover:text-[var(--foreground)]'
              }`}
            >
              <span>Historique des diffusions</span>
              <span
                className={`px-1.5 py-0.5 rounded text-[10px] font-mono ${
                  activeTab === 'manual'
                    ? 'bg-white/20 text-white'
                    : 'bg-[var(--input-bg)] text-[var(--text-muted)]'
                }`}
              >
                {manualNotifications.length}
              </span>
            </button>

            <button
              id="tab-catalog-notifications"
              type="button"
              role="tab"
              aria-selected={activeTab === 'catalog'}
              aria-controls="panel-catalog-notifications"
              onClick={() => setActiveTab('catalog')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition cursor-pointer flex items-center gap-2 ${
                activeTab === 'catalog'
                  ? 'bg-[var(--accent)] text-white'
                  : 'text-[var(--text-muted)] hover:text-[var(--foreground)]'
              }`}
            >
              <span>Catalogue &amp; Règles</span>
              <span
                className={`px-1.5 py-0.5 rounded text-[10px] font-mono ${
                  activeTab === 'catalog'
                    ? 'bg-white/20 text-white'
                    : 'bg-[var(--input-bg)] text-[var(--text-muted)]'
                }`}
              >
                {catalogSummary.total}
              </span>
            </button>

            <button
              id="tab-internal-logs"
              type="button"
              role="tab"
              aria-selected={activeTab === 'internal'}
              aria-controls="panel-internal-logs"
              onClick={() => setActiveTab('internal')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition cursor-pointer flex items-center gap-2 ${
                activeTab === 'internal'
                  ? 'bg-[var(--accent)] text-white'
                  : 'text-[var(--text-muted)] hover:text-[var(--foreground)]'
              }`}
            >
              <span>Logs app interne</span>
              <span
                className={`px-1.5 py-0.5 rounded text-[10px] font-mono ${
                  activeTab === 'internal'
                    ? 'bg-white/20 text-white'
                    : 'bg-[var(--input-bg)] text-[var(--text-muted)]'
                }`}
              >
                {logsSummary.totalInternal}
              </span>
            </button>
          </div>

          <p className="text-[11px] text-[var(--text-muted)]">
            {activeTab === 'manual'
              ? 'Uniquement les annonces diffusées manuellement à tous les utilisateurs.'
              : activeTab === 'catalog'
                ? 'Liste complète des notifications automatiques, rappels mobiles et contenus FR/MG.'
                : 'Archive des notifications automatiques ciblées (séries, cours, contributions, amis, VIP…).'}
          </p>
        </div>

        {/* ── ONGLET 1 : HISTORIQUE DES DIFFUSIONS MANUELLES ─────────────── */}
        {activeTab === 'manual' && (
          <div
            id="panel-manual-notifications"
            role="tabpanel"
            aria-labelledby="tab-manual-notifications"
            className="space-y-4"
          >
            {/* 4 Métriques exclusivement manuelles */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="p-4 rounded-xl border border-[var(--card-border)] bg-[var(--card)]">
                <div className="text-[11px] text-[var(--text-muted)]">Diffusions manuelles</div>
                <div className="text-lg font-semibold font-mono text-[var(--foreground)] mt-0.5">
                  {manualNotifications.length}
                </div>
              </div>

              <div className="p-4 rounded-xl border border-[var(--card-border)] bg-[var(--card)]">
                <div className="text-[11px] text-[var(--text-muted)]">Mises à jour Play Store</div>
                <div className="text-lg font-semibold font-mono text-[var(--accent-text)] mt-0.5">
                  {playStoreCount}
                </div>
              </div>

              <div className="p-4 rounded-xl border border-[var(--card-border)] bg-[var(--card)]">
                <div className="text-[11px] text-[var(--text-muted)]">Culture &amp; Angano</div>
                <div className="text-lg font-semibold font-mono text-[var(--foreground)] mt-0.5">
                  {cultureCount}
                </div>
              </div>

              <div className="p-4 rounded-xl border border-[var(--card-border)] bg-[var(--card)]">
                <div className="text-[11px] text-[var(--text-muted)]">Jeux &amp; Défis</div>
                <div className="text-lg font-semibold font-mono text-[var(--foreground)] mt-0.5">
                  {gameCount}
                </div>
              </div>
            </div>

            {/* Barre de filtres */}
            <div className="rounded-xl border border-[var(--card-border)] bg-[var(--card)] overflow-hidden">
              <div className="px-4 py-3 border-b border-[var(--card-border)] flex flex-col md:flex-row md:items-center justify-between gap-3">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Historique des diffusions ({filteredManualNotifications.length})
                </h2>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <div className="relative flex-1 sm:w-56">
                    <Search
                      size={13}
                      aria-hidden="true"
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-subtle)]"
                    />
                    <input
                      type="search"
                      aria-label="Rechercher une diffusion manuelle"
                      value={manualSearch}
                      onChange={(e) => setManualSearch(e.target.value)}
                      placeholder="Rechercher titre ou message..."
                      className="w-full pl-8 pr-3 py-1.5 rounded-lg text-xs border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--foreground)] focus:outline-none focus:border-[var(--accent)]"
                    />
                  </div>

                  <select
                    aria-label="Filtrer les diffusions par catégorie"
                    value={manualCategoryFilter}
                    onChange={(e) => setManualCategoryFilter(e.target.value)}
                    className="px-2.5 py-1.5 rounded-lg text-xs border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--foreground)] focus:outline-none focus:border-[var(--accent)] cursor-pointer"
                  >
                    {CATEGORY_FILTER_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>

                  <Button
                    variant="outline"
                    size="sm"
                    onClick={loadManualNotifications}
                    disabled={isLoadingManual}
                  >
                    Actualiser
                  </Button>
                </div>
              </div>

              {isLoadingManual ? (
                <div className="py-14 flex items-center justify-center gap-2 text-xs text-[var(--text-muted)]">
                  <Loader2 size={16} className="animate-spin text-[var(--accent)]" />
                  <span>Chargement des diffusions manuelles...</span>
                </div>
              ) : manualError ? (
                <div className="py-12 px-4 text-center space-y-2">
                  <p className="text-xs text-red-600 dark:text-red-400">{manualError}</p>
                  <Button variant="outline" size="sm" onClick={loadManualNotifications}>
                    Réessayer
                  </Button>
                </div>
              ) : filteredManualNotifications.length === 0 ? (
                <div className="py-14 px-4 text-center text-xs text-[var(--text-muted)]">
                  {manualNotifications.length === 0
                    ? 'Aucune notification manuelle diffusée pour le moment.'
                    : 'Aucune diffusion ne correspond à votre recherche.'}
                </div>
              ) : (
                <>
                  {/* Vue mobile (< md) */}
                  <div className="divide-y divide-[var(--card-border)] md:hidden">
                    {filteredManualNotifications.map((item) => {
                      const isPlayStore = Boolean(item.targetRoute?.includes('play.google.com'));
                      const catObj = getCategoryMeta(item.category);
                      return (
                        <div key={item.id} className="p-4 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="px-2 py-0.5 rounded text-[10px] font-semibold border border-[var(--card-border)] bg-[var(--input-bg)] text-[var(--foreground)]">
                              {isPlayStore ? 'Play Store' : catObj.shortLabel}
                            </span>
                            <span className="text-[11px] text-[var(--text-muted)]">
                              {formatDateTime(item.createdAt)}
                            </span>
                          </div>
                          <div>
                            <div className="text-xs font-semibold text-[var(--foreground)]">
                              {item.titleMg}
                            </div>
                            {item.titleFr && (
                              <div className="text-[11px] text-[var(--text-muted)]">
                                {item.titleFr}
                              </div>
                            )}
                          </div>
                          <p className="text-xs text-[var(--text-muted)] line-clamp-2">
                            {item.messageFr || item.messageMg}
                          </p>
                          <div className="flex items-center justify-between pt-1">
                            <span className="text-[11px] font-mono text-[var(--text-subtle)] truncate max-w-[200px]">
                              {item.targetRoute || 'Informatif'}
                            </span>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(item)}
                              className="text-xs font-medium text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                            >
                              Supprimer
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Tableau tablette & bureau (md+) */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-[var(--card-border)] bg-[var(--input-bg)] text-[var(--text-muted)] font-semibold text-[11px]">
                          <th className="px-4 py-2.5">Catégorie</th>
                          <th className="px-4 py-2.5">Titre &amp; Message</th>
                          <th className="px-4 py-2.5">Redirection</th>
                          <th className="px-4 py-2.5">Diffusée le</th>
                          <th className="px-4 py-2.5 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--card-border)]">
                        {filteredManualNotifications.map((item) => {
                          const isPlayStore = Boolean(item.targetRoute?.includes('play.google.com'));
                          const catObj = getCategoryMeta(item.category);
                          return (
                            <tr
                              key={item.id}
                              className="hover:bg-[var(--card-hover)] transition-colors"
                            >
                              <td className="px-4 py-3 whitespace-nowrap align-top">
                                <span
                                  className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold border ${
                                    isPlayStore
                                      ? 'bg-[var(--accent-light)] text-[var(--accent-text)] border-[var(--accent-border)]'
                                      : 'bg-[var(--input-bg)] text-[var(--foreground)] border-[var(--card-border)]'
                                  }`}
                                >
                                  {isPlayStore ? 'Play Store' : catObj.shortLabel}
                                </span>
                              </td>
                              <td className="px-4 py-3 max-w-md">
                                <div className="font-semibold text-[var(--foreground)]">
                                  {item.titleMg}
                                </div>
                                {item.titleFr && (
                                  <div className="text-[11px] text-[var(--text-muted)]">
                                    {item.titleFr}
                                  </div>
                                )}
                                <p className="text-[11px] text-[var(--text-muted)] line-clamp-1 mt-1">
                                  {item.messageMg}
                                </p>
                              </td>
                              <td className="px-4 py-3 whitespace-nowrap align-top">
                                {item.targetRoute ? (
                                  isPlayStore ? (
                                    <a
                                      href={item.targetRoute}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--accent-text)] hover:underline"
                                    >
                                      <span>Play Store</span>
                                      <ArrowUpRight size={11} aria-hidden="true" />
                                    </a>
                                  ) : (
                                    <span className="text-[11px] font-mono text-[var(--text-muted)] truncate max-w-[160px] inline-block">
                                      {item.targetRoute}
                                    </span>
                                  )
                                ) : (
                                  <span className="text-[11px] text-[var(--text-subtle)]">—</span>
                                )}
                              </td>
                              <td className="px-4 py-3 whitespace-nowrap align-top text-[11px] text-[var(--text-muted)]">
                                {formatDateTime(item.createdAt)}
                              </td>
                              <td className="px-4 py-3 text-right align-top whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => setDeleteTarget(item)}
                                  className="px-2 py-1 rounded text-[11px] font-medium text-red-600 dark:text-red-400 hover:bg-red-500/10 transition cursor-pointer"
                                >
                                  Supprimer
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* ── ONGLET 2 : LOGS DES NOTIFICATIONS INTERNES DE L'APP ──────────── */}
        {activeTab === 'internal' && (
          <div
            id="panel-internal-logs"
            role="tabpanel"
            aria-labelledby="tab-internal-logs"
            className="space-y-4"
          >
            {/* Résumé compact de l'archive */}
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
              <div className="p-4 rounded-xl border border-[var(--card-border)] bg-[var(--card)]">
                <div className="text-[11px] text-[var(--text-muted)]">
                  Notifications internes archivées
                </div>
                <div className="text-lg font-semibold font-mono text-[var(--foreground)] mt-0.5">
                  {logsSummary.totalInternal}
                </div>
              </div>

              <div className="p-4 rounded-xl border border-[var(--card-border)] bg-[var(--card)]">
                <div className="text-[11px] text-[var(--text-muted)]">Non lues côté mobile</div>
                <div className="text-lg font-semibold font-mono text-[var(--foreground)] mt-0.5">
                  {logsSummary.totalUnreadInternal}
                </div>
              </div>

              <div className="col-span-2 lg:col-span-1 p-4 rounded-xl border border-[var(--card-border)] bg-[var(--card)] flex flex-col justify-center">
                <div className="text-[11px] text-[var(--text-muted)]">Portée</div>
                <div className="text-xs font-medium text-[var(--foreground)] mt-0.5">
                  Journal d’activité en lecture seule (séries, cours, contributions, VIP, amis)
                </div>
              </div>
            </div>

            {/* Table / Logs */}
            <div className="rounded-xl border border-[var(--card-border)] bg-[var(--card)] overflow-hidden">
              <div className="px-4 py-3 border-b border-[var(--card-border)] flex flex-col md:flex-row md:items-center justify-between gap-3">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Journaux internes ({logsMeta.total})
                </h2>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <div className="relative flex-1 sm:w-64">
                    <Search
                      size={13}
                      aria-hidden="true"
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-subtle)]"
                    />
                    <input
                      type="search"
                      aria-label="Rechercher dans les logs internes"
                      value={logsSearch}
                      onChange={(e) => setLogsSearch(e.target.value)}
                      placeholder="Destinataire, titre, étiquette..."
                      className="w-full pl-8 pr-3 py-1.5 rounded-lg text-xs border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--foreground)] focus:outline-none focus:border-[var(--accent)]"
                    />
                  </div>

                  <select
                    aria-label="Filtrer les logs par catégorie"
                    value={logsCategoryFilter}
                    onChange={(e) => {
                      setLogsCategoryFilter(e.target.value);
                      setLogsPage(1);
                    }}
                    className="px-2.5 py-1.5 rounded-lg text-xs border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--foreground)] focus:outline-none focus:border-[var(--accent)] cursor-pointer"
                  >
                    {CATEGORY_FILTER_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>

                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      loadInternalLogs(logsPage, logsCategoryFilter, logsSearchDebounced)
                    }
                    disabled={isLoadingLogs}
                  >
                    Actualiser
                  </Button>
                </div>
              </div>

              {isLoadingLogs ? (
                <div className="py-14 flex items-center justify-center gap-2 text-xs text-[var(--text-muted)]">
                  <Loader2 size={16} className="animate-spin text-[var(--accent)]" />
                  <span>Chargement des journaux internes...</span>
                </div>
              ) : logsError ? (
                <div className="py-12 px-4 text-center space-y-2">
                  <p className="text-xs text-red-600 dark:text-red-400">{logsError}</p>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      loadInternalLogs(logsPage, logsCategoryFilter, logsSearchDebounced)
                    }
                  >
                    Réessayer
                  </Button>
                </div>
              ) : internalLogs.length === 0 ? (
                <div className="py-14 px-4 text-center text-xs text-[var(--text-muted)]">
                  Aucune notification interne enregistrée pour ces critères.
                </div>
              ) : (
                <>
                  {/* Vue mobile (< md) */}
                  <div className="divide-y divide-[var(--card-border)] md:hidden">
                    {internalLogs.map((item) => {
                      const catObj = getCategoryMeta(item.category);
                      const recipient = getRecipientLabel(item);
                      return (
                        <div key={item.id} className="p-4 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-semibold text-[var(--foreground)]">
                              {recipient.primary}
                            </span>
                            <span className="text-[10px] font-mono text-[var(--text-muted)]">
                              {item.isRead ? 'Lu' : 'Non lu'}
                            </span>
                          </div>
                          <div className="text-xs font-medium text-[var(--foreground)]">
                            {item.titleFr || item.titleMg}
                          </div>
                          <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                            <span>
                              {catObj.shortLabel}
                              {item.badgeText ? ` · ${item.badgeText}` : ''}
                            </span>
                            <button
                              type="button"
                              onClick={() => setSelectedLogDetail(item)}
                              className="font-medium text-[var(--accent-text)] hover:underline cursor-pointer"
                            >
                              Détail
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Tableau tablette & bureau (md+) */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-[var(--card-border)] bg-[var(--input-bg)] text-[var(--text-muted)] font-semibold text-[11px]">
                          <th className="px-4 py-2.5">Date</th>
                          <th className="px-4 py-2.5">Destinataire</th>
                          <th className="px-4 py-2.5">Catégorie</th>
                          <th className="px-4 py-2.5">Notification</th>
                          <th className="px-4 py-2.5">État</th>
                          <th className="px-4 py-2.5 text-right">Détail</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--card-border)]">
                        {internalLogs.map((item) => {
                          const catObj = getCategoryMeta(item.category);
                          const recipient = getRecipientLabel(item);
                          return (
                            <tr
                              key={item.id}
                              className="hover:bg-[var(--card-hover)] transition-colors"
                            >
                              <td className="px-4 py-3 whitespace-nowrap align-top text-[11px] text-[var(--text-muted)]">
                                {formatDateTime(item.createdAt)}
                              </td>
                              <td className="px-4 py-3 align-top max-w-[180px]">
                                <div className="font-medium text-[var(--foreground)] truncate">
                                  {recipient.primary}
                                </div>
                                {recipient.secondary && (
                                  <div className="text-[11px] font-mono text-[var(--text-muted)] truncate">
                                    {recipient.secondary}
                                  </div>
                                )}
                              </td>
                              <td className="px-4 py-3 whitespace-nowrap align-top">
                                <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold border border-[var(--card-border)] bg-[var(--input-bg)] text-[var(--foreground)]">
                                  {catObj.shortLabel}
                                </span>
                                {item.badgeText && (
                                  <span className="ml-1.5 text-[10px] font-mono text-[var(--text-muted)]">
                                    {item.badgeText}
                                  </span>
                                )}
                              </td>
                              <td className="px-4 py-3 max-w-md">
                                <div className="font-medium text-[var(--foreground)] truncate">
                                  {item.titleFr || item.titleMg}
                                </div>
                                <p className="text-[11px] text-[var(--text-muted)] line-clamp-1 mt-0.5">
                                  {item.messageFr || item.messageMg}
                                </p>
                              </td>
                              <td className="px-4 py-3 whitespace-nowrap align-top">
                                <span
                                  className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${
                                    item.isRead
                                      ? 'bg-[var(--input-bg)] text-[var(--text-muted)] border-[var(--card-border)]'
                                      : 'bg-[var(--accent-light)] text-[var(--accent-text)] border-[var(--accent-border)]'
                                  }`}
                                >
                                  {item.isRead ? 'Lu' : 'Non lu'}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-right align-top whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => setSelectedLogDetail(item)}
                                  className="px-2 py-1 rounded text-[11px] font-medium text-[var(--accent-text)] hover:bg-[var(--accent-light)] transition cursor-pointer"
                                >
                                  Inspecter
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  <div className="px-4 pb-4">
                    <Pagination
                      currentPage={logsMeta.page}
                      totalPages={logsMeta.totalPages}
                      totalCount={logsMeta.total}
                      pageSize={logsMeta.limit}
                      onPageChange={setLogsPage}
                      isLoading={isLoadingLogs}
                      itemLabel="journaux"
                    />
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* ── ONGLET 3 : CATALOGUE & RÈGLES DES NOTIFICATIONS DE L'APP ───────── */}
        {activeTab === 'catalog' && (
          <div
            id="panel-catalog-notifications"
            role="tabpanel"
            aria-labelledby="tab-catalog-notifications"
            className="space-y-4"
          >
            {/* Métriques synthétiques du catalogue */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="p-4 rounded-xl border border-[var(--card-border)] bg-[var(--card)]">
                <div className="text-[11px] text-[var(--text-muted)]">Modèles recensés</div>
                <div className="text-lg font-semibold font-mono text-[var(--foreground)] mt-0.5">
                  {catalogSummary.total}
                </div>
              </div>

              <div className="p-4 rounded-xl border border-[var(--card-border)] bg-[var(--card)]">
                <div className="text-[11px] text-[var(--text-muted)]">Actifs / En pause</div>
                <div className="text-lg font-semibold font-mono text-[var(--foreground)] mt-0.5">
                  {catalogSummary.enabledCount}
                  <span className="text-xs font-normal text-[var(--text-muted)]">
                    {' '}/ {catalogSummary.disabledCount}
                  </span>
                </div>
              </div>

              <div className="p-4 rounded-xl border border-[var(--card-border)] bg-[var(--card)]">
                <div className="text-[11px] text-[var(--text-muted)]">Personnalisés en admin</div>
                <div className="text-lg font-semibold font-mono text-[var(--accent-text)] mt-0.5">
                  {catalogSummary.customizedCount}
                </div>
              </div>

              <div className="p-4 rounded-xl border border-[var(--card-border)] bg-[var(--card)]">
                <div className="text-[11px] text-[var(--text-muted)]">Répartition déclencheurs</div>
                <div className="text-xs font-mono text-[var(--foreground)] mt-1">
                  {catalogSummary.byTriggerType.EVENT} Évén. · {catalogSummary.byTriggerType.CRON} Cron · {catalogSummary.byTriggerType.SMART_LOCAL} Mobile
                </div>
              </div>
            </div>

            {/* Tableau / Cartes du catalogue */}
            <div className="rounded-xl border border-[var(--card-border)] bg-[var(--card)] overflow-hidden">
              <div className="px-4 py-3 border-b border-[var(--card-border)] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Liste des notifications ({filteredCatalogItems.length})
                </h2>

                <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2">
                  <div className="relative flex-1 sm:w-56">
                    <Search
                      size={13}
                      aria-hidden="true"
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-subtle)]"
                    />
                    <input
                      type="search"
                      aria-label="Rechercher un modèle de notification"
                      value={catalogSearch}
                      onChange={(e) => setCatalogSearch(e.target.value)}
                      placeholder="Nom, clé, texte FR/MG..."
                      className="w-full pl-8 pr-3 py-1.5 rounded-lg text-xs border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--foreground)] focus:outline-none focus:border-[var(--accent)]"
                    />
                  </div>

                  <select
                    aria-label="Filtrer par catégorie"
                    value={catalogCategoryFilter}
                    onChange={(e) => setCatalogCategoryFilter(e.target.value)}
                    className="px-2.5 py-1.5 rounded-lg text-xs border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--foreground)] focus:outline-none focus:border-[var(--accent)] cursor-pointer"
                  >
                    {CATEGORY_FILTER_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label="Filtrer par déclencheur"
                    value={catalogTriggerFilter}
                    onChange={(e) => setCatalogTriggerFilter(e.target.value)}
                    className="px-2.5 py-1.5 rounded-lg text-xs border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--foreground)] focus:outline-none focus:border-[var(--accent)] cursor-pointer"
                  >
                    <option value="ALL">Tous déclencheurs</option>
                    <option value="EVENT">Événements temps réel</option>
                    <option value="CRON">Planifiés (Cron serveur)</option>
                    <option value="SMART_LOCAL">Rappels mobiles</option>
                  </select>

                  <select
                    aria-label="Filtrer par état"
                    value={catalogStatusFilter}
                    onChange={(e) => setCatalogStatusFilter(e.target.value)}
                    className="px-2.5 py-1.5 rounded-lg text-xs border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--foreground)] focus:outline-none focus:border-[var(--accent)] cursor-pointer"
                  >
                    <option value="ALL">Tous états</option>
                    <option value="ENABLED">Actives</option>
                    <option value="DISABLED">Désactivées</option>
                  </select>

                  <Button
                    variant="outline"
                    size="sm"
                    onClick={loadNotificationCatalog}
                    disabled={isLoadingCatalog}
                  >
                    Actualiser
                  </Button>
                </div>
              </div>

              {isLoadingCatalog ? (
                <div className="py-14 flex items-center justify-center gap-2 text-xs text-[var(--text-muted)]">
                  <Loader2 size={16} className="animate-spin text-[var(--accent)]" />
                  <span>Chargement du catalogue des notifications...</span>
                </div>
              ) : catalogError ? (
                <div className="py-12 px-4 text-center space-y-2">
                  <p className="text-xs text-red-600 dark:text-red-400">{catalogError}</p>
                  <Button variant="outline" size="sm" onClick={loadNotificationCatalog}>
                    Réessayer
                  </Button>
                </div>
              ) : filteredCatalogItems.length === 0 ? (
                <div className="py-14 px-4 text-center text-xs text-[var(--text-muted)]">
                  Aucun modèle de notification ne correspond à ces critères.
                </div>
              ) : (
                <>
                  {/* Vue mobile (< md) */}
                  <div className="divide-y divide-[var(--card-border)] md:hidden">
                    {filteredCatalogItems.map((item) => {
                      const catObj = getCategoryMeta(item.category);
                      return (
                        <div key={item.key} className="p-4 space-y-2.5">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="text-xs font-semibold text-[var(--foreground)]">
                                {item.name}
                              </div>
                              <div className="text-[10px] font-mono text-[var(--text-subtle)]">
                                {item.key} · {catObj.shortLabel}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleToggleCatalogEnabled(item)}
                              disabled={togglingKey === item.key}
                              className={`px-2 py-0.5 rounded text-[10px] font-semibold border cursor-pointer ${
                                item.enabled
                                  ? 'bg-[var(--accent-light)] text-[var(--accent-text)] border-[var(--accent-border)]'
                                  : 'bg-[var(--input-bg)] text-[var(--text-muted)] border-[var(--card-border)]'
                              }`}
                            >
                              {item.enabled ? 'Actif' : 'Désactivé'}
                            </button>
                          </div>

                          <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                            {item.description}
                          </p>

                          <div className="p-2.5 rounded-lg border border-[var(--card-border)] bg-[var(--input-bg)] space-y-1">
                            <div className="text-[11px] font-medium text-[var(--foreground)]">
                              {item.titleFr}
                            </div>
                            <div className="text-[11px] text-[var(--text-muted)] line-clamp-2">
                              {item.messageFr}
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-1">
                            <span className="text-[10px] text-[var(--text-muted)]">
                              {TRIGGER_LABELS[item.triggerType]} · {item.triggerLabel}
                            </span>
                            <div className="flex items-center gap-3">
                              <button
                                type="button"
                                onClick={() => handleTestCatalogPush(item)}
                                disabled={testingKey === item.key}
                                className="text-xs font-medium text-[var(--text-muted)] hover:text-[var(--foreground)] cursor-pointer"
                              >
                                {testingKey === item.key ? 'Envoi...' : 'Tester'}
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditTemplateModal(item)}
                                className="text-xs font-medium text-[var(--accent-text)] hover:underline cursor-pointer"
                              >
                                Modifier
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Tableau tablette & bureau (md+) */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-[var(--card-border)] bg-[var(--input-bg)] text-[var(--text-muted)] font-semibold text-[11px]">
                          <th className="px-4 py-2.5">Notification &amp; Déclencheur</th>
                          <th className="px-4 py-2.5">Contenu FR / MG</th>
                          <th className="px-4 py-2.5">Canaux &amp; Cible</th>
                          <th className="px-4 py-2.5">État</th>
                          <th className="px-4 py-2.5 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--card-border)]">
                        {filteredCatalogItems.map((item) => {
                          const catObj = getCategoryMeta(item.category);
                          return (
                            <tr
                              key={item.key}
                              className="hover:bg-[var(--card-hover)] transition-colors"
                            >
                              <td className="px-4 py-3 align-top max-w-[260px]">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="font-semibold text-[var(--foreground)]">
                                    {item.name}
                                  </span>
                                  {item.isCustomized && (
                                    <span className="px-1.5 py-0.5 rounded text-[9px] font-semibold bg-[var(--accent-light)] text-[var(--accent-text)] border border-[var(--accent-border)]">
                                      Modifié
                                    </span>
                                  )}
                                </div>
                                <div className="text-[10px] font-mono text-[var(--text-subtle)] mt-0.5">
                                  {item.key}
                                </div>
                                <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                                  <span className="px-1.5 py-0.5 rounded text-[10px] border border-[var(--card-border)] bg-[var(--input-bg)] text-[var(--foreground)]">
                                    {catObj.shortLabel}
                                  </span>
                                  <span className="text-[11px] text-[var(--text-muted)]">
                                    {item.triggerLabel}
                                  </span>
                                </div>
                              </td>

                              <td className="px-4 py-3 align-top max-w-md">
                                <div className="font-medium text-[var(--foreground)]">
                                  {item.titleFr}
                                </div>
                                <p className="text-[11px] text-[var(--text-muted)] line-clamp-2 mt-0.5">
                                  {item.messageFr}
                                </p>
                                <div className="text-[11px] text-[var(--text-subtle)] mt-1 line-clamp-1">
                                  MG : {item.titleMg}
                                </div>
                              </td>

                              <td className="px-4 py-3 align-top whitespace-nowrap">
                                <div className="flex items-center gap-1 flex-wrap">
                                  {item.channels.push && (
                                    <span className="px-1.5 py-0.5 rounded text-[10px] font-medium border border-[var(--card-border)] bg-[var(--input-bg)] text-[var(--foreground)]">
                                      Push
                                    </span>
                                  )}
                                  {item.channels.inApp && (
                                    <span className="px-1.5 py-0.5 rounded text-[10px] font-medium border border-[var(--card-border)] bg-[var(--input-bg)] text-[var(--foreground)]">
                                      In-App
                                    </span>
                                  )}
                                  {item.channels.email && (
                                    <span className="px-1.5 py-0.5 rounded text-[10px] font-medium border border-[var(--card-border)] bg-[var(--input-bg)] text-[var(--foreground)]">
                                      E-mail
                                    </span>
                                  )}
                                </div>
                                <div className="text-[10px] font-mono text-[var(--text-muted)] mt-1.5 truncate max-w-[190px]">
                                  {item.targetRoute}
                                </div>
                              </td>

                              <td className="px-4 py-3 align-top whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => handleToggleCatalogEnabled(item)}
                                  disabled={togglingKey === item.key}
                                  aria-pressed={item.enabled}
                                  className={`px-2.5 py-1 rounded text-[10px] font-semibold border transition cursor-pointer ${
                                    item.enabled
                                      ? 'bg-[var(--accent-light)] text-[var(--accent-text)] border-[var(--accent-border)]'
                                      : 'bg-[var(--input-bg)] text-[var(--text-muted)] border-[var(--card-border)]'
                                  }`}
                                >
                                  {togglingKey === item.key
                                    ? '...'
                                    : item.enabled
                                      ? 'Actif'
                                      : 'Désactivé'}
                                </button>
                              </td>

                              <td className="px-4 py-3 text-right align-top whitespace-nowrap space-x-1">
                                <button
                                  type="button"
                                  onClick={() => handleTestCatalogPush(item)}
                                  disabled={testingKey === item.key}
                                  className="px-2 py-1 rounded text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--foreground)] hover:bg-[var(--input-bg)] transition cursor-pointer"
                                >
                                  {testingKey === item.key ? 'Envoi...' : 'Tester'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openEditTemplateModal(item)}
                                  className="px-2 py-1 rounded text-[11px] font-medium text-[var(--accent-text)] hover:bg-[var(--accent-light)] transition cursor-pointer"
                                >
                                  Modifier
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>

      {/* ── MODALE : ÉDITION D'UN MODÈLE DU CATALOGUE ────────────────────────── */}
      <Modal
        isOpen={editingTemplate !== null}
        onClose={() => setEditingTemplate(null)}
        title={editingTemplate ? `Modifier : ${editingTemplate.name}` : 'Modifier la notification'}
        subtitle={
          editingTemplate
            ? `${editingTemplate.key} · ${TRIGGER_LABELS[editingTemplate.triggerType]}`
            : undefined
        }
        maxWidth="xl"
      >
        {editingTemplate && (
          <form onSubmit={handleSaveTemplate} className="space-y-3.5">
            <div className="p-3 rounded-lg border border-[var(--card-border)] bg-[var(--input-bg)] space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-[var(--foreground)]">
                  {editingTemplate.description}
                </span>
                {editingTemplate.key !== 'SECURITY_PASSWORD_CHANGED' && (
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-[var(--foreground)] cursor-pointer shrink-0">
                    <input
                      type="checkbox"
                      checked={editForm.enabled}
                      onChange={(e) =>
                        setEditForm((prev) => ({ ...prev, enabled: e.target.checked }))
                      }
                      className="rounded border-[var(--input-border)] accent-[var(--accent)]"
                    />
                    <span>Active</span>
                  </label>
                )}
              </div>
              {editingTemplate.variables && editingTemplate.variables.length > 0 && (
                <div className="text-[10px] font-mono text-[var(--text-muted)]">
                  Variables dynamiques :{' '}
                  {editingTemplate.variables.map((v) => `{{${v}}}`).join(' · ')}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label="Titre malgache *"
                value={editForm.titleMg}
                onChange={(e) =>
                  setEditForm((prev) => ({ ...prev, titleMg: e.target.value }))
                }
                required
              />
              <Input
                label="Titre français"
                value={editForm.titleFr}
                onChange={(e) =>
                  setEditForm((prev) => ({ ...prev, titleFr: e.target.value }))
                }
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Textarea
                label="Message malgache *"
                value={editForm.messageMg}
                onChange={(e) =>
                  setEditForm((prev) => ({ ...prev, messageMg: e.target.value }))
                }
                rows={3}
                required
              />
              <Textarea
                label="Message français"
                value={editForm.messageFr}
                onChange={(e) =>
                  setEditForm((prev) => ({ ...prev, messageFr: e.target.value }))
                }
                rows={3}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label="Route cible (deep link)"
                value={editForm.targetRoute}
                onChange={(e) =>
                  setEditForm((prev) => ({ ...prev, targetRoute: e.target.value }))
                }
              />
              <Input
                label="Étiquette de la notification"
                value={editForm.badgeText}
                onChange={(e) =>
                  setEditForm((prev) => ({ ...prev, badgeText: e.target.value }))
                }
              />
            </div>

            <div className="pt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--card-border)]">
              <Button
                variant="outline"
                size="sm"
                type="button"
                onClick={handleResetTemplate}
                disabled={isSavingTemplate || !editingTemplate.isCustomized}
              >
                Réinitialiser par défaut
              </Button>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  type="button"
                  onClick={() => setEditingTemplate(null)}
                >
                  Annuler
                </Button>
                <Button variant="primary" size="sm" type="submit" isLoading={isSavingTemplate}>
                  Enregistrer
                </Button>
              </div>
            </div>
          </form>
        )}
      </Modal>

      {/* ── MODALE : DÉTAIL D'UN LOG INTERNE ───────────────────────────────── */}
      <Modal
        isOpen={selectedLogDetail !== null}
        onClose={() => setSelectedLogDetail(null)}
        title="Détail de la notification interne"
        subtitle={selectedLogDetail ? formatDateTime(selectedLogDetail.createdAt) : undefined}
        maxWidth="lg"
        footer={
          <Button variant="outline" size="sm" onClick={() => setSelectedLogDetail(null)}>
            Fermer
          </Button>
        }
      >
        {selectedLogDetail && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-lg border border-[var(--card-border)] bg-[var(--input-bg)]">
              <div>
                <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                  Destinataire
                </div>
                <div className="font-semibold text-[var(--foreground)] mt-0.5">
                  {getRecipientLabel(selectedLogDetail).primary}
                </div>
                {getRecipientLabel(selectedLogDetail).secondary && (
                  <div className="text-[11px] font-mono text-[var(--text-muted)]">
                    {getRecipientLabel(selectedLogDetail).secondary}
                  </div>
                )}
              </div>
              <div>
                <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                  Métadonnées
                </div>
                <div className="text-xs text-[var(--foreground)] mt-0.5">
                  {getCategoryMeta(selectedLogDetail.category).label} ·{' '}
                  {selectedLogDetail.isRead ? 'Lu' : 'Non lu'}
                </div>
                {selectedLogDetail.targetRoute && (
                  <div className="text-[11px] font-mono text-[var(--text-muted)] truncate">
                    Route : {selectedLogDetail.targetRoute}
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-2">
              <div>
                <div className="text-[11px] font-semibold text-[var(--text-muted)]">Malagasy</div>
                <div className="text-xs font-semibold text-[var(--foreground)] mt-0.5">
                  {selectedLogDetail.titleMg}
                </div>
                <p className="text-xs text-[var(--text-muted)] mt-1 leading-relaxed">
                  {selectedLogDetail.messageMg}
                </p>
              </div>

              {(selectedLogDetail.titleFr || selectedLogDetail.messageFr) && (
                <div className="pt-2 border-t border-[var(--card-border)]">
                  <div className="text-[11px] font-semibold text-[var(--text-muted)]">Français</div>
                  {selectedLogDetail.titleFr && (
                    <div className="text-xs font-semibold text-[var(--foreground)] mt-0.5">
                      {selectedLogDetail.titleFr}
                    </div>
                  )}
                  {selectedLogDetail.messageFr && (
                    <p className="text-xs text-[var(--text-muted)] mt-1 leading-relaxed">
                      {selectedLogDetail.messageFr}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* ── MODALE : CONFIRMATION SUPPRESSION DIFFUSION MANUELLE ───────────── */}
      <ConfirmModal
        isOpen={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="Supprimer cette diffusion ?"
        description={
          deleteTarget
            ? `La notification « ${deleteTarget.titleFr || deleteTarget.titleMg} » sera retirée de l’historique et du flux mobile.`
            : ''
        }
        confirmText="Supprimer"
        variant="danger"
        isLoading={isDeleting}
      />

      {/* ── MODALE : MISE À JOUR PLAY STORE ────────────────────────────────── */}
      <Modal
        isOpen={isUpdateModalOpen}
        onClose={() => setIsUpdateModalOpen(false)}
        title="Alerte mise à jour Play Store"
        subtitle="Diffusion manuelle avec redirection directe vers Google Play"
        maxWidth="xl"
      >
        <form onSubmit={handleSubmitPlayStoreUpdate} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Version *"
              value={updateVersion}
              onChange={(e) => {
                setUpdateVersion(e.target.value);
                setUpdateBadgeText(`Mise à jour ${e.target.value}`);
              }}
              placeholder="v0.0.8"
              required
            />
            <Select
              label="Type de mise à jour"
              value={updateType}
              onChange={(e) => setUpdateType(e.target.value as 'features' | 'fixes' | 'major')}
              options={[
                { label: 'Nouveautés', value: 'features' },
                { label: 'Correctifs', value: 'fixes' },
                { label: 'Majeure', value: 'major' },
              ]}
            />
          </div>

          <Input
            label="Lien Google Play Store *"
            value={updatePlayStoreUrl}
            onChange={(e) => setUpdatePlayStoreUrl(e.target.value)}
            required
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Titre malgache *"
              value={updateTitleMg}
              onChange={(e) => setUpdateTitleMg(e.target.value)}
              required
            />
            <Input
              label="Titre français"
              value={updateTitleFr}
              onChange={(e) => setUpdateTitleFr(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Textarea
              label="Message malgache *"
              value={updateMessageMg}
              onChange={(e) => setUpdateMessageMg(e.target.value)}
              rows={2}
              required
            />
            <Textarea
              label="Message français"
              value={updateMessageFr}
              onChange={(e) => setUpdateMessageFr(e.target.value)}
              rows={2}
            />
          </div>

          <div className="pt-3 flex items-center justify-end gap-2 border-t border-[var(--card-border)]">
            <Button
              variant="outline"
              size="sm"
              type="button"
              onClick={() => setIsUpdateModalOpen(false)}
            >
              Annuler
            </Button>
            <Button variant="primary" size="sm" type="submit" isLoading={isSubmitting}>
              Diffuser sur Play Store
            </Button>
          </div>
        </form>
      </Modal>

      {/* ── MODALE : NOUVELLE DIFFUSION MANUELLE ───────────────────────────── */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Diffuser une notification manuelle"
        subtitle="Annonce envoyée à tous les utilisateurs et enregistrée dans l’historique"
        maxWidth="xl"
      >
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <span className="text-[11px] font-semibold text-[var(--foreground)] mb-1.5 block">
              Modèles prêts à l&apos;emploi
            </span>
            <div className="flex flex-wrap gap-1.5">
              {CULTURAL_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleApplyPreset(p)}
                  className="px-2.5 py-1 rounded-md border border-[var(--card-border)] bg-[var(--input-bg)] hover:bg-[var(--card-hover)] text-[11px] font-medium text-[var(--foreground)] transition cursor-pointer"
                >
                  {p.name}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="text-[11px] font-semibold text-[var(--foreground)] mb-1.5 block">
              Catégorie
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {CATEGORIES.map((c) => {
                const isSelected = category === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setCategory(c.id)}
                    className={`px-3 py-2 rounded-lg border text-xs text-left transition cursor-pointer ${
                      isSelected
                        ? 'border-[var(--accent)] bg-[var(--accent-light)] text-[var(--accent-text)] font-semibold'
                        : 'border-[var(--card-border)] bg-[var(--input-bg)] text-[var(--text-muted)] hover:text-[var(--foreground)]'
                    }`}
                  >
                    {c.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Titre malgache *"
              value={titleMg}
              onChange={(e) => setTitleMg(e.target.value)}
              placeholder="Lohateny..."
              required
            />
            <Input
              label="Titre français"
              value={titleFr}
              onChange={(e) => setTitleFr(e.target.value)}
              placeholder="Titre optionnel..."
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Textarea
              label="Message malgache *"
              value={messageMg}
              onChange={(e) => setMessageMg(e.target.value)}
              placeholder="Hafatra..."
              rows={2}
              required
            />
            <Textarea
              label="Message français"
              value={messageFr}
              onChange={(e) => setMessageFr(e.target.value)}
              placeholder="Message optionnel..."
              rows={2}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select
              label="Redirection interne ou externe"
              value={targetRoute}
              onChange={(e) => setTargetRoute(e.target.value)}
              options={PRESET_ROUTES}
            />
            <Input
              label="Étiquette de la notification (optionnel)"
              value={badgeText}
              onChange={(e) => setBadgeText(e.target.value)}
              placeholder="ex: Ohabolana, Fanamby..."
            />
          </div>

          <div className="pt-3 flex items-center justify-end gap-2 border-t border-[var(--card-border)]">
            <Button variant="outline" size="sm" type="button" onClick={() => setIsModalOpen(false)}>
              Annuler
            </Button>
            <Button variant="primary" size="sm" type="submit" isLoading={isSubmitting}>
              Diffuser maintenant
            </Button>
          </div>
        </form>
      </Modal>
    </AdminShell>
  );
}
