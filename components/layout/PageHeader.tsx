'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft, LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/Button';

export interface PageHeaderProps {
  title: string;
  description?: string;
  icon?: LucideIcon;
  backHref?: string;
  badge?: React.ReactNode;
  actions?: React.ReactNode;
  primaryAction?: {
    label: string;
    onClick?: () => void;
    href?: string;
    icon?: React.ReactNode;
  };
}

/**
 * En-tête standardisé de page d'administration : hiérarchie typographique sobre sans boîte d'icône superflue.
 */
export function PageHeader({
  title,
  description,
  backHref,
  badge,
  actions,
  primaryAction,
}: PageHeaderProps) {
  return (
    <div
      className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 pb-5 mb-2 border-b"
      style={{ borderColor: 'var(--card-border)' }}
    >
      <div className="flex items-start gap-3">
        {backHref && (
          <Link
            href={backHref}
            className="p-1.5 rounded-lg transition-colors mt-0.5 hover:bg-[var(--card-hover)]"
            style={{
              border: '1px solid var(--card-border)',
              color: 'var(--text-muted)',
              background: 'var(--card)',
            }}
            title="Retour"
          >
            <ArrowLeft size={15} />
          </Link>
        )}

        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1
              className="text-xl font-semibold tracking-tight leading-tight"
              style={{ color: 'var(--foreground)' }}
            >
              {title}
            </h1>
            {badge}
          </div>
          {description && (
            <p
              className="text-xs mt-1 max-w-2xl leading-relaxed"
              style={{ color: 'var(--text-muted)' }}
            >
              {description}
            </p>
          )}
        </div>
      </div>

      {(actions || primaryAction) && (
        <div className="flex items-center gap-2 shrink-0">
          {actions}
          {primaryAction &&
            (primaryAction.href ? (
              <Link href={primaryAction.href}>
                <Button size="sm" leftIcon={primaryAction.icon}>
                  {primaryAction.label}
                </Button>
              </Link>
            ) : (
              <Button size="sm" onClick={primaryAction.onClick} leftIcon={primaryAction.icon}>
                {primaryAction.label}
              </Button>
            ))}
        </div>
      )}
    </div>
  );
}
