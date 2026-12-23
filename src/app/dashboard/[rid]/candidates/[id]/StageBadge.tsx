'use client';
import { useTranslations } from 'next-intl';
import {
  Badge,
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from '@/components/ui';
import { stageKeys, stageKeysLabel, getStageColor } from '@/lib/stages';
import type { ApplicationStage } from '@/db/types';

type StageBadgeProps = {
  stage: ApplicationStage;
};

const stageOrder = ['a', 'b', 'c', 'd', 'e', 'f', 's'];

export function StageBadge({ stage }: StageBadgeProps) {
  const tMessages = useTranslations('CandidateDetails');
  const tStages = useTranslations('Stages');
  const currentStageIndex = stageOrder.indexOf(stage);

  const isPreviousStage = (stageKey: string) => {
    if (stageKey === 'z' || stageKey === 'r') return false;
    const stageIndex = stageOrder.indexOf(stageKey);
    return stageIndex !== -1 && stageIndex < currentStageIndex;
  };

  const regularStages = stageKeys.filter((key) => key !== 'z' && key !== 'r');
  const specialStages = stageKeys.filter((key) => key === 'r' || key === 'z');

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Badge
          className="px-4 py-2 text-sm font-medium rounded-full cursor-help"
          style={{ backgroundColor: getStageColor(stage) }}
        >
          {tStages('stageCode', { stage: stage.toUpperCase() })}
        </Badge>
      </TooltipTrigger>
      <TooltipContent className="max-w-xs p-4">
        <div className="space-y-2.5">
          <div className="font-semibold text-sm mb-3">
            {tMessages('allStages')}
          </div>
          {regularStages.map((stageKey) => {
            const isGrayedOut = isPreviousStage(stageKey);
            return (
              <div
                key={stageKey}
                className={`flex items-center gap-2.5 text-xs ${
                  stageKey === stage ? 'font-bold' : ''
                } ${isGrayedOut ? 'opacity-40' : ''}`}
              >
                <span
                  className="w-6 h-6 rounded flex items-center justify-center text-white font-medium text-xs shrink-0"
                  style={{
                    backgroundColor: getStageColor(
                      stageKey as ApplicationStage
                    ),
                  }}
                >
                  {stageKey.toUpperCase()}
                </span>
                <span>{tStages(stageKeysLabel[stageKey])}</span>
              </div>
            );
          })}

          {specialStages.length > 0 && (
            <>
              <div className="border-t border-border/50 my-3" />
              {specialStages.map((stageKey) => (
                <div
                  key={stageKey}
                  className={`flex items-center gap-2.5 text-xs ${
                    stageKey === stage ? 'font-bold' : ''
                  }`}
                >
                  <span
                    className="w-6 h-6 rounded flex items-center justify-center text-white font-medium text-xs shrink-0"
                    style={{
                      backgroundColor: getStageColor(
                        stageKey as ApplicationStage
                      ),
                    }}
                  >
                    {stageKey.toUpperCase()}
                  </span>
                  <span>{tStages(stageKeysLabel[stageKey])}</span>
                </div>
              ))}
            </>
          )}
        </div>
      </TooltipContent>
    </Tooltip>
  );
}
