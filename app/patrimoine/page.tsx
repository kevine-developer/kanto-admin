'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  BookOpen,
  Compass,
  Edit3,
  Globe,
  Layers,
  Plus,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { AdminShell } from '@/components/layout/AdminShell';
import { PageHeader } from '@/components/layout/PageHeader';
import {
  Badge,
  Button,
  ConfirmModal,
  EmptyState,
  LoadingState,
  Modal,
  Pagination,
  SearchBar,
  StatCard,
} from '@/components/ui';
import { HeritageEntryModal } from '@/components/patrimoine/HeritageEntryModal';
import { heritageV2Service } from '@/services/heritage-v2.service';
import { useToast } from '@/lib/hooks/useToast';
import {
  EPISTEMIC_LABELS,
  POLE_LABELS,
  type AtlasRegionItem,
  type ContentLocale,
  type HeritageCategoryItem,
  type HeritageEntryAdminItem,
  type HeritageOverviewResponse,
  type HeritagePole,
  type HeritageTranslationStatus,
  type SourceItem,
  type SourceReliabilityTier,
  type SourceType,
} from '@/types/heritage-v2';

type StudioTab = 'entries' | 'sources' | 'categories';

export default function PatrimoineAdminPage() {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<StudioTab>('entries');
  const [isLoading, setIsLoading] = useState(true);

  const [overview, setOverview] = useState<HeritageOverviewResponse | null>(null);
  const [entries, setEntries] = useState<HeritageEntryAdminItem[]>([]);
  const [totalEntries, setTotalEntries] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [sources, setSources] = useState<SourceItem[]>([]);
  const [regions, setRegions] = useState<AtlasRegionItem[]>([]);

  // Filtres Fiches
  const [poleFilter, setPoleFilter] = useState<HeritagePole | ''>('');
  const [epistemicFilter, setEpistemicFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);

  // Modales
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [isEntryModalOpen, setIsEntryModalOpen] = useState(false);
  const [deletingEntry, setDeletingEntry] =
    useState<HeritageEntryAdminItem | null>(null);

  // Modale Source
  const [isSourceModalOpen, setIsSourceModalOpen] = useState(false);
  const [sourceDraft, setSourceDraft] = useState({
    id: '',
    code: '',
    title: '',
    authorOrOrg: '',
    publicationYear: '',
    sourceType: 'ACADEMIC_PAPER' as SourceType,
    reliabilityTier: 'ACADEMIC_VERIFIED' as SourceReliabilityTier,
    url: '',
    notes: '',
  });

  const loadBaseData = useCallback(async () => {
    try {
      const [ov, srcList, regPayload] = await Promise.all([
        heritageV2Service.getOverview(),
        heritageV2Service.getSources(),
        heritageV2Service.getRegions(),
      ]);
      setOverview(ov);
      setSources(srcList);
      setRegions(regPayload.regions || []);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Erreur chargement référentiels',
      );
    }
  }, [toast]);

  const loadEntries = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await heritageV2Service.getEntries({
        pole: poleFilter,
        epistemicStatus: epistemicFilter || undefined,
        q: searchQuery || undefined,
        page,
        limit: 20,
      });
      setEntries(res.items || []);
      setTotalEntries(res.total || 0);
      setTotalPages(res.totalPages || 1);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Erreur chargement fiches V2',
      );
    } finally {
      setIsLoading(false);
    }
  }, [poleFilter, epistemicFilter, searchQuery, page, toast]);

  useEffect(() => {
    void loadBaseData();
  }, [loadBaseData]);

  useEffect(() => {
    void loadEntries();
  }, [loadEntries]);

  const handleQuickToggleStatus = async (
    entry: HeritageEntryAdminItem,
    locale: ContentLocale,
  ) => {
    const tr = entry.translations.find((t) => t.locale === locale);
    if (!tr) {
      setEditingEntryId(entry.id);
      setIsEntryModalOpen(true);
      toast.info(`Rédigez d'abord la version ${locale} dans l'éditeur.`);
      return;
    }
    const nextStatus: HeritageTranslationStatus =
      tr.status === 'PUBLISHED' ? 'DRAFT' : 'PUBLISHED';
    try {
      await heritageV2Service.setTranslationStatus(entry.id, locale, nextStatus);
      toast.success(
        `${locale} ${nextStatus === 'PUBLISHED' ? 'publié' : 'passé en brouillon'}.`,
      );
      void loadEntries();
      void loadBaseData();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : `Impossible de modifier ${locale}`,
      );
    }
  };

  const handleDeleteEntry = async () => {
    if (!deletingEntry) return;
    try {
      await heritageV2Service.deleteEntry(deletingEntry.id);
      toast.success('Fiche supprimée.');
      setDeletingEntry(null);
      void loadEntries();
      void loadBaseData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erreur suppression');
    }
  };

  const handleSaveSource = async () => {
    if (!sourceDraft.title.trim() || !sourceDraft.authorOrOrg.trim()) {
      toast.warning('Titre et auteur / organisme requis.');
      return;
    }
    try {
      const payload = {
        code: sourceDraft.code.trim() || undefined,
        title: sourceDraft.title.trim(),
        authorOrOrg: sourceDraft.authorOrOrg.trim(),
        publicationYear: sourceDraft.publicationYear
          ? Number(sourceDraft.publicationYear)
          : undefined,
        sourceType: sourceDraft.sourceType,
        reliabilityTier: sourceDraft.reliabilityTier,
        url: sourceDraft.url.trim() || undefined,
        notes: sourceDraft.notes.trim() || undefined,
      };
      if (sourceDraft.id) {
        await heritageV2Service.updateSource(sourceDraft.id, payload);
        toast.success('Source mise à jour.');
      } else {
        await heritageV2Service.createSource(payload);
        toast.success('Nouvelle source enregistrée.');
      }
      setIsSourceModalOpen(false);
      void loadBaseData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erreur enregistrement source');
    }
  };

  const openNewSourceModal = () => {
    setSourceDraft({
      id: '',
      code: '',
      title: '',
      authorOrOrg: '',
      publicationYear: '',
      sourceType: 'ACADEMIC_PAPER',
      reliabilityTier: 'ACADEMIC_VERIFIED',
      url: '',
      notes: '',
    });
    setIsSourceModalOpen(true);
  };

  const openEditSourceModal = (s: SourceItem) => {
    setSourceDraft({
      id: s.id,
      code: s.code || '',
      title: s.title,
      authorOrOrg: s.authorOrOrg,
      publicationYear: s.publicationYear ? String(s.publicationYear) : '',
      sourceType: s.sourceType,
      reliabilityTier: s.reliabilityTier,
      url: s.url || '',
      notes: s.notes || '',
    });
    setIsSourceModalOpen(true);
  };

  const inputCls =
    'w-full px-3 py-2 text-sm rounded-xl bg-[var(--input-bg)] border border-[var(--input-border)] text-[var(--foreground)]';

  return (
    <AdminShell>
      <div className="space-y-6">
        <PageHeader
          title="Patrimoine & Atlas Unifié (V2)"
          description="Gestion bilingue indépendante (FR / MG), classification épistémique, 23 régions et sources vérifiables."
          primaryAction={
            activeTab === 'sources'
              ? {
                  label: 'Ajouter une source',
                  icon: <Plus size={15} />,
                  onClick: openNewSourceModal,
                }
              : {
                  label: 'Nouvelle fiche patrimoniale',
                  icon: <Plus size={15} />,
                  onClick: () => {
                    setEditingEntryId(null);
                    setIsEntryModalOpen(true);
                  },
                }
          }
          actions={
            <Link href="/histoire">
              <Button variant="outline" size="sm" leftIcon={<Layers size={14} />}>
                Tables historiques (V1)
              </Button>
            </Link>
          }
        />

        {/* KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            title="Fiches patrimoniales"
            value={overview?.stats.entriesCount ?? '—'}
            subtitle={`${overview?.stats.categoriesCount ?? 0} catégories sur 5 pôles`}
            icon={Globe}
          />
          <StatCard
            title="Publiées Français (FR)"
            value={overview?.stats.publishedFr ?? '—'}
            subtitle="Publication indépendante FR"
            icon={ShieldCheck}
            variant="info"
          />
          <StatCard
            title="Publiées Malagasy (MG)"
            value={overview?.stats.publishedMg ?? '—'}
            subtitle="Publication indépendante MG"
            icon={ShieldCheck}
            variant="success"
          />
          <StatCard
            title="Sources vérifiables"
            value={overview?.stats.sourcesCount ?? '—'}
            subtitle={`${regions.length} régions configurées`}
            icon={BookOpen}
            variant="warning"
          />
        </div>

        {/* Navigation par onglets */}
        <div className="flex flex-wrap gap-2 border-b border-[var(--card-border)] pb-3">
          {(
            [
              { id: 'entries', label: 'Fiches des 5 Pôles' },
              { id: 'sources', label: `Sources & Bibliographie (${sources.length})` },
              {
                id: 'categories',
                label: `Catégories (${overview?.categories.length ?? 0})`,
              },
            ] as { id: StudioTab; label: string }[]
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === t.id
                  ? 'bg-[var(--accent)] text-white'
                  : 'bg-[var(--card)] border border-[var(--card-border)] text-[var(--text-muted)] hover:text-[var(--foreground)]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {activeTab === 'entries' && (
          <div className="space-y-4">
            <SearchBar
              value={searchQuery}
              onChange={(val) => {
                setSearchQuery(val);
                setPage(1);
              }}
              placeholder="Rechercher par titre, slug ou sujet..."
              totalCount={totalEntries}
              filters={
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={poleFilter}
                    onChange={(e) => {
                      setPoleFilter(e.target.value as HeritagePole | '');
                      setPage(1);
                    }}
                    className="px-3 py-1.5 text-xs rounded-lg bg-[var(--input-bg)] border border-[var(--input-border)] text-[var(--foreground)]"
                  >
                    <option value="">Tous les 5 Pôles</option>
                    {Object.entries(POLE_LABELS).map(([k, lbl]) => (
                      <option key={k} value={k}>
                        {lbl}
                      </option>
                    ))}
                  </select>

                  <select
                    value={epistemicFilter}
                    onChange={(e) => {
                      setEpistemicFilter(e.target.value);
                      setPage(1);
                    }}
                    className="px-3 py-1.5 text-xs rounded-lg bg-[var(--input-bg)] border border-[var(--input-border)] text-[var(--foreground)]"
                  >
                    <option value="">Tous statuts épistémiques</option>
                    {Object.entries(EPISTEMIC_LABELS).map(([k, meta]) => (
                      <option key={k} value={k}>
                        {meta.label}
                      </option>
                    ))}
                  </select>
                </div>
              }
            />

            {isLoading ? (
              <LoadingState message="Chargement des fiches du patrimoine..." />
            ) : entries.length === 0 ? (
              <EmptyState
                title="Aucune fiche trouvée"
                description="Modifiez vos filtres ou créez une nouvelle fiche documentaire."
              />
            ) : (
              <div className="rounded-xl border border-[var(--card-border)] bg-[var(--card)] overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[var(--card-border)] text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                        <th className="py-3 px-4">Fiche &amp; Catégorie</th>
                        <th className="py-3 px-3">Statut épistémique</th>
                        <th className="py-3 px-3">Français (FR)</th>
                        <th className="py-3 px-3">Malagasy (MG)</th>
                        <th className="py-3 px-3">Sources / Quiz</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--card-border)] text-sm">
                      {entries.map((entry) => {
                        const fr = entry.translations.find((t) => t.locale === 'FR');
                        const mg = entry.translations.find((t) => t.locale === 'MG');
                        const epMeta = EPISTEMIC_LABELS[entry.epistemicStatus];
                        const quizCount =
                          (entry._count?.civicQuestions || 0) +
                          (entry._count?.trueFalseQuestions || 0) +
                          (entry._count?.riddleQuestions || 0);

                        return (
                          <tr
                            key={entry.id}
                            className="hover:bg-[var(--card-hover)] transition-colors"
                          >
                            <td className="py-3 px-4 max-w-xs">
                              <div className="font-semibold text-[var(--foreground)] truncate">
                                {fr?.title || mg?.title || entry.slug}
                              </div>
                              <div className="text-xs text-[var(--text-muted)] truncate">
                                {entry.category?.titleFr}
                                {entry.displayPeriod ? ` · ${entry.displayPeriod}` : ''}
                              </div>
                            </td>
                            <td className="py-3 px-3">
                              <Badge variant={epMeta.variant} size="sm">
                                {epMeta.label}
                              </Badge>
                            </td>
                            <td className="py-3 px-3">
                              <button
                                type="button"
                                onClick={() => handleQuickToggleStatus(entry, 'FR')}
                                className="cursor-pointer"
                                title="Cliquer pour publier/dépublier la version FR seule"
                              >
                                <Badge
                                  variant={
                                    fr?.status === 'PUBLISHED' ? 'accent' : 'warning'
                                  }
                                  size="sm"
                                >
                                  {fr ? `FR: ${fr.status}` : 'FR: MANQUANT'}
                                </Badge>
                              </button>
                            </td>
                            <td className="py-3 px-3">
                              <button
                                type="button"
                                onClick={() => handleQuickToggleStatus(entry, 'MG')}
                                className="cursor-pointer"
                                title="Cliquer pour publier/dépublier la version MG seule"
                              >
                                <Badge
                                  variant={
                                    mg?.status === 'PUBLISHED' ? 'accent' : 'warning'
                                  }
                                  size="sm"
                                >
                                  {mg ? `MG: ${mg.status}` : 'MG: MANQUANT'}
                                </Badge>
                              </button>
                            </td>
                            <td className="py-3 px-3 text-xs text-[var(--text-muted)]">
                              <div>{entry.sources.length} source(s)</div>
                              <div>{quizCount} quiz lié(s)</div>
                            </td>
                            <td className="py-3 px-4 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <Link
                                  href={`/game-wizard?sourceType=HERITAGE_ENTRY&sourceId=${encodeURIComponent(entry.id)}`}
                                  className="p-1.5 rounded-lg border border-[var(--card-border)] hover:bg-[var(--input-bg)] text-[var(--text-muted)] hover:text-[var(--foreground)]"
                                  title="Créer un Quiz depuis cette fiche"
                                >
                                  <Compass size={14} />
                                </Link>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingEntryId(entry.id);
                                    setIsEntryModalOpen(true);
                                  }}
                                  className="p-1.5 rounded-lg border border-[var(--card-border)] hover:bg-[var(--input-bg)] text-[var(--text-muted)] hover:text-[var(--foreground)] cursor-pointer"
                                  title="Éditer FR / MG & Sources"
                                >
                                  <Edit3 size={14} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeletingEntry(entry)}
                                  className="p-1.5 rounded-lg border border-[var(--card-border)] hover:bg-red-500/10 text-red-500 cursor-pointer"
                                  title="Supprimer"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <div className="p-4">
                  <Pagination
                    currentPage={page}
                    totalPages={totalPages}
                    totalCount={totalEntries}
                    pageSize={20}
                    onPageChange={setPage}
                    itemLabel="fiches"
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'sources' && (
          <div className="rounded-xl border border-[var(--card-border)] bg-[var(--card)] divide-y divide-[var(--card-border)]">
            {sources.map((src) => (
              <div
                key={src.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    {src.code && (
                      <Badge variant="neutral" size="sm">
                        {src.code}
                      </Badge>
                    )}
                    <Badge variant="info" size="sm">
                      {src.reliabilityTier}
                    </Badge>
                    <span className="text-xs text-[var(--text-muted)]">
                      {src._count?.entries ?? 0} fiche(s)
                    </span>
                  </div>
                  <div className="font-semibold text-sm text-[var(--foreground)] mt-1">
                    {src.title}
                  </div>
                  <div className="text-xs text-[var(--text-muted)]">
                    {src.authorOrOrg}
                    {src.publicationYear ? ` (${src.publicationYear})` : ''}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => openEditSourceModal(src)}
                    leftIcon={<Edit3 size={13} />}
                  >
                    Modifier
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'categories' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {(overview?.categories || []).map((cat: HeritageCategoryItem) => (
              <div
                key={cat.id}
                className="p-4 rounded-xl border border-[var(--card-border)] bg-[var(--card)] space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="neutral" size="sm">
                    {POLE_LABELS[cat.pole]}
                  </Badge>
                  <Badge variant="accent" size="sm">
                    {cat.defaultLayout}
                  </Badge>
                </div>
                <div className="font-bold text-sm text-[var(--foreground)]">
                  {cat.titleFr}
                </div>
                <div className="text-xs text-[var(--text-muted)]">{cat.titleMg}</div>
                <div className="text-xs font-medium text-[var(--foreground)] pt-1">
                  {cat._count?.entries ?? 0} fiche(s) rattachée(s)
                </div>
              </div>
            ))}
          </div>
        )}

        <HeritageEntryModal
          isOpen={isEntryModalOpen}
          onClose={() => setIsEntryModalOpen(false)}
          entryId={editingEntryId}
          categories={overview?.categories || []}
          sourcesCatalog={sources}
          regions={regions}
          onSaved={() => {
            void loadEntries();
            void loadBaseData();
          }}
        />

        <ConfirmModal
          isOpen={Boolean(deletingEntry)}
          onClose={() => setDeletingEntry(null)}
          onConfirm={handleDeleteEntry}
          title="Supprimer cette fiche patrimoniale ?"
          description={`La fiche « ${deletingEntry?.slug || ''} » ainsi que ses traductions FR/MG seront définitivement retirées.`}
          confirmText="Supprimer"
        />

        <Modal
          isOpen={isSourceModalOpen}
          onClose={() => setIsSourceModalOpen(false)}
          title={
            sourceDraft.id
              ? 'Modifier la source bibliographique'
              : 'Nouvelle source bibliographique vérifiable'
          }
          footer={
            <div className="flex justify-end gap-2 w-full">
              <Button
                variant="secondary"
                onClick={() => setIsSourceModalOpen(false)}
              >
                Annuler
              </Button>
              <Button onClick={handleSaveSource}>Enregistrer</Button>
            </div>
          }
        >
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1">
                  Code référence (ex: SRC-HIST-10)
                </label>
                <input
                  className={inputCls}
                  value={sourceDraft.code}
                  onChange={(e) =>
                    setSourceDraft((p) => ({ ...p, code: e.target.value }))
                  }
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1">
                  Année de publication
                </label>
                <input
                  type="number"
                  className={inputCls}
                  value={sourceDraft.publicationYear}
                  onChange={(e) =>
                    setSourceDraft((p) => ({
                      ...p,
                      publicationYear: e.target.value,
                    }))
                  }
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1">
                Titre de l’ouvrage / archive / loi
              </label>
              <input
                className={inputCls}
                value={sourceDraft.title}
                onChange={(e) =>
                  setSourceDraft((p) => ({ ...p, title: e.target.value }))
                }
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1">
                Auteur, institution ou organisme
              </label>
              <input
                className={inputCls}
                value={sourceDraft.authorOrOrg}
                onChange={(e) =>
                  setSourceDraft((p) => ({ ...p, authorOrOrg: e.target.value }))
                }
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1">
                  Type de source
                </label>
                <select
                  className={inputCls}
                  value={sourceDraft.sourceType}
                  onChange={(e) =>
                    setSourceDraft((p) => ({
                      ...p,
                      sourceType: e.target.value as SourceType,
                    }))
                  }
                >
                  <option value="BOOK">Ouvrage</option>
                  <option value="ARCHIVE">Archive officielle</option>
                  <option value="CONSTITUTION">Constitution</option>
                  <option value="LAW">Loi / Ordonnance</option>
                  <option value="ACADEMIC_PAPER">Étude universitaire</option>
                  <option value="ORAL_CORPUS">Corpus oral</option>
                  <option value="INSTITUTION">Institution</option>
                  <option value="MUSEUM">Musée</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1">
                  Niveau de fiabilité
                </label>
                <select
                  className={inputCls}
                  value={sourceDraft.reliabilityTier}
                  onChange={(e) =>
                    setSourceDraft((p) => ({
                      ...p,
                      reliabilityTier: e.target.value as SourceReliabilityTier,
                    }))
                  }
                >
                  <option value="PRIMARY_OFFICIAL">Source officielle primaire</option>
                  <option value="ACADEMIC_VERIFIED">Source académique vérifiée</option>
                  <option value="CURATED_EDITORIAL">Synthèse éditoriale</option>
                  <option value="ORAL_ARCHIVE">Archive orale</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1">
                URL de référence (optionnel)
              </label>
              <input
                className={inputCls}
                value={sourceDraft.url}
                onChange={(e) =>
                  setSourceDraft((p) => ({ ...p, url: e.target.value }))
                }
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1">
                Notes de vérification
              </label>
              <textarea
                rows={3}
                className={inputCls}
                value={sourceDraft.notes}
                onChange={(e) =>
                  setSourceDraft((p) => ({ ...p, notes: e.target.value }))
                }
              />
            </div>
          </div>
        </Modal>
      </div>
    </AdminShell>
  );
}
