import type { BetaEmailTemplate } from '@/services/beta-testers.service';

export type BetaActiveTab =
  | 'participants'
  | 'groups'
  | 'versions'
  | 'feedbacks'
  | 'templates'
  | 'automations';

export const TESTER_STATUS_LABELS: Record<string, string> = {
  PENDING: 'En attente',
  APPROVED: 'Approuvé',
  INVITED: 'Invité',
  REJECTED: 'Refusé',
};

export const CONFIRMATION_STATUS_LABELS: Record<string, string> = {
  INSCRIT: 'Inscrit',
  EN_ATTENTE: 'En attente',
  CONFIRME: 'Confirmé',
  VERIFIE: 'Vérifié',
  INSTALLE: 'Installé',
  INACTIF: 'Désinscrit',
};

export const PLATFORM_STATUS_LABELS: Record<string, string> = {
  NOT_REQUIRED: 'Non requis',
  PENDING: 'En attente',
  INVITED: 'Invité',
  ACTIVE: 'Actif',
};

export const FEEDBACK_CATEGORY_LABELS: Record<string, string> = {
  BUG: 'Bug',
  UI_UX: 'Interface & UX',
  PERFORMANCE: 'Performance',
  SUGGESTION: 'Suggestion',
};

export const FEEDBACK_STATUS_LABELS: Record<string, string> = {
  NEW: 'Nouveau',
  IN_PROGRESS: 'En cours',
  RESOLVED: 'Résolu',
  REJECTED: 'Rejeté',
  CLOSED: 'Fermé',
};

export const FEEDBACK_PRIORITY_LABELS: Record<string, string> = {
  LOW: 'Faible',
  MEDIUM: 'Moyenne',
  HIGH: 'Haute',
  CRITICAL: 'Critique',
};

export const VERSION_STATUS_LABELS: Record<string, string> = {
  DRAFT: 'Brouillon',
  ACTIVE: 'Active',
  EXPIRED: 'Expirée',
  ARCHIVED: 'Archivée',
};

export function formatShortDate(iso?: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(iso?: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Génère un aperçu HTML isolé reprenant la charte minimaliste des e-mails Kanto MG.
 */
export function buildBetaTemplatePreviewHtml(
  tpl: Pick<
    BetaEmailTemplate,
    | 'subject'
    | 'title'
    | 'contentHtml'
    | 'buttonText'
    | 'buttonUrl'
    | 'secondaryButtonText'
    | 'secondaryButtonUrl'
  >,
): string {
  const sampleBody = (tpl.contentHtml || '')
    .replace(/\{\{userName\}\}/g, 'Rasoa')
    .replace(/\{\{platform\}\}/g, 'Android & iOS')
    .replace(/\{\{appVersion\}\}/g, 'v0.0.32')
    .replace(/\{\{downloadLink\}\}/g, 'https://play.google.com/store/apps/details?id=com.devengalere.kantomg')
    .replace(/\{\{testFlightLink\}\}/g, 'https://testflight.apple.com/join/kantomg');

  const sampleTitle = (tpl.title || '').replace(/\{\{userName\}\}/g, 'Rasoa');
  const primaryBtn =
    tpl.buttonText?.trim()
      ? `<p style="margin:24px 0 12px;"><a href="${escapeHtml(tpl.buttonUrl || '#')}" style="display:inline-block;padding:11px 20px;background:#4A6741;color:#FFFFFF;text-decoration:none;border-radius:6px;font-weight:600;font-size:14px;">${escapeHtml(tpl.buttonText)}</a></p>`
      : '';
  const secondaryBtn =
    tpl.secondaryButtonText?.trim()
      ? `<p style="margin:0 0 16px;"><a href="${escapeHtml(tpl.secondaryButtonUrl || '#')}" style="display:inline-block;padding:9px 18px;border:1px solid #D4D2C9;color:#1A1A1A;text-decoration:none;border-radius:6px;font-weight:600;font-size:13px;">${escapeHtml(tpl.secondaryButtonText)}</a></p>`
      : '';

  return `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="utf-8" />
  <style>
    body { margin:0; padding:24px 16px; background:#F5F4F0; color:#1A1A1A; font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif; font-size:14px; line-height:1.65; }
    .card { max-width:560px; margin:0 auto; background:#FFFFFF; border:1px solid #E5E3DC; border-radius:8px; padding:28px; }
    .brand { font-size:12px; font-weight:700; letter-spacing:0.06em; text-transform:uppercase; color:#4A6741; margin-bottom:14px; }
    h1 { font-size:19px; line-height:1.35; margin:0 0 16px; color:#1A1A1A; }
    p { margin:0 0 12px; }
    a { color:#4A6741; }
    .footer { margin-top:24px; padding-top:14px; border-top:1px solid #ECEAE3; font-size:12px; color:#6E6D68; }
  </style>
</head>
<body>
  <div class="card">
    <div class="brand">Kanto MG — Programme Bêta</div>
    <h1>${escapeHtml(sampleTitle || tpl.subject || 'Aperçu du modèle')}</h1>
    <div>${sampleBody}</div>
    ${primaryBtn}
    ${secondaryBtn}
    <div class="footer">Objet : ${escapeHtml(tpl.subject || '')}</div>
  </div>
</body>
</html>`;
}
