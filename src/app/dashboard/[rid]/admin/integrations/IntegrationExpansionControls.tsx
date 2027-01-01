'use client';

import { useTranslations } from 'next-intl';
import { ChevronsDownUp, ChevronsUpDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useHealthChecks } from './HealthCheckProvider';

export function IntegrationExpansionControls() {
  const t = useTranslations('Admin');
  const { setAllExpanded } = useHealthChecks();

  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={() => setAllExpanded(true)}
      >
        <ChevronsUpDown className="size-4" />
        {t('expandAll')}
      </Button>

      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={() => setAllExpanded(false)}
      >
        <ChevronsDownUp className="size-4" />
        {t('collapseAll')}
      </Button>
    </div>
  );
}
