'use client';

import { useTranslations } from 'next-intl';
import { Info } from 'lucide-react';
import { Button } from '@/components/ui';
import { StageWorkflowDialog } from '@/components/stages/StageWorkflowDialog';
import { getStageColor } from '@/lib/stages';
import type { ApplicationStage } from '@/db/types';

type StageBadgeProps = {
  stage: ApplicationStage;
};

export function StageBadge({ stage }: StageBadgeProps) {
  const t = useTranslations('Stages');

  return (
    <StageWorkflowDialog currentStage={stage}>
      <Button
        className="rounded-full px-4 font-medium text-white"
        style={{ backgroundColor: getStageColor(stage) }}
      >
        {t('stageCode', { stage: stage.toUpperCase() })}
        <Info aria-hidden="true" className="size-4" />
      </Button>
    </StageWorkflowDialog>
  );
}
