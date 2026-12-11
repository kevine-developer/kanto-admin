'use client';

import React, { useState } from 'react';
import { Loader2 } from 'lucide-react';
import type { BetaAutomationConfig } from '@/services/beta-testers.service';
import { Button } from '@/components/ui/Button';
import { Input, Select, Textarea } from '@/components/ui/Input';

interface BetaAutomationsTabProps {
  config: BetaAutomationConfig | null;
  isLoading: boolean;
  onRetry: () => void;
  onToggleAutomation: (partial: Partial<BetaAutomationConfig>) => Promise<void>;
  onSaveConfig: (payload: Partial<BetaAutomationConfig>) => Promise<void>;
}

const AVAILABILITY_ANDROID_OPTIONS = [
  { label: 'Programme Bêta ouvert (Closed Testing)', value: 'BETA_OPEN' },
  { label: 'Version publique disponible (Google Play)', value: 'PUBLIC' },
  { label: 'Bêta fermée (complet)', value: 'BETA_CLOSED' },
  { label: 'En attente de validation Google', value: 'PENDING' },
  { label: 'Temporairement indisponible', value: 'UNAVAILABLE' },
];

const AVAILABILITY_IOS_OPTIONS = [
  { label: 'Programme Bêta ouvert (Apple TestFlight)', value: 'BETA_OPEN' },
  { label: 'Version publique disponible (App Store)', value: 'PUBLIC' },
  { label: 'Bêta fermée (complet)', value: 'BETA_CLOSED' },
  { label: 'En attente de validation Apple', value: 'PENDING' },
  { label: 'Temporairement indisponible', value: 'UNAVAILABLE' },
];

export function BetaAutomationsTab({
  config,
  isLoading,
  onRetry,
  onToggleAutomation,
  onSaveConfig,
}: BetaAutomationsTabProps) {
  const [playStoreWebLink, setPlayStoreWebLink] = useState(config?.playStoreWebLink || '');
  const [playStoreAppLink, setPlayStoreAppLink] = useState(config?.playStoreAppLink || '');
  const [testFlightPublicLink, setTestFlightPublicLink] = useState(
    config?.testFlightPublicLink || '',
  );
  const [appStorePublicLink, setAppStorePublicLink] = useState(config?.appStorePublicLink || '');
  const [supportEmail, setSupportEmail] = useState(config?.supportEmail || '');
  const [androidAvailability, setAndroidAvailability] = useState(
    config?.androidAvailability || 'BETA_OPEN',
  );
  const [iosAvailability, setIosAvailability] = useState(config?.iosAvailability || 'BETA_OPEN');
  const [reminderIntervalDays, setReminderIntervalDays] = useState(
    config?.reminderIntervalDays ?? 3,
  );
  const [feedbackRequestDays, setFeedbackRequestDays] = useState(
    config?.feedbackRequestDays ?? 7,
  );
  const [instructionsAndroid, setInstructionsAndroid] = useState(config?.instructionsAndroid || '');
  const [instructionsIos, setInstructionsIos] = useState(config?.instructionsIos || '');
  const [isSaving, setIsSaving] = useState(false);

  if (isLoading) {
    return (
      <div className="py-14 rounded-xl border border-[var(--card-border)] bg-[var(--card)] flex items-center justify-center gap-2 text-xs text-[var(--text-muted)]">
        <Loader2 size={16} className="animate-spin text-[var(--accent)]" />
        <span>Chargement de la configuration bêta…</span>
      </div>
    );
  }

  if (!config) {
    return (
      <div className="py-12 px-4 rounded-xl border border-[var(--card-border)] bg-[var(--card)] text-center space-y-2">
        <p className="text-xs text-[var(--text-muted)]">
          Impossible de charger les paramètres d’automatisation.
        </p>
        <Button variant="outline" size="sm" onClick={onRetry}>
          Réessayer
        </Button>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setIsSaving(true);
      await onSaveConfig({
        playStoreWebLink: playStoreWebLink.trim(),
        playStoreAppLink: playStoreAppLink.trim(),
        testFlightPublicLink: testFlightPublicLink.trim() || null,
        appStorePublicLink: appStorePublicLink.trim() || null,
        supportEmail: supportEmail.trim(),
        androidAvailability,
        iosAvailability,
        reminderIntervalDays: Math.max(1, Number(reminderIntervalDays) || 3),
        feedbackRequestDays: Math.max(1, Number(feedbackRequestDays) || 7),
        instructionsAndroid: instructionsAndroid.trim() || null,
        instructionsIos: instructionsIos.trim() || null,
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[340px_minmax(0,1fr)] gap-5 items-start">
      {/* Colonne gauche : Déclencheurs automatiques */}
      <section className="rounded-xl border border-[var(--card-border)] bg-[var(--card)] p-5 space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-[var(--foreground)]">
            Automatisations d’envoi
          </h3>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Déclenchement immédiat lors des inscriptions, approbations et sorties de builds.
          </p>
        </div>

        <div className="divide-y divide-[var(--card-border)]">
          {[
            {
              key: 'autoConfirmRegistration' as const,
              title: 'Confirmation d’inscription',
              desc: 'Envoie un e-mail dès la soumission du formulaire bêta.',
              checked: config.autoConfirmRegistration,
            },
            {
              key: 'autoInviteOnApproval' as const,
              title: 'Invitation dès approbation',
              desc: 'Expédie le lien Play Store / TestFlight dès passage à « Approuvé ».',
              checked: config.autoInviteOnApproval,
            },
            {
              key: 'autoNotifyNewVersions' as const,
              title: 'Annonce des nouvelles versions',
              desc: 'Notifie les testeurs compatibles lors de la publication d’un build.',
              checked: config.autoNotifyNewVersions,
            },
          ].map((item) => (
            <label
              key={item.key}
              className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-3 cursor-pointer"
            >
              <div>
                <div className="text-xs font-semibold text-[var(--foreground)]">{item.title}</div>
                <div className="text-[11px] text-[var(--text-muted)] mt-0.5">{item.desc}</div>
              </div>
              <input
                type="checkbox"
                checked={item.checked}
                onChange={(e) => onToggleAutomation({ [item.key]: e.target.checked })}
                className="mt-0.5 rounded accent-[var(--accent)] cursor-pointer"
              />
            </label>
          ))}
        </div>
      </section>

      {/* Colonne droite : Disponibilités, liens & guides portail */}
      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-[var(--card-border)] bg-[var(--card)] p-5 space-y-4"
      >
        <div>
          <h3 className="text-sm font-semibold text-[var(--foreground)]">
            Disponibilité stores, liens et relances
          </h3>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Alimente directement le portail public (/download) et les variables des e-mails bêta.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Select
            label="Disponibilité Android"
            value={androidAvailability}
            onChange={(e) => setAndroidAvailability(e.target.value)}
            options={AVAILABILITY_ANDROID_OPTIONS}
          />
          <Select
            label="Disponibilité Apple iOS"
            value={iosAvailability}
            onChange={(e) => setIosAvailability(e.target.value)}
            options={AVAILABILITY_IOS_OPTIONS}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <Input
            label="Lien Web Opt-in Google Play (Testing)"
            value={playStoreWebLink}
            onChange={(e) => setPlayStoreWebLink(e.target.value)}
            placeholder="https://play.google.com/apps/testing/..."
            className="font-mono"
          />
          <Input
            label="Lien Fiche Google Play Store"
            value={playStoreAppLink}
            onChange={(e) => setPlayStoreAppLink(e.target.value)}
            placeholder="https://play.google.com/store/apps/details?id=..."
            className="font-mono"
          />
          <Input
            label="Lien public TestFlight (iOS)"
            value={testFlightPublicLink}
            onChange={(e) => setTestFlightPublicLink(e.target.value)}
            placeholder="https://testflight.apple.com/join/..."
            className="font-mono"
          />
          <Input
            label="Lien public App Store"
            value={appStorePublicLink}
            onChange={(e) => setAppStorePublicLink(e.target.value)}
            placeholder="https://apps.apple.com/app/..."
            className="font-mono"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Input
            label="E-mail support bêta"
            type="email"
            value={supportEmail}
            onChange={(e) => setSupportEmail(e.target.value)}
            placeholder="support@kanto.mg"
          />
          <Input
            label="Relance invitation (jours)"
            type="number"
            min={1}
            value={String(reminderIntervalDays)}
            onChange={(e) => setReminderIntervalDays(Number(e.target.value))}
            className="font-mono"
          />
          <Input
            label="Demande d’avis (jours)"
            type="number"
            min={1}
            value={String(feedbackRequestDays)}
            onChange={(e) => setFeedbackRequestDays(Number(e.target.value))}
            className="font-mono"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <Textarea
            label="Instructions Android (portail public)"
            rows={3}
            value={instructionsAndroid}
            onChange={(e) => setInstructionsAndroid(e.target.value)}
            placeholder="Étapes d’installation Android…"
          />
          <Textarea
            label="Instructions iOS (portail public)"
            rows={3}
            value={instructionsIos}
            onChange={(e) => setInstructionsIos(e.target.value)}
            placeholder="Étapes d’installation iOS…"
          />
        </div>

        <div className="pt-3 border-t border-[var(--card-border)] flex justify-end">
          <Button type="submit" variant="primary" size="sm" isLoading={isSaving}>
            Enregistrer la configuration
          </Button>
        </div>
      </form>
    </div>
  );
}
