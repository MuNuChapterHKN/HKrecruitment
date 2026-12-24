import { atom } from 'jotai';
import { atomWithStorage, createJSONStorage, RESET } from 'jotai/utils';
import { AREAS } from '@/db/schema';
import type { ApplicationStage, DegreeLevel } from '@/db/types';
import type { StageResponsibility } from '@/lib/stages';

export type Area = (typeof AREAS)[number];

export type ApplicantsFilters = {
  search: string;
  stages: ApplicationStage[];
  responsibilities: StageResponsibility[];
  degreeLevels: DegreeLevel[];
  showArchived: boolean;
};

export const defaultApplicantsFilters: ApplicantsFilters = {
  search: '',
  stages: [],
  responsibilities: [],
  degreeLevels: [],
  showArchived: false,
};

export const APPLICANTS_FILTERS_STORAGE_KEY =
  'hkrecruitment.applicants.filters';

export function hasActiveApplicantsFilters(
  filters: ApplicantsFilters
): boolean {
  return (
    filters.search.length > 0 ||
    filters.stages.length > 0 ||
    filters.responsibilities.length > 0 ||
    filters.degreeLevels.length > 0 ||
    filters.showArchived
  );
}

const storedApplicantsFiltersAtom = atomWithStorage<ApplicantsFilters>(
  APPLICANTS_FILTERS_STORAGE_KEY,
  defaultApplicantsFilters,
  createJSONStorage<ApplicantsFilters>(() => {
    if (typeof window === 'undefined') return undefined;

    window.localStorage.removeItem(APPLICANTS_FILTERS_STORAGE_KEY);

    return window.sessionStorage;
  })
);

export const applicantsFiltersAtom = atom(
  (get) => get(storedApplicantsFiltersAtom),
  (
    get,
    set,
    update:
      | ApplicantsFilters
      | ((previous: ApplicantsFilters) => ApplicantsFilters)
      | typeof RESET
  ) => {
    if (update === RESET) {
      set(storedApplicantsFiltersAtom, RESET);
      return;
    }

    const next =
      typeof update === 'function'
        ? update(get(storedApplicantsFiltersAtom))
        : update;

    set(
      storedApplicantsFiltersAtom,
      hasActiveApplicantsFilters(next) ? next : RESET
    );
  }
);
