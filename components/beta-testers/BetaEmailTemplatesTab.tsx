'use client';

import React, { useState, useMemo, useRef } from 'react';
import type { BetaEmailTemplate } from '@/services/beta-testers.service';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { buildBetaTemplatePreviewHtml } from './BetaTestersConstants';

const TEMPLATE_VARIABLES = [
  '{{userName}}',
  '{{platform}}',
  '{{downloadLink}}',
  '{{testFlightLink}}',
  '{{appVersion}}',
] as const;

interface BetaEmailTemplatesTabProps {
  templates: BetaEmailTemplate[];
  selectedCode: string;
  onSelectTemplate: (tpl: BetaEmailTemplate) => void;
  subject: string;
  onSubjectChange: (v: string) => void;
  title: string;
  onTitleChange: (v: string) => void;
  contentHtml: string;
  onContentHtmlChange: (v: string) => void;
  buttonText: string;
  onButtonTextChange: (v: string) => void;
  buttonUrl: string;
  onButtonUrlChange: (v: string) => void;
  secondaryButtonText: string;
  onSecondaryButtonTextChange: (v: string) => void;
  secondaryButtonUrl: string;
  onSecondaryButtonUrlChange: (v: string) => void;
  onSaveTemplate: () => Promise<void>;
  testEmail: string;
  onTestEmailChange: (v: string) => void;
  isSendingTestEmail: boolean;
  onSendTestEmail: () => Promise<void>;
}

export function BetaEmailTemplatesTab({
  templates,
  selectedCode,
  onSelectTemplate,
  subject,
  onSubjectChange,
  title,
  onTitleChange,
  contentHtml,
  onContentHtmlChange,
  buttonText,
  onButtonTextChange,
  buttonUrl,
  onButtonUrlChange,
  secondaryButtonText,
  onSecondaryButtonTextChange,
  secondaryButtonUrl,
  onSecondaryButtonUrlChange,
  onSaveTemplate,
  testEmail,
  onTestEmailChange,
  isSendingTestEmail,
  onSendTestEmail,
}: BetaEmailTemplatesTabProps) {
  const [viewMode, setViewMode] = useState<'edit' | 'preview'>('edit');
  const [isSaving, setIsSaving] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const previewHtml = useMemo(
    () =>
      buildBetaTemplatePreviewHtml({
        subject,
        title,
        contentHtml,
        buttonText,
        buttonUrl,
        secondaryButtonText,
        secondaryButtonUrl,
      }),
    [
      buttonText,
      buttonUrl,
      contentHtml,
      secondaryButtonText,
      secondaryButtonUrl,
      subject,
      title,
    ],
  );

  const insertVariable = (token: string) => {
    const textarea = textareaRef.current;
    if (!textarea || typeof textarea.selectionStart !== 'number') {
      onContentHtmlChange(`${contentHtml}${token}`);
      return;
    }
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd ?? start;
    const next = `${contentHtml.slice(0, start)}${token}${contentHtml.slice(end)}`;
    onContentHtmlChange(next);
    const nextPos = start + token.length;
    requestAnimationFrame(() => {
      textarea.focus();
      textarea.setSelectionRange(nextPos, nextPos);
    });
  };

  const handleSave = async () => {
    try {
      setIsSaving(true);
      await onSaveTemplate();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[280px_minmax(0,1fr)] gap-5 items-start">
      {/* Liste des modèles */}
      <div className="rounded-xl border border-[var(--card-border)] bg-[var(--card)] p-2.5 space-y-1">
        <div className="px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          Modèles ({templates.length})
        </div>
        {templates.length === 0 ? (
          <div className="px-2.5 py-4 text-xs text-[var(--text-muted)]">
            Aucun modèle chargé.
          </div>
        ) : (
          templates.map((tpl) => {
            const isActive = selectedCode === tpl.code;
            return (
              <button
                key={tpl.code}
                type="button"
                onClick={() => onSelectTemplate(tpl)}
                className={`w-full text-left px-3 py-2 rounded-lg text-xs transition flex items-center justify-between gap-2 cursor-pointer border ${
                  isActive
                    ? 'border-[var(--accent)] bg-[var(--accent-light)] text-[var(--accent-text)] font-semibold'
                    : 'border-transparent text-[var(--foreground)] hover:bg-[var(--card-hover)]'
                }`}
              >
                <span className="truncate">{tpl.name}</span>
                <span className="text-[10px] font-mono text-[var(--text-muted)] shrink-0">
                  {tpl.code}
                </span>
              </button>
            );
          })
        )}
      </div>

      {/* Éditeur / Aperçu */}
      <div className="rounded-xl border border-[var(--card-border)] bg-[var(--card)] p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[var(--card-border)]">
          <div>
            <h3 className="text-sm font-semibold text-[var(--foreground)]">
              Modèle : <span className="font-mono">{selectedCode}</span>
            </h3>
            <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
              Cliquez sur une variable pour l’insérer dans le corps du message.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex items-center p-0.5 rounded-lg border border-[var(--card-border)] bg-[var(--input-bg)] text-xs">
              <button
                type="button"
                aria-pressed={viewMode === 'edit'}
                onClick={() => setViewMode('edit')}
                className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                  viewMode === 'edit'
                    ? 'bg-[var(--card)] text-[var(--foreground)] font-semibold'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                Édition
              </button>
              <button
                type="button"
                aria-pressed={viewMode === 'preview'}
                onClick={() => setViewMode('preview')}
                className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                  viewMode === 'preview'
                    ? 'bg-[var(--card)] text-[var(--foreground)] font-semibold'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                Aperçu HTML
              </button>
            </div>

            <Button variant="primary" size="sm" onClick={handleSave} isLoading={isSaving}>
              Enregistrer
            </Button>
          </div>
        </div>

        {viewMode === 'preview' ? (
          <div className="rounded-lg border border-[var(--card-border)] bg-[var(--background)] p-3">
            <iframe
              title="Aperçu du modèle d’e-mail bêta"
              srcDoc={previewHtml}
              sandbox=""
              className="w-full h-[460px] border-0 rounded"
            />
          </div>
        ) : (
          <div className="space-y-3.5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <Input
                label="Objet de l’e-mail"
                value={subject}
                onChange={(e) => onSubjectChange(e.target.value)}
              />
              <Input
                label="Titre d’accroche"
                value={title}
                onChange={(e) => onTitleChange(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="beta-template-body"
                  className="text-xs font-medium text-[var(--foreground)]"
                >
                  Corps du message (HTML)
                </label>
                <div className="flex flex-wrap gap-1">
                  {TEMPLATE_VARIABLES.map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => insertVariable(v)}
                      className="px-2 py-0.5 rounded text-[10px] font-mono border border-[var(--card-border)] bg-[var(--input-bg)] hover:bg-[var(--card-hover)] text-[var(--foreground)] cursor-pointer"
                    >
                      {v}
                    </button>
                  ))}
                </div>
              </div>
              <textarea
                id="beta-template-body"
                ref={textareaRef}
                rows={7}
                value={contentHtml}
                onChange={(e) => onContentHtmlChange(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--foreground)] focus:outline-none focus:border-[var(--accent)]"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <Input
                label="Bouton principal — Libellé"
                value={buttonText}
                onChange={(e) => onButtonTextChange(e.target.value)}
              />
              <Input
                label="Bouton principal — URL"
                value={buttonUrl}
                onChange={(e) => onButtonUrlChange(e.target.value)}
                className="font-mono"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <Input
                label="Bouton secondaire — Libellé (optionnel)"
                value={secondaryButtonText}
                onChange={(e) => onSecondaryButtonTextChange(e.target.value)}
              />
              <Input
                label="Bouton secondaire — URL (optionnel)"
                value={secondaryButtonUrl}
                onChange={(e) => onSecondaryButtonUrlChange(e.target.value)}
                className="font-mono"
              />
            </div>
          </div>
        )}

        {/* Envoi de test */}
        <div className="pt-3 border-t border-[var(--card-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <span className="text-[11px] text-[var(--text-muted)]">
            Tester la délivrabilité réelle de ce modèle via Resend :
          </span>
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <input
              type="email"
              aria-label="Adresse e-mail pour le test"
              placeholder="admin@kanto.mg"
              value={testEmail}
              onChange={(e) => onTestEmailChange(e.target.value)}
              className="flex-1 sm:w-56 px-3 py-1.5 text-xs rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--foreground)] focus:outline-none focus:border-[var(--accent)]"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onSendTestEmail}
              isLoading={isSendingTestEmail}
            >
              Envoyer un test
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
