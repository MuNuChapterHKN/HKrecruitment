'use client';

import { useState, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { ArrowLeft, Bot } from 'lucide-react';
import {
  Button,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  Separator,
} from '@/components/ui';
import { DialogDescription } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { stageKeys, stageMetadata, getStageOrder } from '@/lib/stages';
import type { ApplicationStage } from '@/db/types';
import { stageResponsibilityIcons } from './stage-icons';

type StageWorkflowDialogProps = {
  currentStage?: ApplicationStage;
  children: ReactNode;
};

const regularStages = stageKeys
  .flatMap((stage) => {
    const order = getStageOrder(stage);
    return order === null ? [] : [{ stage, order }];
  })
  .sort((a, b) => a.order - b.order)
  .map(({ stage }) => stage);

const specialStages = stageKeys.filter(
  (stage) => getStageOrder(stage) === null
);

export function StageWorkflowDialog({
  currentStage,
  children,
}: StageWorkflowDialogProps) {
  const t = useTranslations('Stages');

  const [selectedStage, setSelectedStage] = useState<ApplicationStage>(
    currentStage ?? 'a'
  );

  const [showMobileDetails, setShowMobileDetails] = useState(false);

  const metadata = stageMetadata[selectedStage];
  const ResponsibilityIcon = stageResponsibilityIcons[metadata.responsibility];

  function handleOpenChange(open: boolean) {
    if (open) {
      setSelectedStage(currentStage ?? 'a');
      setShowMobileDetails(false);
    }
  }

  function selectStage(stage: ApplicationStage) {
    setSelectedStage(stage);
    setShowMobileDetails(true);
  }

  function renderStage(stage: ApplicationStage) {
    const entry = stageMetadata[stage];
    const Icon = stageResponsibilityIcons[entry.responsibility];
    const isCurrent = stage === currentStage;
    const isSelected = stage === selectedStage;

    return (
      <li key={stage}>
        <button
          type="button"
          aria-pressed={isSelected}
          aria-current={isCurrent ? 'step' : undefined}
          onClick={() => selectStage(stage)}
          className={cn(
            'flex w-full items-center gap-3 rounded-md border border-transparent p-2.5 text-left transition-colors',
            'hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            isSelected && 'border-border bg-muted'
          )}
        >
          <span
            className="flex size-8 shrink-0 items-center justify-center rounded-md text-sm font-semibold text-white"
            style={{ backgroundColor: entry.color }}
          >
            {stage.toUpperCase()}
          </span>

          <span className="min-w-0 flex-1">
            <span className="block text-sm font-medium">{t(entry.label)}</span>
            {isCurrent && (
              <span className="block text-xs text-muted-foreground">
                {t('currentStage')}
              </span>
            )}
          </span>

          <Icon
            aria-hidden="true"
            className="size-4 shrink-0 text-muted-foreground"
          />
          <span className="sr-only">
            {t(`responsibilities.${entry.responsibility}`)}
          </span>
        </button>
      </li>
    );
  }

  return (
    <Dialog onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>{children}</DialogTrigger>

      <DialogContent className="flex max-h-[85dvh] flex-col gap-4 sm:max-w-4xl">
        <DialogHeader className="pr-6">
          <DialogTitle>{t('workflowTitle')}</DialogTitle>
          <DialogDescription>{t('workflowDescription')}</DialogDescription>
        </DialogHeader>

        <Separator />

        <div className="grid min-h-0 flex-1 gap-6 overflow-hidden md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <nav
            aria-label={t('workflowTitle')}
            className={cn(
              'min-h-0 overflow-y-auto md:block md:border-r md:pr-4',
              showMobileDetails && 'hidden'
            )}
          >
            <h3 className="mb-2 text-xs font-medium text-muted-foreground">
              {t('regularStages')}
            </h3>

            <ol className="space-y-1">{regularStages.map(renderStage)}</ol>

            <Separator className="my-4" />

            <h3 className="mb-2 text-xs font-medium text-muted-foreground">
              {t('specialStages')}
            </h3>

            <ul className="space-y-1">{specialStages.map(renderStage)}</ul>
          </nav>

          <section
            aria-labelledby="selected-stage-title"
            className={cn(
              'min-h-0 min-w-0 space-y-5 overflow-y-auto md:block',
              !showMobileDetails && 'hidden'
            )}
          >
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="md:hidden"
              onClick={() => setShowMobileDetails(false)}
            >
              <ArrowLeft className="size-4" />
              {t('backToStages')}
            </Button>

            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <span
                  className="flex size-10 shrink-0 items-center justify-center rounded-lg font-semibold text-white"
                  style={{ backgroundColor: metadata.color }}
                >
                  {selectedStage.toUpperCase()}
                </span>

                <div>
                  <h3
                    id="selected-stage-title"
                    className="text-lg font-semibold"
                  >
                    {t(metadata.label)}
                  </h3>
                  {selectedStage === currentStage && (
                    <p className="text-xs text-muted-foreground">
                      {t('currentStage')}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <ResponsibilityIcon aria-hidden="true" className="size-4" />
                {t(`responsibilities.${metadata.responsibility}`)}
              </div>
            </div>

            <Separator />

            <div className="space-y-1.5">
              <h4 className="text-sm font-semibold">{t('purpose')}</h4>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {t(`descriptions.${selectedStage}.purpose`)}
              </p>
            </div>

            <div className="space-y-1.5">
              <h4 className="text-sm font-semibold">{t('expectedAction')}</h4>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {t(`descriptions.${selectedStage}.expectedAction`)}
              </p>
            </div>

            <div className="space-y-1.5">
              <h4 className="flex items-center gap-2 text-sm font-semibold">
                <Bot aria-hidden="true" className="size-4" />
                {t('automation')}
              </h4>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {t(`descriptions.${selectedStage}.automation`)}
              </p>
            </div>
          </section>
        </div>
      </DialogContent>
    </Dialog>
  );
}
