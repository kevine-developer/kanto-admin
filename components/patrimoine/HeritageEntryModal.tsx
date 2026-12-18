'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Compass,
  Link2,
  Plus,
  Save,
  Trash2,
} from 'lucide-react';
import {
  Badge,
  Button,
  ImageUploadDropzone,
  Modal,
} from '@/components/ui';
import { heritageV2Service } from '@/services/heritage-v2.service';
import { useToast } from '@/lib/hooks/useToast';
import type {
  AtlasRegionItem,
  ContentLocale,
  EpistemicStatus,
  HeritageCategoryItem,
  HeritageEntryAdminItem,
  HeritageEntryType,
  HeritageTranslationStatus,
  SourceItem,
} from '@/types/heritage-v2';

interface HeritageEntryModalProps {
  isOpen: boolean;
  onClose: () => void;
  entryId: string | null;
  categories: HeritageCategoryItem[];
  sourcesCatalog: SourceItem[];
  regions: AtlasRegionItem[];
  onSaved: () => void;
}

const ENTRY_TYPES: { value: HeritageEntryType; label: string }[] = [
  { value: 'KINGDOM', label: 'Royaume / État ancien' },
  { value: 'DYNASTY', label: 'Dynastie / Lignée' },
  { value: 'SOVEREIGN', label: 'Roi / Reine / Souverain' },
  { value: 'HISTORICAL_PLACE', label: 'Palais / Rova / Site historique' },
  { value: 'PERSONALITY', label: 'Grande Figure / Personnalité' },
  { value: 'PROVINCE', label: 'Province historique' },
  { value: 'REGION', label: 'Région administrative' },
  { value: 'NATURAL_SITE', label: 'Parc / Relief / Fleuve / Site naturel' },
  { value: 'ENDEMIC_SPECIES', label: 'Espèce endémique / Flore' },
  { value: 'NATIONAL_SYMBOL', label: 'Symbole national' },
  { value: 'CONSTITUTION', label: 'Constitution / Texte fondateur' },
  { value: 'INSTITUTION', label: 'Institution républicaine' },
  { value: 'HISTORICAL_DATE', label: 'Grande Date historique' },
  { value: 'BANKNOTE', label: 'Billet de banque / Monnaie' },
  { value: 'PRESIDENT', label: 'Président / Chef d’État' },
  { value: 'MYTH', label: 'Mythe / Cosmogonie' },
  { value: 'LEGEND', label: 'Récit légendaire' },
  { value: 'ORAL_TRADITION', label: 'Tradition orale (Lovantsofina)' },
];

const EPISTEMIC_OPTIONS: { value: EpistemicStatus; label: string }[] = [
  { value: 'HISTORICAL_FACT', label: 'Fait historique vérifié (source obligatoire)' },
  { value: 'HISTORICAL_HYPOTHESIS', label: 'Hypothèse historiographique' },
  { value: 'ORAL_TRADITION', label: 'Tradition orale (Lovantsofina)' },
  { value: 'LEGEND', label: 'Récit légendaire populaire' },
  { value: 'ANCESTRAL_BELIEF', label: 'Croyance & Cosmogonie ancestrale' },
];

const STATUS_OPTIONS: { value: HeritageTranslationStatus; label: string }[] = [
  { value: 'DRAFT', label: 'Brouillon (DRAFT)' },
  { value: 'IN_REVIEW', label: 'En relecture (IN_REVIEW)' },
  { value: 'PUBLISHED', label: 'Publié (PUBLISHED)' },
  { value: 'ARCHIVED', label: 'Archivé (ARCHIVED)' },
];

interface TranslationDraft {
  status: HeritageTranslationStatus;
  title: string;
  subtitle: string;
  summary: string;
  keyFactsText: string;
  epistemicNote: string;
}

const emptyTranslation = (): TranslationDraft => ({
  status: 'DRAFT',
  title: '',
  subtitle: '',
  summary: '',
  keyFactsText: '',
  epistemicNote: '',
});

export function HeritageEntryModal({
  isOpen,
  onClose,
  entryId,
  categories,
  sourcesCatalog,
  regions,
  onSaved,
}: HeritageEntryModalProps) {
  const { toast } = useToast();
  const [modalTab, setModalTab] = useState<'translations' | 'metadata'>('translations');
  const [isLoading, setIsLoading] = useState(false);
  const [isSavingMeta, setIsSavingMeta] = useState(false);
  const [savingLocale, setSavingLocale] = useState<ContentLocale | null>(null);

  const [entry, setEntry] = useState<HeritageEntryAdminItem | null>(null);

  // Métadonnées structurelles
  const [slug, setSlug] = useState('');
  const [categoryId, setCategoryId] = useState(categories[0]?.id || '');
  const [entryType, setEntryType] = useState<HeritageEntryType>('HISTORICAL_PLACE');
  const [epistemicStatus, setEpistemicStatus] =
    useState<EpistemicStatus>('HISTORICAL_FACT');
  const [era, setEra] = useState('');
  const [startYear, setStartYear] = useState('');
  const [endYear, setEndYear] = useState('');
  const [displayPeriod, setDisplayPeriod] = useState('');
  const [regionId, setRegionId] = useState('');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [imageCredit, setImageCredit] = useState('');
  const [imageLicense, setImageLicense] = useState('');
  const [isFeatured, setIsFeatured] = useState(false);

  // Traductions FR et MG indépendantes
  const [fr, setFr] = useState<TranslationDraft>(emptyTranslation());
  const [mg, setMg] = useState<TranslationDraft>(emptyTranslation());

  // Sources liées (nouvelle création ou fiche existante)
  const [selectedSourceId, setSelectedSourceId] = useState('');
  const [citationDetail, setCitationDetail] = useState('');
  const [pendingSources, setPendingSources] = useState<
    { sourceId: string; citationDetail?: string }[]
  >([]);

  useEffect(() => {
    if (!isOpen) return;
    if (!entryId) {
      setEntry(null);
      setSlug('');
      setCategoryId(categories[0]?.id || '');
      setEntryType('HISTORICAL_PLACE');
      setEpistemicStatus('HISTORICAL_FACT');
      setEra('');
      setStartYear('');
      setEndYear('');
      setDisplayPeriod('');
      setRegionId('');
      setLatitude('');
      setLongitude('');
      setImageUrl('');
      setImageCredit('');
      setImageLicense('');
      setIsFeatured(false);
      setFr(emptyTranslation());
      setMg(emptyTranslation());
      setPendingSources([]);
      setModalTab('metadata');
      return;
    }

    setModalTab('translations');
    setIsLoading(true);
    heritageV2Service
      .getEntryById(entryId)
      .then((data) => {
        setEntry(data);
        setSlug(data.slug);
        setCategoryId(data.categoryId);
        setEntryType(data.entryType);
        setEpistemicStatus(data.epistemicStatus);
        setEra(data.era || '');
        setStartYear(data.startYear !== null && data.startYear !== undefined ? String(data.startYear) : '');
        setEndYear(data.endYear !== null && data.endYear !== undefined ? String(data.endYear) : '');
        setDisplayPeriod(data.displayPeriod || '');
        setRegionId(data.regionId || '');
        setLatitude(data.latitude !== null && data.latitude !== undefined ? String(data.latitude) : '');
        setLongitude(data.longitude !== null && data.longitude !== undefined ? String(data.longitude) : '');
        setImageUrl(data.imageUrl || '');
        setImageCredit(data.imageCredit || '');
        setImageLicense(data.imageLicense || '');
        setIsFeatured(Boolean(data.isFeatured));

        const tFr = data.translations.find((t) => t.locale === 'FR');
        setFr(
          tFr
            ? {
                status: tFr.status,
                title: tFr.title,
                subtitle: tFr.subtitle || '',
                summary: tFr.summary,
                keyFactsText: (tFr.keyFacts || []).join('\n'),
                epistemicNote: tFr.epistemicNote || '',
              }
            : emptyTranslation(),
        );

        const tMg = data.translations.find((t) => t.locale === 'MG');
        setMg(
          tMg
            ? {
                status: tMg.status,
                title: tMg.title,
                subtitle: tMg.subtitle || '',
                summary: tMg.summary,
                keyFactsText: (tMg.keyFacts || []).join('\n'),
                epistemicNote: tMg.epistemicNote || '',
              }
            : emptyTranslation(),
        );
      })
      .catch((err) => {
        toast.error(err instanceof Error ? err.message : 'Erreur chargement fiche');
        onClose();
      })
      .finally(() => setIsLoading(false));
  }, [isOpen, entryId, categories, onClose, toast]);

  const linkedSourcesCount = entry
    ? entry.sources.length
    : pendingSources.length;
  const needsSourceWarning =
    epistemicStatus === 'HISTORICAL_FACT' && linkedSourcesCount === 0;

  const handleCreateFullEntry = async () => {
    if (!slug.trim() || !categoryId) {
      toast.warning('Renseignez un slug unique et une catégorie.');
      return;
    }
    if (!fr.title.trim() && !mg.title.trim()) {
      toast.warning('Renseignez au moins le titre en Français ou en Malagasy.');
      return;
    }
    setIsSavingMeta(true);
    try {
      await heritageV2Service.createEntry({
        slug: slug.trim().toLowerCase().replace(/\s+/g, '-'),
        categoryId,
        entryType,
        epistemicStatus,
        era: era.trim() || undefined,
        startYear: startYear.trim() ? Number(startYear) : null,
        endYear: endYear.trim() ? Number(endYear) : null,
        displayPeriod: displayPeriod.trim() || undefined,
        regionId: regionId || null,
        latitude: latitude.trim() ? Number(latitude) : null,
        longitude: longitude.trim() ? Number(longitude) : null,
        imageUrl: imageUrl.trim() || null,
        imageCredit: imageCredit.trim() || null,
        imageLicense: imageLicense.trim() || null,
        isFeatured,
        sources: pendingSources,
        translationFr: fr.title.trim()
          ? {
              status: fr.status,
              title: fr.title.trim(),
              subtitle: fr.subtitle.trim() || null,
              summary: fr.summary.trim() || fr.title.trim(),
              keyFacts: fr.keyFactsText
                .split('\n')
                .map((l) => l.trim())
                .filter(Boolean),
              epistemicNote: fr.epistemicNote.trim() || null,
            }
          : undefined,
        translationMg: mg.title.trim()
          ? {
              status: mg.status,
              title: mg.title.trim(),
              subtitle: mg.subtitle.trim() || null,
              summary: mg.summary.trim() || mg.title.trim(),
              keyFacts: mg.keyFactsText
                .split('\n')
                .map((l) => l.trim())
                .filter(Boolean),
              epistemicNote: mg.epistemicNote.trim() || null,
            }
          : undefined,
      });
      toast.success('Fiche patrimoniale créée avec succès.');
      onSaved();
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erreur création fiche');
    } finally {
      setIsSavingMeta(false);
    }
  };

  const handleUpdateMeta = async () => {
    if (!entry) return;
    setIsSavingMeta(true);
    try {
      const updated = await heritageV2Service.updateEntry(entry.id, {
        slug: slug.trim(),
        categoryId,
        entryType,
        epistemicStatus,
        era: era.trim() || null,
        startYear: startYear.trim() ? Number(startYear) : null,
        endYear: endYear.trim() ? Number(endYear) : null,
        displayPeriod: displayPeriod.trim() || null,
        regionId: regionId || null,
        latitude: latitude.trim() ? Number(latitude) : null,
        longitude: longitude.trim() ? Number(longitude) : null,
        imageUrl: imageUrl.trim() || null,
        imageCredit: imageCredit.trim() || null,
        imageLicense: imageLicense.trim() || null,
        isFeatured,
      });
      setEntry(updated);
      toast.success('Métadonnées patrimoniales enregistrées.');
      onSaved();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erreur mise à jour');
    } finally {
      setIsSavingMeta(false);
    }
  };

  const handleSaveTranslation = async (
    locale: ContentLocale,
    overrideStatus?: HeritageTranslationStatus,
  ) => {
    if (!entry) return;
    const draft = locale === 'FR' ? fr : mg;
    const targetStatus = overrideStatus || draft.status;
    if (!draft.title.trim() || !draft.summary.trim()) {
      toast.warning(`Renseignez le titre et le résumé en ${locale} avant d'enregistrer.`);
      return;
    }

    setSavingLocale(locale);
    try {
      await heritageV2Service.upsertTranslation(entry.id, locale, {
        title: draft.title.trim(),
        subtitle: draft.subtitle.trim() || null,
        summary: draft.summary.trim(),
        keyFacts: draft.keyFactsText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        epistemicNote: draft.epistemicNote.trim() || null,
        status: targetStatus,
      });
      if (locale === 'FR') {
        setFr((prev) => ({ ...prev, status: targetStatus }));
      } else {
        setMg((prev) => ({ ...prev, status: targetStatus }));
      }
      toast.success(
        `Version ${locale} ${targetStatus === 'PUBLISHED' ? 'publiée' : 'enregistrée'} indépendamment.`,
      );
      onSaved();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : `Erreur publication ${locale}`);
    } finally {
      setSavingLocale(null);
    }
  };

  const handleAttachSource = async () => {
    if (!selectedSourceId) return;
    if (!entry) {
      if (!pendingSources.some((s) => s.sourceId === selectedSourceId)) {
        setPendingSources((prev) => [
          ...prev,
          { sourceId: selectedSourceId, citationDetail: citationDetail.trim() || undefined },
        ]);
      }
      setSelectedSourceId('');
      setCitationDetail('');
      return;
    }
    try {
      await heritageV2Service.linkEntrySource(
        entry.id,
        selectedSourceId,
        citationDetail.trim() || undefined,
      );
      const refreshed = await heritageV2Service.getEntryById(entry.id);
      setEntry(refreshed);
      setSelectedSourceId('');
      setCitationDetail('');
      toast.success('Source bibliographique associée.');
      onSaved();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erreur association source');
    }
  };

  const handleDetachSource = async (sourceId: string) => {
    if (!entry) {
      setPendingSources((prev) => prev.filter((s) => s.sourceId !== sourceId));
      return;
    }
    try {
      await heritageV2Service.unlinkEntrySource(entry.id, sourceId);
      const refreshed = await heritageV2Service.getEntryById(entry.id);
      setEntry(refreshed);
      toast.success('Source dissociée.');
      onSaved();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erreur dissociation source');
    }
  };

  const inputCls =
    'w-full px-3 py-2 text-sm rounded-xl bg-[var(--input-bg)] border border-[var(--input-border)] text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/40';
  const labelCls = 'block text-xs font-semibold text-[var(--text-muted)] mb-1';

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="5xl"
      title={
        entry
          ? `Édition bilingue — ${fr.title || mg.title || entry.slug}`
          : 'Nouvelle fiche patrimoniale (Atlas V2)'
      }
      subtitle="Chaque version linguistique (Français / Malagasy) dispose de son propre cycle de validation et publication."
      footer={
        <div className="flex flex-wrap items-center justify-between w-full gap-3">
          <div>
            {entry && (
              <Link
                href={`/game-wizard?sourceType=HERITAGE_ENTRY&sourceId=${encodeURIComponent(entry.id)}`}
              >
                <Button variant="outline" size="sm" leftIcon={<Compass size={14} />}>
                  Générer un Quiz depuis cette fiche
                </Button>
              </Link>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button variant="secondary" onClick={onClose}>
              Fermer
            </Button>
            {!entry && (
              <Button
                onClick={handleCreateFullEntry}
                isLoading={isSavingMeta}
                leftIcon={<Save size={15} />}
              >
                Créer la fiche
              </Button>
            )}
          </div>
        </div>
      }
    >
      {isLoading ? (
        <div className="py-12 text-center text-sm text-[var(--text-muted)]">
          Chargement de la fiche documentaire...
        </div>
      ) : (
        <div className="space-y-5">
          {needsSourceWarning && (
            <div className="flex items-start gap-2.5 p-3 rounded-xl border border-amber-300 dark:border-amber-800/50 bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200 text-xs">
              <AlertTriangle size={16} className="shrink-0 mt-0.5 text-amber-600" />
              <div>
                <strong>Garde-fou historiographique :</strong> cette fiche est classée{' '}
                <em>Fait historique vérifié</em> sans source rattachée. Vous devez associer
                au moins une source vérifiable dans l’onglet « Métadonnées &amp; Sources »
                avant de publier une langue.
              </div>
            </div>
          )}

          {/* Onglets internes du studio */}
          <div className="flex items-center gap-2 border-b border-[var(--card-border)] pb-3">
            <button
              type="button"
              onClick={() => setModalTab('translations')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                modalTab === 'translations'
                  ? 'bg-[var(--accent)] text-white'
                  : 'bg-[var(--input-bg)] text-[var(--text-muted)] hover:text-[var(--foreground)]'
              }`}
            >
              Rédaction Bilingue Indépendante (FR / MG)
            </button>
            <button
              type="button"
              onClick={() => setModalTab('metadata')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                modalTab === 'metadata'
                  ? 'bg-[var(--accent)] text-white'
                  : 'bg-[var(--input-bg)] text-[var(--text-muted)] hover:text-[var(--foreground)]'
              }`}
            >
              Métadonnées, Chronologie, Géographie &amp; Sources ({linkedSourcesCount})
            </button>
          </div>

          {modalTab === 'translations' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Colonne FR */}
              <div className="p-4 rounded-xl border border-[var(--card-border)] bg-[var(--card)] space-y-3">
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--card-border)]">
                  <div className="flex items-center gap-2">
                    <Badge variant="info" size="sm">
                      FRANÇAIS
                    </Badge>
                    <Badge
                      variant={fr.status === 'PUBLISHED' ? 'accent' : 'warning'}
                      size="sm"
                    >
                      {fr.status}
                    </Badge>
                  </div>
                  <select
                    value={fr.status}
                    onChange={(e) =>
                      setFr((p) => ({
                        ...p,
                        status: e.target.value as HeritageTranslationStatus,
                      }))
                    }
                    className="px-2.5 py-1 text-xs rounded-lg bg-[var(--input-bg)] border border-[var(--input-border)] text-[var(--foreground)]"
                  >
                    {STATUS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className={labelCls}>Titre (Français)</label>
                  <input
                    className={inputCls}
                    value={fr.title}
                    onChange={(e) => setFr((p) => ({ ...p, title: e.target.value }))}
                    placeholder="Ex : Andrianampoinimerina"
                  />
                </div>
                <div>
                  <label className={labelCls}>Sous-titre / Qualification</label>
                  <input
                    className={inputCls}
                    value={fr.subtitle}
                    onChange={(e) => setFr((p) => ({ ...p, subtitle: e.target.value }))}
                    placeholder="Ex : Unificateur des Hautes Terres"
                  />
                </div>
                <div>
                  <label className={labelCls}>Synthèse documentaire (FR)</label>
                  <textarea
                    rows={5}
                    className={inputCls}
                    value={fr.summary}
                    onChange={(e) => setFr((p) => ({ ...p, summary: e.target.value }))}
                    placeholder="Résumé sourcé et rigoureux..."
                  />
                </div>
                <div>
                  <label className={labelCls}>Points clés (1 par ligne)</label>
                  <textarea
                    rows={3}
                    className={inputCls}
                    value={fr.keyFactsText}
                    onChange={(e) =>
                      setFr((p) => ({ ...p, keyFactsText: e.target.value }))
                    }
                  />
                </div>
                <div>
                  <label className={labelCls}>Note de méthode / nuance épistémique</label>
                  <input
                    className={inputCls}
                    value={fr.epistemicNote}
                    onChange={(e) =>
                      setFr((p) => ({ ...p, epistemicNote: e.target.value }))
                    }
                    placeholder="Précaution historiographique éventuelle..."
                  />
                </div>

                {entry && (
                  <div className="flex items-center justify-end gap-2 pt-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      isLoading={savingLocale === 'FR'}
                      onClick={() => handleSaveTranslation('FR')}
                      leftIcon={<Save size={13} />}
                    >
                      Enregistrer FR
                    </Button>
                    {fr.status !== 'PUBLISHED' && (
                      <Button
                        size="sm"
                        isLoading={savingLocale === 'FR'}
                        onClick={() => handleSaveTranslation('FR', 'PUBLISHED')}
                        leftIcon={<CheckCircle2 size={13} />}
                      >
                        Publier FR seul
                      </Button>
                    )}
                  </div>
                )}
              </div>

              {/* Colonne MG */}
              <div className="p-4 rounded-xl border border-[var(--card-border)] bg-[var(--card)] space-y-3">
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--card-border)]">
                  <div className="flex items-center gap-2">
                    <Badge variant="accent" size="sm">
                      MALAGASY
                    </Badge>
                    <Badge
                      variant={mg.status === 'PUBLISHED' ? 'accent' : 'warning'}
                      size="sm"
                    >
                      {mg.status}
                    </Badge>
                  </div>
                  <select
                    value={mg.status}
                    onChange={(e) =>
                      setMg((p) => ({
                        ...p,
                        status: e.target.value as HeritageTranslationStatus,
                      }))
                    }
                    className="px-2.5 py-1 text-xs rounded-lg bg-[var(--input-bg)] border border-[var(--input-border)] text-[var(--foreground)]"
                  >
                    {STATUS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className={labelCls}>Lohateny (Malagasy)</label>
                  <input
                    className={inputCls}
                    value={mg.title}
                    onChange={(e) => setMg((p) => ({ ...p, title: e.target.value }))}
                    placeholder="Ohatra : Andrianampoinimerina"
                  />
                </div>
                <div>
                  <label className={labelCls}>Zana-lohateny</label>
                  <input
                    className={inputCls}
                    value={mg.subtitle}
                    onChange={(e) => setMg((p) => ({ ...p, subtitle: e.target.value }))}
                  />
                </div>
                <div>
                  <label className={labelCls}>Famintinana sy votoatiny (MG)</label>
                  <textarea
                    rows={5}
                    className={inputCls}
                    value={mg.summary}
                    onChange={(e) => setMg((p) => ({ ...p, summary: e.target.value }))}
                    placeholder="Fanazavana mazava amin'ny teny malagasy ofisialy..."
                  />
                </div>
                <div>
                  <label className={labelCls}>Hevi-dehibe (tsipika 1 isaky ny hevitra)</label>
                  <textarea
                    rows={3}
                    className={inputCls}
                    value={mg.keyFactsText}
                    onChange={(e) =>
                      setMg((p) => ({ ...p, keyFactsText: e.target.value }))
                    }
                  />
                </div>
                <div>
                  <label className={labelCls}>Fanamarihana ara-tantara / lovantsofina</label>
                  <input
                    className={inputCls}
                    value={mg.epistemicNote}
                    onChange={(e) =>
                      setMg((p) => ({ ...p, epistemicNote: e.target.value }))
                    }
                  />
                </div>

                {entry && (
                  <div className="flex items-center justify-end gap-2 pt-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      isLoading={savingLocale === 'MG'}
                      onClick={() => handleSaveTranslation('MG')}
                      leftIcon={<Save size={13} />}
                    >
                      Tehirizo MG
                    </Button>
                    {mg.status !== 'PUBLISHED' && (
                      <Button
                        size="sm"
                        isLoading={savingLocale === 'MG'}
                        onClick={() => handleSaveTranslation('MG', 'PUBLISHED')}
                        leftIcon={<CheckCircle2 size={13} />}
                      >
                        Publier MG seul
                      </Button>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {modalTab === 'metadata' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="space-y-3">
                <div>
                  <label className={labelCls}>Slug unique (URL &amp; partage)</label>
                  <input
                    className={inputCls}
                    value={slug}
                    onChange={(e) => setSlug(e.target.value)}
                    placeholder="ex: royaume-merina-ambohimanga"
                  />
                </div>
                <div>
                  <label className={labelCls}>Catégorie / Pôle patrimonial</label>
                  <select
                    className={inputCls}
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.titleFr} ({c.pole})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={labelCls}>Type de fiche</label>
                    <select
                      className={inputCls}
                      value={entryType}
                      onChange={(e) =>
                        setEntryType(e.target.value as HeritageEntryType)
                      }
                    >
                      {ENTRY_TYPES.map((t) => (
                        <option key={t.value} value={t.value}>
                          {t.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={labelCls}>Qualification épistémique</label>
                    <select
                      className={inputCls}
                      value={epistemicStatus}
                      onChange={(e) =>
                        setEpistemicStatus(e.target.value as EpistemicStatus)
                      }
                    >
                      {EPISTEMIC_OPTIONS.map((ep) => (
                        <option key={ep.value} value={ep.value}>
                          {ep.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className={labelCls}>Année début</label>
                    <input
                      type="number"
                      className={inputCls}
                      value={startYear}
                      onChange={(e) => setStartYear(e.target.value)}
                      placeholder="1787"
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Année fin</label>
                    <input
                      type="number"
                      className={inputCls}
                      value={endYear}
                      onChange={(e) => setEndYear(e.target.value)}
                      placeholder="1810"
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Affichage période</label>
                    <input
                      className={inputCls}
                      value={displayPeriod}
                      onChange={(e) => setDisplayPeriod(e.target.value)}
                      placeholder="1787 – 1810"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={labelCls}>Époque / Ère</label>
                    <input
                      className={inputCls}
                      value={era}
                      onChange={(e) => setEra(e.target.value)}
                      placeholder="Royaume d'Imerina"
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Région (23 régions)</label>
                    <select
                      className={inputCls}
                      value={regionId}
                      onChange={(e) => setRegionId(e.target.value)}
                    >
                      <option value="">Aucune / Nationale</option>
                      {regions.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name} ({r.capital})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={labelCls}>Latitude (Carte Atlas)</label>
                    <input
                      className={inputCls}
                      value={latitude}
                      onChange={(e) => setLatitude(e.target.value)}
                      placeholder="-18.7586"
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Longitude</label>
                    <input
                      className={inputCls}
                      value={longitude}
                      onChange={(e) => setLongitude(e.target.value)}
                      placeholder="47.5619"
                    />
                  </div>
                </div>

                <label className="flex items-center gap-2 text-xs font-medium text-[var(--foreground)] cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={isFeatured}
                    onChange={(e) => setIsFeatured(e.target.checked)}
                    className="rounded border-[var(--input-border)]"
                  />
                  Mettre en avant dans la vitrine « Patrimoine &amp; Mémoire »
                </label>

                {entry && (
                  <Button
                    size="sm"
                    onClick={handleUpdateMeta}
                    isLoading={isSavingMeta}
                    leftIcon={<Save size={14} />}
                  >
                    Enregistrer les métadonnées
                  </Button>
                )}
              </div>

              {/* Médias + Sources bibliographiques */}
              <div className="space-y-4">
                <div>
                  <label className={labelCls}>Illustration principale</label>
                  <ImageUploadDropzone
                    value={imageUrl}
                    onChange={setImageUrl}
                    uploadEndpoint="/admin/history/upload-image"
                    subfolder="patrimoine-v2"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className={labelCls}>Crédit photographique / Archives</label>
                    <input
                      className={inputCls}
                      value={imageCredit}
                      onChange={(e) => setImageCredit(e.target.value)}
                      placeholder="Ex : UNESCO / MNP"
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Licence</label>
                    <input
                      className={inputCls}
                      value={imageLicense}
                      onChange={(e) => setImageLicense(e.target.value)}
                      placeholder="Ex : Domaine public / CC-BY"
                    />
                  </div>
                </div>

                <div className="p-3.5 rounded-xl border border-[var(--card-border)] bg-[var(--input-bg)]/50 space-y-2.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--foreground)]">
                    <BookOpen size={14} /> Sources bibliographiques rattachées
                  </div>

                  <div className="space-y-1.5 max-h-40 overflow-y-auto">
                    {(entry ? entry.sources : pendingSources.map((ps) => ({
                      id: ps.sourceId,
                      sourceId: ps.sourceId,
                      citationDetail: ps.citationDetail,
                      source: sourcesCatalog.find((s) => s.id === ps.sourceId),
                    }))).map((link) => (
                      <div
                        key={link.sourceId}
                        className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[var(--card)] border border-[var(--card-border)] text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold truncate text-[var(--foreground)]">
                            {link.source?.code ? `[${link.source.code}] ` : ''}
                            {link.source?.title || link.sourceId}
                          </div>
                          {link.citationDetail && (
                            <div className="text-[11px] text-[var(--text-muted)] truncate">
                              Référence : {link.citationDetail}
                            </div>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDetachSource(link.sourceId)}
                          className="p-1 text-red-500 hover:bg-red-500/10 rounded cursor-pointer"
                          aria-label="Dissocier la source"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    ))}
                    {linkedSourcesCount === 0 && (
                      <p className="text-xs text-[var(--text-muted)]">
                        Aucune source associée pour le moment.
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                    <select
                      className={`${inputCls} sm:col-span-2`}
                      value={selectedSourceId}
                      onChange={(e) => setSelectedSourceId(e.target.value)}
                    >
                      <option value="">Sélectionner une source vérifiée...</option>
                      {sourcesCatalog.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.code ? `[${s.code}] ` : ''}
                          {s.title}
                        </option>
                      ))}
                    </select>
                    <input
                      className={inputCls}
                      value={citationDetail}
                      onChange={(e) => setCitationDetail(e.target.value)}
                      placeholder="Art. / Page"
                    />
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    type="button"
                    onClick={handleAttachSource}
                    disabled={!selectedSourceId}
                    leftIcon={<Link2 size={13} />}
                  >
                    <Plus size={12} /> Associer cette source
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
