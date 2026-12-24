'use client';

import { useAtom } from 'jotai';
import { RESET } from 'jotai/utils';
import { Archive, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import {
  applicantsFiltersAtom,
  hasActiveApplicantsFilters,
} from '@/state/applicantsFiltersAtoms';
import { STAGES } from '@/lib/stage-keys';
import {
  stageKeysLabel,
  getStageColor,
  stageResponsibilityKeys,
  type StageResponsibility,
} from '@/lib/stages';
import { stageResponsibilityIcons } from '@/components/stages/stage-icons';
import { degreeLevels } from '@/lib/degrees';
import { useTranslations } from 'next-intl';
import type { ApplicationStage, DegreeLevel } from '@/db/types';
import { SearchInput } from './SearchInput';
import { FilterPopover } from './FilterPopover';

export function ApplicantsFilters() {
  const tMessages = useTranslations('Applicants');
  const tStages = useTranslations('Stages');
  const tDegrees = useTranslations('Degrees');

  const stageOptions = STAGES.map((stage) => ({
    value: stage,
    label: tStages(stageKeysLabel[stage]),
    leading: (
      <span
        className="flex size-6 shrink-0 items-center justify-center rounded-md text-xs font-semibold text-white"
        style={{ backgroundColor: getStageColor(stage) }}
      >
        {stage.toUpperCase()}
      </span>
    ),
  }));

  const responsibilityOptions = stageResponsibilityKeys.map(
    (responsibility) => ({
      value: responsibility,
      label: tStages(`responsibilities.${responsibility}`),
      icon: stageResponsibilityIcons[responsibility],
    })
  );

  const degreeOptions = degreeLevels.map((d) => ({
    value: d,
    label: tDegrees(d),
  }));

  const [filters, setFilters] = useAtom(applicantsFiltersAtom);

  const hasActive = hasActiveApplicantsFilters(filters);

  return (
    <div className="flex flex-col gap-3 mb-6">
      <div className="flex flex-wrap items-center gap-2">
        <SearchInput />

        <FilterPopover<ApplicationStage>
          label={tMessages('stage')}
          options={stageOptions}
          selected={filters.stages}
          onChange={(stages) => setFilters((p) => ({ ...p, stages }))}
          width="w-[310px]"
        />

        <FilterPopover<StageResponsibility>
          label={tMessages('stageResponsibility')}
          options={responsibilityOptions}
          selected={filters.responsibilities}
          onChange={(responsibilities) =>
            setFilters((p) => ({ ...p, responsibilities }))
          }
          width="w-[240px]"
        />

        <FilterPopover<DegreeLevel>
          label={tMessages('degree')}
          options={degreeOptions}
          selected={filters.degreeLevels}
          onChange={(degreeLevels) =>
            setFilters((p) => ({ ...p, degreeLevels }))
          }
        />

        <div className="flex items-center gap-2 ml-1">
          <Switch
            id="show-archived"
            checked={filters.showArchived}
            onCheckedChange={(showArchived) =>
              setFilters((p) => ({ ...p, showArchived }))
            }
          />
          <Label
            htmlFor="show-archived"
            className="text-sm font-normal cursor-pointer flex items-center gap-1.5"
          >
            <Archive className="h-3.5 w-3.5" />
            {tMessages('archived')}
          </Label>
        </div>

        {hasActive && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setFilters(RESET)}
            className="h-9 text-muted-foreground"
          >
            <X className="h-4 w-4 mr-1" />
            {tMessages('clearAll')}
          </Button>
        )}
      </div>
    </div>
  );
}
