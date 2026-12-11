'use client';

import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { ArrowUpRight, Loader2 } from 'lucide-react';
import { AdminShell } from '@/components/layout/AdminShell';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { useTheme } from '@/lib/theme-context';
import { useToast } from '@/lib/hooks/useToast';
import { fetchApi } from '@/lib/api-client';

interface LegalDocument {
  id: string;
  slug: string;
  title: string;
  version: string;
  effectiveDate: string | null;
  contentHtml: string;
  summary: string | null;
  requiresConsent: boolean;
  updatedBy: string | null;
  createdAt: string;
  updatedAt: string;
}

interface LegalStats {
  totalUsers: number;
  activeVersion: string;
  acceptedCurrentVersion: number;
  acceptedOlderVersion: number;
  unacceptedOrUnknown: number;
  acceptanceRate: number;
}

interface LegalApiResponse {
  documents: LegalDocument[];
  stats: LegalStats;
}

type LegalSlug = 'terms' | 'privacy';
type ViewMode = 'edit' | 'split' | 'preview-mobile' | 'preview-desktop';

const DOCUMENT_TABS: ReadonlyArray<{ slug: LegalSlug; label: string; shortLabel: string }> = [
  { slug: 'terms', label: "Conditions d'utilisation (CGU)", shortLabel: 'CGU' },
  { slug: 'privacy', label: 'Politique de confidentialité', shortLabel: 'Confidentialité' },
];

const HTML_SNIPPETS: ReadonlyArray<{ label: string; snippet: string }> = [
  {
    label: '+ Section H2',
    snippet: '<h2>Titre de section</h2>\n<p>Texte explicatif…</p>',
  },
  {
    label: '+ Encadré',
    snippet: '<div class="callout">\n  <p>Point d’attention important pour les utilisateurs.</p>\n</div>',
  },
  {
    label: '+ Liste',
    snippet: '<ul>\n  <li>Première règle</li>\n  <li>Deuxième règle</li>\n</ul>',
  },
  {
    label: '+ Contact',
    snippet:
      '<div class="contact-card">\n  <div class="body">\n    <div class="label">Contact juridique</div>\n    <div class="value"><a href="mailto:contact@kanto.mg">contact@kanto.mg</a></div>\n  </div>\n</div>',
  },
];

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildPreviewDocument(params: {
  title: string;
  version: string;
  effectiveDate: string;
  summary: string;
  contentHtml: string;
  isDark: boolean;
}): string {
  const { title, version, effectiveDate, summary, contentHtml, isDark } = params;
  const bg = isDark ? '#0D0D0B' : '#F5F4F0';
  const surface = isDark ? '#141412' : '#FEFEFC';
  const text = isDark ? '#F0F0EC' : '#1A1A1A';
  const muted = isDark ? '#A3A39E' : '#5E5D58';
  const border = isDark ? '#272724' : '#E5E3DC';
  const accent = isDark ? '#6B9E61' : '#4A6741';

  return `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 20px;
      background: ${bg};
      color: ${text};
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      font-size: 14px;
      line-height: 1.65;
      overflow-wrap: anywhere;
    }
    .doc-header {
      padding-bottom: 14px;
      margin-bottom: 18px;
      border-bottom: 1px solid ${border};
    }
    .doc-meta {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      align-items: center;
      font-size: 12px;
      color: ${muted};
      margin-bottom: 6px;
    }
    .badge {
      display: inline-block;
      padding: 2px 8px;
      border-radius: 4px;
      border: 1px solid ${border};
      background: ${surface};
      color: ${accent};
      font-family: ui-monospace, monospace;
      font-weight: 600;
      font-size: 11px;
    }
    h1 { font-size: 20px; line-height: 1.3; margin: 0 0 6px; }
    h2 { font-size: 16px; line-height: 1.35; margin: 22px 0 8px; color: ${text}; }
    h3 { font-size: 14px; margin: 16px 0 6px; }
    p { margin: 0 0 12px; color: ${text}; }
    ul, ol { margin: 0 0 12px; padding-left: 20px; }
    li { margin-bottom: 6px; }
    a { color: ${accent}; text-decoration: underline; }
    .summary { font-size: 12.5px; color: ${muted}; margin: 4px 0 0; }
    .callout {
      background: ${surface};
      border: 1px solid ${border};
      border-left: 3px solid ${accent};
      border-radius: 6px;
      padding: 12px 14px;
      margin: 14px 0;
    }
    .callout p:last-child, .callout ul:last-child { margin-bottom: 0; }
    .contact-card {
      background: ${surface};
      border: 1px solid ${border};
      border-radius: 8px;
      padding: 14px 16px;
      margin-top: 20px;
    }
    .contact-card .label { font-weight: 600; font-size: 13px; margin-bottom: 4px; }
    .contact-card .value { font-size: 13px; color: ${muted}; }
  </style>
</head>
<body>
  <header class="doc-header">
    <div class="doc-meta">
      <span class="badge">v${escapeHtml(version || '1.0')}</span>
      ${effectiveDate ? `<span>Entrée en vigueur : ${escapeHtml(effectiveDate)}</span>` : ''}
    </div>
    <h1>${escapeHtml(title || 'Document juridique')}</h1>
    ${summary ? `<p class="summary">${escapeHtml(summary)}</p>` : ''}
  </header>
  <main>${contentHtml || '<p>Aucun contenu saisi.</p>'}</main>
</body>
</html>`;
}

export default function LegalManagementPage() {
  const { toast } = useToast();
  const { resolvedTheme } = useTheme();
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isResetting, setIsResetting] = useState(false);

  const [documents, setDocuments] = useState<LegalDocument[]>([]);
  const [stats, setStats] = useState<LegalStats | null>(null);
  const [selectedSlug, setSelectedSlug] = useState<LegalSlug>('terms');

  // Champs d'édition du document actif
  const [title, setTitle] = useState('');
  const [version, setVersion] = useState('');
  const [effectiveDate, setEffectiveDate] = useState('');
  const [summary, setSummary] = useState('');
  const [contentHtml, setContentHtml] = useState('');

  const [viewMode, setViewMode] = useState<ViewMode>('edit');
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);
  const [pendingSwitchSlug, setPendingSwitchSlug] = useState<LegalSlug | null>(null);

  const applyDocumentToForm = useCallback((doc: LegalDocument) => {
    setTitle(doc.title || '');
    setVersion(doc.version || '1.0');
    setEffectiveDate(doc.effectiveDate || '');
    setSummary(doc.summary || '');
    setContentHtml(doc.contentHtml || '');
  }, []);

  const loadData = useCallback(
    async (targetSlug?: LegalSlug) => {
      try {
        setIsLoading(true);
        setLoadError(null);
        const res = await fetchApi<LegalApiResponse>('/admin/legal');
        if (res?.documents) {
          setDocuments(res.documents);
          setStats(res.stats ?? null);

          const slugToApply = targetSlug ?? selectedSlug;
          const doc = res.documents.find((d) => d.slug === slugToApply);
          if (doc) applyDocumentToForm(doc);
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Erreur lors du chargement des textes';
        setLoadError(msg);
        toast.error(msg);
      } finally {
        setIsLoading(false);
      }
    },
    // `selectedSlug` volontairement omis pour éviter un rechargement réseau au simple basculement d'onglet
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [applyDocumentToForm, toast],
  );

  useEffect(() => {
    loadData('terms');
  }, [loadData]);

  const currentDoc = useMemo(
    () => documents.find((d) => d.slug === selectedSlug) ?? null,
    [documents, selectedSlug],
  );

  const isDirty = useMemo(() => {
    if (!currentDoc) return false;
    return (
      title !== (currentDoc.title || '') ||
      version !== (currentDoc.version || '1.0') ||
      effectiveDate !== (currentDoc.effectiveDate || '') ||
      summary !== (currentDoc.summary || '') ||
      contentHtml !== (currentDoc.contentHtml || '')
    );
  }, [contentHtml, currentDoc, effectiveDate, summary, title, version]);

  const commitSlugSwitch = (slug: LegalSlug) => {
    setSelectedSlug(slug);
    const doc = documents.find((d) => d.slug === slug);
    if (doc) applyDocumentToForm(doc);
    setPendingSwitchSlug(null);
  };

  const handleSelectSlug = (slug: LegalSlug) => {
    if (slug === selectedSlug) return;
    if (isDirty) {
      setPendingSwitchSlug(slug);
      return;
    }
    commitSlugSwitch(slug);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      toast.error('Le titre officiel est requis.');
      return;
    }
    if (!version.trim()) {
      toast.error('Le numéro de version est requis (ex. 1.0).');
      return;
    }
    if (!contentHtml.trim()) {
      toast.error('Le contenu HTML ne peut pas être vide.');
      return;
    }

    try {
      setIsSaving(true);
      const res = await fetchApi<{ success: boolean; message: string; document: LegalDocument }>(
        `/admin/legal/${selectedSlug}`,
        {
          method: 'PUT',
          body: JSON.stringify({
            title: title.trim(),
            version: version.trim(),
            effectiveDate: effectiveDate.trim() || undefined,
            summary: summary.trim() || undefined,
            contentHtml,
          }),
        },
      );

      if (res?.success) {
        toast.success(`« ${title.trim()} » publié (v${version.trim()}).`);
        await loadData(selectedSlug);
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Erreur lors de la sauvegarde');
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmReset = async () => {
    try {
      setIsResetting(true);
      const res = await fetchApi<{ success: boolean; message: string; document: LegalDocument }>(
        `/admin/legal/${selectedSlug}/reset`,
        { method: 'POST' },
      );

      if (res?.success) {
        toast.success('Document réinitialisé au texte officiel par défaut.');
        setIsResetConfirmOpen(false);
        await loadData(selectedSlug);
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Erreur de réinitialisation');
    } finally {
      setIsResetting(false);
    }
  };

  const insertSnippet = (snippet: string) => {
    const textarea = textareaRef.current;
    if (!textarea || typeof textarea.selectionStart !== 'number') {
      setContentHtml((prev) => (prev ? `${prev}\n\n${snippet}` : snippet));
      return;
    }

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd ?? start;
    const before = contentHtml.slice(0, start);
    const after = contentHtml.slice(end);
    const prefix = before && !before.endsWith('\n') ? '\n\n' : '';
    const suffix = after && !after.startsWith('\n') ? '\n\n' : '';
    const nextValue = `${before}${prefix}${snippet}${suffix}${after}`;
    setContentHtml(nextValue);

    const nextCaret = before.length + prefix.length + snippet.length;
    requestAnimationFrame(() => {
      textarea.focus();
      textarea.setSelectionRange(nextCaret, nextCaret);
    });
  };

  const previewSrcDoc = useMemo(
    () =>
      buildPreviewDocument({
        title,
        version,
        effectiveDate,
        summary,
        contentHtml,
        isDark: resolvedTheme === 'dark',
      }),
    [contentHtml, effectiveDate, resolvedTheme, summary, title, version],
  );

  const renewalCount = (stats?.acceptedOlderVersion ?? 0) + (stats?.unacceptedOrUnknown ?? 0);

  return (
    <AdminShell>
      <div className="w-full space-y-5 pb-10">
        <PageHeader
          title="CGU & Textes Juridiques"
          description="Rédaction, versionnement et suivi d’acceptation des textes légaux de Kanto MG."
          actions={
            <div className="flex items-center gap-2 flex-wrap">
              <a
                href={`/api-proxy/pages/${selectedSlug}?embed=true`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-[var(--card-border)] bg-[var(--card)] hover:bg-[var(--card-hover)] text-[var(--foreground)] transition-colors"
                title="Ouvrir la vue publique telle qu'affichée dans l'application mobile"
              >
                <span>Page publique</span>
                <ArrowUpRight size={12} aria-hidden="true" />
              </a>

              <Button
                variant="outline"
                size="sm"
                onClick={() => loadData(selectedSlug)}
                disabled={isLoading}
              >
                Actualiser
              </Button>
            </div>
          }
        />

        {/* Métriques de conformité */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="p-4 rounded-xl border border-[var(--card-border)] bg-[var(--card)]">
            <div className="text-[11px] text-[var(--text-muted)]">Version CGU active</div>
            <div className="text-lg font-semibold font-mono text-[var(--foreground)] mt-0.5">
              v{stats?.activeVersion || '1.0'}
            </div>
            <div className="text-[11px] text-[var(--text-subtle)] truncate mt-0.5">
              {currentDoc?.effectiveDate || effectiveDate || 'En vigueur'}
            </div>
          </div>

          <div className="p-4 rounded-xl border border-[var(--card-border)] bg-[var(--card)]">
            <div className="text-[11px] text-[var(--text-muted)]">Taux d’acceptation</div>
            <div className="text-lg font-semibold font-mono text-[var(--accent-text)] mt-0.5">
              {stats ? `${stats.acceptanceRate}%` : '—'}
            </div>
            <div className="text-[11px] text-[var(--text-subtle)] mt-0.5">Conformité RGPD</div>
          </div>

          <div className="p-4 rounded-xl border border-[var(--card-border)] bg-[var(--card)]">
            <div className="text-[11px] text-[var(--text-muted)]">Comptes à jour</div>
            <div className="text-lg font-semibold font-mono text-[var(--foreground)] mt-0.5">
              {stats?.acceptedCurrentVersion ?? 0}
            </div>
            <div className="text-[11px] text-[var(--text-subtle)] mt-0.5">
              sur {stats?.totalUsers ?? 0} utilisateurs
            </div>
          </div>

          <div className="p-4 rounded-xl border border-[var(--card-border)] bg-[var(--card)]">
            <div className="text-[11px] text-[var(--text-muted)]">À renouveler</div>
            <div className="text-lg font-semibold font-mono text-[var(--foreground)] mt-0.5">
              {renewalCount}
            </div>
            <div className="text-[11px] text-[var(--text-subtle)] mt-0.5">
              Anciennes versions ou en attente
            </div>
          </div>
        </div>

        {/* Sélecteur de document */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--card-border)] pb-3">
          <div
            role="tablist"
            aria-label="Documents juridiques"
            className="inline-flex items-center p-1 rounded-lg border border-[var(--card-border)] bg-[var(--card)] gap-1 self-start"
          >
            {DOCUMENT_TABS.map((tab) => {
              const isSelected = selectedSlug === tab.slug;
              return (
                <button
                  key={tab.slug}
                  id={`tab-legal-${tab.slug}`}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  aria-controls="panel-legal-editor"
                  onClick={() => handleSelectSlug(tab.slug)}
                  className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition cursor-pointer ${
                    isSelected
                      ? 'bg-[var(--accent)] text-white'
                      : 'text-[var(--text-muted)] hover:text-[var(--foreground)]'
                  }`}
                >
                  <span className="hidden sm:inline">{tab.label}</span>
                  <span className="sm:hidden">{tab.shortLabel}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 text-[11px] text-[var(--text-muted)]">
            {isDirty && (
              <span className="px-2 py-0.5 rounded border border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300 font-medium">
                Modifications non publiées
              </span>
            )}
            <span>
              Dernière publication :{' '}
              {currentDoc?.updatedAt
                ? new Date(currentDoc.updatedAt).toLocaleDateString('fr-FR')
                : '—'}
              {currentDoc?.updatedBy ? ` (${currentDoc.updatedBy})` : ''}
            </span>
          </div>
        </div>

        {/* Corps principal */}
        {isLoading ? (
          <div className="py-16 rounded-xl border border-[var(--card-border)] bg-[var(--card)] flex items-center justify-center gap-2 text-xs text-[var(--text-muted)]">
            <Loader2 size={16} className="animate-spin text-[var(--accent)]" />
            <span>Chargement des textes juridiques…</span>
          </div>
        ) : loadError && documents.length === 0 ? (
          <div className="py-14 px-4 rounded-xl border border-[var(--card-border)] bg-[var(--card)] text-center space-y-2">
            <p className="text-xs text-red-600 dark:text-red-400">{loadError}</p>
            <Button variant="outline" size="sm" onClick={() => loadData(selectedSlug)}>
              Réessayer
            </Button>
          </div>
        ) : (
          <section
            id="panel-legal-editor"
            role="tabpanel"
            aria-labelledby={`tab-legal-${selectedSlug}`}
            className="p-5 rounded-xl border border-[var(--card-border)] bg-[var(--card)] space-y-5"
          >
            {/* Barre de titre document & modes d'aperçu */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-[var(--card-border)] pb-4">
              <div className="flex items-center gap-2.5 min-w-0">
                <h2 className="text-sm font-semibold text-[var(--foreground)] truncate">
                  {title ||
                    (selectedSlug === 'terms'
                      ? "Conditions Générales d'Utilisation"
                      : 'Politique de confidentialité')}
                </h2>
                <span className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-[var(--accent-light)] text-[var(--accent-text)] border border-[var(--accent-border)] shrink-0">
                  v{version || '1.0'}
                </span>
              </div>

              <div
                role="group"
                aria-label="Mode d’affichage de l’éditeur"
                className="inline-flex items-center p-0.5 rounded-lg bg-[var(--input-bg)] border border-[var(--card-border)] text-xs self-start md:self-auto"
              >
                {(
                  [
                    { id: 'edit' as const, label: 'Édition', desktopOnly: false },
                    { id: 'split' as const, label: 'Côte à côte', desktopOnly: true },
                    { id: 'preview-mobile' as const, label: 'Mobile', desktopOnly: false },
                    { id: 'preview-desktop' as const, label: 'Web', desktopOnly: false },
                  ] as const
                ).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    aria-pressed={viewMode === mode.id}
                    onClick={() => setViewMode(mode.id)}
                    className={`${mode.desktopOnly ? 'hidden lg:inline-flex' : 'inline-flex'} px-2.5 py-1 rounded-md font-medium transition cursor-pointer ${
                      viewMode === mode.id
                        ? 'bg-[var(--card)] text-[var(--foreground)] font-semibold shadow-xs'
                        : 'text-[var(--text-muted)] hover:text-[var(--foreground)]'
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              {/* Métadonnées */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <Input
                  label="Titre officiel *"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="ex: Conditions Générales d'Utilisation"
                  required
                />
                <Input
                  label="Numéro de version *"
                  value={version}
                  onChange={(e) => setVersion(e.target.value)}
                  placeholder="1.0"
                  className="font-mono"
                  required
                />
                <Input
                  label="Date d’entrée en vigueur"
                  value={effectiveDate}
                  onChange={(e) => setEffectiveDate(e.target.value)}
                  placeholder="ex: 1er octobre 2026"
                />
              </div>

              <Input
                label="Résumé des modifications (Changelog public)"
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder="ex: Clarification des règles de signalement et protection des données"
              />

              {/* Zone Édition / Aperçu / Côte à côte */}
              <div
                className={
                  viewMode === 'split'
                    ? 'grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch'
                    : 'space-y-2'
                }
              >
                {(viewMode === 'edit' || viewMode === 'split') && (
                  <div className="space-y-2 flex flex-col">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] text-[var(--text-muted)] mr-1">
                          Insérer :
                        </span>
                        {HTML_SNIPPETS.map((item) => (
                          <button
                            key={item.label}
                            type="button"
                            onClick={() => insertSnippet(item.snippet)}
                            className="px-2 py-1 rounded text-[11px] border border-[var(--card-border)] bg-[var(--input-bg)] hover:bg-[var(--card-hover)] text-[var(--foreground)] font-mono transition cursor-pointer"
                          >
                            {item.label}
                          </button>
                        ))}
                      </div>

                      <span className="text-[11px] font-mono text-[var(--text-muted)]">
                        {contentHtml.length} car.
                      </span>
                    </div>

                    <textarea
                      ref={textareaRef}
                      aria-label="Contenu HTML du document juridique"
                      rows={18}
                      value={contentHtml}
                      onChange={(e) => setContentHtml(e.target.value)}
                      className="w-full flex-1 p-3.5 rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--foreground)] text-xs font-mono leading-relaxed focus:outline-none focus:border-[var(--accent)]"
                      placeholder="Saisissez le contenu HTML du document…"
                      required
                    />
                  </div>
                )}

                {viewMode !== 'edit' && (
                  <div
                    className={`rounded-xl border border-[var(--card-border)] bg-[var(--background)] p-4 flex justify-center ${
                      viewMode === 'split' ? 'min-h-[420px]' : ''
                    }`}
                  >
                    <div
                      className="w-full rounded-lg border border-[var(--card-border)] overflow-hidden bg-[var(--card)] shadow-xs"
                      style={{
                        maxWidth: viewMode === 'preview-mobile' ? '375px' : '100%',
                      }}
                    >
                      <iframe
                        title="Aperçu du document juridique"
                        srcDoc={previewSrcDoc}
                        sandbox=""
                        className="w-full h-[540px] border-0"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Actions de publication */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[var(--card-border)]">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setIsResetConfirmOpen(true)}
                  disabled={isResetting || isSaving}
                >
                  Rétablir le texte officiel
                </Button>

                <div className="flex items-center gap-2">
                  {isDirty && currentDoc && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => applyDocumentToForm(currentDoc)}
                      disabled={isSaving}
                    >
                      Annuler les modifications
                    </Button>
                  )}

                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    isLoading={isSaving}
                  >
                    Enregistrer et publier
                  </Button>
                </div>
              </div>
            </form>
          </section>
        )}
      </div>

      {/* Modale confirmation : Réinitialiser au texte officiel */}
      <ConfirmModal
        isOpen={isResetConfirmOpen}
        onClose={() => setIsResetConfirmOpen(false)}
        onConfirm={handleConfirmReset}
        title="Rétablir le texte officiel par défaut ?"
        description={`Le contenu actuel de « ${
          selectedSlug === 'terms' ? 'Conditions d’Utilisation' : 'Politique de confidentialité'
        } » sera remplacé par le texte officiel de référence Kanto.`}
        confirmText="Rétablir"
        variant="warning"
        isLoading={isResetting}
      />

      {/* Modale confirmation : Changement d'onglet avec brouillon non publié */}
      <ConfirmModal
        isOpen={pendingSwitchSlug !== null}
        onClose={() => setPendingSwitchSlug(null)}
        onConfirm={() => {
          if (pendingSwitchSlug) commitSlugSwitch(pendingSwitchSlug);
        }}
        title="Ignorer les modifications non publiées ?"
        description="Vous avez modifié ce document sans le publier. Changer de document annulera vos saisies en cours."
        confirmText="Changer sans enregistrer"
        variant="warning"
      />
    </AdminShell>
  );
}
