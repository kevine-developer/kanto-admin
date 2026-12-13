'use client';

import { useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Plus, RotateCcw, Landmark, SlidersHorizontal } from 'lucide-react';
import { AdminShell } from '@/components/layout/AdminShell';
import { PageHeader } from '@/components/layout/PageHeader';
import { LoadingState, ConfirmModal } from '@/components/ui';
import { useToast } from '@/lib/hooks/useToast';
import { historyService } from '@/services/history.service';

import type { BanknoteItem } from '@/types/history';

import {
  VALID_TAB_KEYS,
  type TabKey,
  useHistoireData,
  useHistoireModal,
  useHistoireCrud,
  useHistoireFilters,
  HistoireTabBar,
  HistoireFilterBar,
  HistoireModal,
  BanknoteModal,
  PresidentCardList,
  NationalEmblemTable,
  ProvinceCardList,
  BanknoteCardList,
  NatureEmblemCardList,
  HistoryDateCardList,
  CivicLessonCardList,
  TimelineConfigModal,
} from '@/features/histoire';

function getAddButtonLabel(tab: TabKey): string {
  switch (tab) {
    case 'presidents':
      return 'Ajouter un Président';
    case 'emblems':
      return 'Ajouter un Emblème';
    case 'provinces':
      return 'Ajouter une Province / Blason';
    case 'banknotes':
      return 'Ajouter un Billet';
    case 'nature':
      return 'Ajouter une Espèce';
    case 'dates':
      return 'Ajouter une Date';
    case 'lessons':
      return 'Ajouter une Rubrique';
  }
}

function HistoireAdminContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();

  const urlTab = searchParams.get('tab') as TabKey | null;
  const initialTab: TabKey =
    urlTab && VALID_TAB_KEYS.includes(urlTab) ? urlTab : 'presidents';

  const [activeTab, setActiveTab] = useState<TabKey>(initialTab);
  const [isSeeding, setIsSeeding] = useState(false);
  const [isTimelineConfigOpen, setIsTimelineConfigOpen] = useState(false);

  // Synchronisation de l'onglet actif avec l'URL
  const handleTabChange = (tab: TabKey) => {
    setActiveTab(tab);
    router.replace(`/histoire?tab=${tab}`, { scroll: false });
  };

  // Données et rechargement
  const { data, isLoading, loadAll } = useHistoireData();

  // Filtrage et recherche mémoïsés
  const {
    searchQuery,
    setSearchQuery,
    banknoteSeriesFilter,
    setBanknoteSeriesFilter,
    periodFilter,
    setPeriodFilter,
    availablePeriods,
    filtered,
  } = useHistoireFilters({ data, activeTab });

  const activePeriodStepYears =
    activeTab === 'presidents'
      ? data.timelineConfig.presidentsStepYears
      : activeTab === 'banknotes'
        ? data.timelineConfig.banknotesStepYears
        : activeTab === 'dates'
          ? data.timelineConfig.datesStepYears
          : activeTab === 'emblems'
            ? data.timelineConfig.emblemsStepYears
            : undefined;

  // État de la modale CRUD
  const modal = useHistoireModal(activeTab);

  // Handlers CRUD (Sauvegarde et Suppression)
  const { handleSave, handleDelete } = useHistoireCrud({
    activeTab,
    editingItemId: modal.editingItem?.id,
    isEditMode: !!modal.editingItem,
    formValues: modal.formValues,
    setIsSubmitting: modal.setIsSubmitting,
    onSuccess: loadAll,
    onClose: modal.close,
  });

  // Synchronisation des données du patrimoine par défaut
  const handleSyncDefaults = async (force = false) => {
    setIsSeeding(true);
    try {
      const res = await historyService.seedDefaults(force);
      toast.success(res.message || 'Les données du patrimoine ont été synchronisées.');
      await loadAll();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Impossible de synchroniser les données'
      );
    } finally {
      setIsSeeding(false);
    }
  };

  const totalItemsCount =
    data.presidents.length +
    data.nationalEmblems.length +
    data.provinces.length +
    data.banknotes.length +
    data.natureEmblems.length +
    data.historyDates.length +
    data.lessons.length;

  return (
    <AdminShell>
      <div className="w-full space-y-4 max-w-6xl mx-auto pb-12">
        {/* En-tête de page standardisé */}
        <PageHeader
          title="Histoire & Patrimoine National"
          description="Musée virtuel malgache : chefs d'État, sceaux républicains, provinces & blasons, numismatique, biodiversité, grandes dates et civisme."
          icon={Landmark}
          badge={
            <span className="text-xs px-2.5 py-1 rounded-lg font-mono font-medium border border-[var(--card-border)] bg-[var(--card)] text-[var(--foreground)] shadow-xs">
              {totalItemsCount} trésor{totalItemsCount !== 1 ? 's' : ''}
            </span>
          }
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setIsTimelineConfigOpen(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--card-border)] bg-[var(--card)] hover:bg-[var(--card-hover)] text-xs font-semibold text-[var(--foreground)] transition cursor-pointer shadow-xs"
                title="Configurer le pas des frises chronologiques (20 ans par défaut)"
              >
                <SlidersHorizontal size={13} />
                <span>
                  {data.timelineConfig.presidentsStepYears ===
                    data.timelineConfig.banknotesStepYears &&
                  data.timelineConfig.banknotesStepYears ===
                    data.timelineConfig.datesStepYears &&
                  data.timelineConfig.datesStepYears ===
                    data.timelineConfig.emblemsStepYears
                    ? `Frises (${data.timelineConfig.presidentsStepYears} ans)`
                    : `Frises (${data.timelineConfig.presidentsStepYears}/${data.timelineConfig.banknotesStepYears} ans)`}
                </span>
              </button>

              <button
                onClick={() => handleSyncDefaults(false)}
                disabled={isSeeding || isLoading}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--card-border)] bg-[var(--card)] hover:bg-[var(--card-hover)] text-xs font-semibold text-[var(--foreground)] transition cursor-pointer shadow-xs disabled:opacity-50"
                title="Synchroniser les données officielles si vides"
              >
                <RotateCcw size={13} className={isSeeding ? 'animate-spin' : ''} />
                <span>{isSeeding ? 'Synchronisation...' : 'Synchroniser'}</span>
              </button>

              <button
                onClick={modal.openCreate}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold hover:opacity-90 transition cursor-pointer shadow-xs"
              >
                <Plus size={14} />
                <span>{getAddButtonLabel(activeTab)}</span>
              </button>
            </div>
          }
        />

        {/* Barre d'onglets ergonomique avec compteurs */}
        <HistoireTabBar
          activeTab={activeTab}
          data={data}
          onChange={handleTabChange}
        />

        {/* Barre de recherche et filtres contextuels */}
        <HistoireFilterBar
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          showBanknoteFilter={activeTab === 'banknotes'}
          banknoteSeriesFilter={banknoteSeriesFilter}
          onBanknoteSeriesChange={setBanknoteSeriesFilter}
          totalBanknotes={data.banknotes.length}
          periodFilter={periodFilter}
          onPeriodFilterChange={setPeriodFilter}
          availablePeriods={availablePeriods}
          periodStepYears={activePeriodStepYears}
        />

        {/* Contenu principal selon l'onglet actif */}
        {isLoading ? (
          <LoadingState message="Chargement des données historiques..." />
        ) : (
          <div>
            {activeTab === 'presidents' && (
              <PresidentCardList
                items={filtered.presidents}
                onEdit={modal.openEdit}
                onDelete={(item) =>
                  modal.setDeletingItem({ id: item.id, name: item.name })
                }
              />
            )}

            {activeTab === 'emblems' && (
              <NationalEmblemTable
                items={filtered.emblems}
                onEdit={modal.openEdit}
                onDelete={(item) =>
                  modal.setDeletingItem({ id: item.id, name: item.government })
                }
              />
            )}

            {activeTab === 'provinces' && (
              <ProvinceCardList
                items={filtered.provinces}
                onEdit={modal.openEdit}
                onDelete={(item) =>
                  modal.setDeletingItem({
                    id: item.id,
                    name: `Province de ${item.province}`,
                  })
                }
              />
            )}

            {activeTab === 'banknotes' && (
              <BanknoteCardList
                items={filtered.banknotes}
                isSeeding={isSeeding}
                onSyncDefaults={() => handleSyncDefaults(false)}
                onEdit={modal.openEdit}
                onDelete={(item) =>
                  modal.setDeletingItem({ id: item.id, name: item.titleFr })
                }
              />
            )}

            {activeTab === 'nature' && (
              <NatureEmblemCardList
                items={filtered.nature}
                onEdit={modal.openEdit}
                onDelete={(item) =>
                  modal.setDeletingItem({ id: item.id, name: item.nameFr })
                }
              />
            )}

            {activeTab === 'dates' && (
              <HistoryDateCardList
                items={filtered.dates}
                onEdit={modal.openEdit}
                onDelete={(item) =>
                  modal.setDeletingItem({ id: item.id, name: item.titleFr })
                }
              />
            )}

            {activeTab === 'lessons' && (
              <CivicLessonCardList
                items={filtered.lessons}
                onEdit={modal.openEdit}
                onDelete={(item) =>
                  modal.setDeletingItem({ id: item.id, name: item.titleFr })
                }
              />
            )}
          </div>
        )}

        {/* Modale CRUD unifiée : BanknoteModal dédiée pour les billets, HistoireModal pour les autres */}
        {activeTab === 'banknotes' ? (
          <BanknoteModal
            isOpen={modal.isModalOpen}
            onClose={modal.close}
            editingItem={modal.editingItem as BanknoteItem | null}
            onSuccess={loadAll}
          />
        ) : (
          <HistoireModal
            isOpen={modal.isModalOpen}
            onClose={modal.close}
            activeTab={activeTab}
            editingItem={modal.editingItem}
            formValues={modal.formValues}
            setFormValues={modal.setFormValues}
            isSubmitting={modal.isSubmitting}
            onSubmit={handleSave}
            addSymbol={modal.addSymbol}
            updateSymbol={modal.updateSymbol}
            removeSymbol={modal.removeSymbol}
            applyColorPreset={modal.applyColorPreset}
          />
        )}

        {/* Modale de gestion des frises chronologiques (pas 10/20 ans) */}
        <TimelineConfigModal
          isOpen={isTimelineConfigOpen}
          onClose={() => setIsTimelineConfigOpen(false)}
          config={data.timelineConfig}
          onSaved={loadAll}
        />

        {/* Modale de confirmation de suppression */}
        <ConfirmModal
          isOpen={!!modal.deletingItem}
          onClose={() => modal.setDeletingItem(null)}
          onConfirm={async () => {
            await handleDelete(modal.deletingItem);
            modal.setDeletingItem(null);
          }}
          title="Confirmer la suppression"
          description={`Êtes-vous sûr de vouloir supprimer définitivement "${modal.deletingItem?.name}" ? Cette action est irréversible.`}
          confirmText={modal.isSubmitting ? 'Suppression...' : 'Supprimer définitivement'}
          isLoading={modal.isSubmitting}
          variant="danger"
        />
      </div>
    </AdminShell>
  );
}

export default function HistoireAdminPage() {
  return (
    <Suspense fallback={<LoadingState message="Chargement du module Histoire..." />}>
      <HistoireAdminContent />
    </Suspense>
  );
}
