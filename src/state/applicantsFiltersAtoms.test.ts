import { createStore } from 'jotai';
import { RESET } from 'jotai/utils';
import { describe, expect, it } from 'vitest';
import {
  applicantsFiltersAtom,
  defaultApplicantsFilters,
  hasActiveApplicantsFilters,
} from './applicantsFiltersAtoms';

describe('applicants filters', () => {
  it('starts with the default filters', () => {
    const store = createStore();

    expect(store.get(applicantsFiltersAtom)).toEqual(defaultApplicantsFilters);
  });

  it('recognizes inactive filters', () => {
    expect(hasActiveApplicantsFilters(defaultApplicantsFilters)).toBe(false);
  });

  it.each([
    { search: 'test' },
    { stages: ['a'] as const },
    { responsibilities: ['recruiter'] as const },
    { degreeLevels: ['msc'] as const },
    { showArchived: true },
  ])('recognizes active filters: %j', (update) => {
    const store = createStore();

    store.set(applicantsFiltersAtom, (previous) => ({
      ...previous,
      ...update,
      stages: 'stages' in update ? [...update.stages] : previous.stages,
      responsibilities:
        'responsibilities' in update
          ? [...update.responsibilities]
          : previous.responsibilities,
      degreeLevels:
        'degreeLevels' in update
          ? [...update.degreeLevels]
          : previous.degreeLevels,
    }));

    expect(hasActiveApplicantsFilters(store.get(applicantsFiltersAtom))).toBe(
      true
    );
  });

  it('preserves other filters when updating a single filter', () => {
    const store = createStore();

    store.set(applicantsFiltersAtom, (previous) => ({
      ...previous,
      stages: ['a'],
    }));

    store.set(applicantsFiltersAtom, (previous) => ({
      ...previous,
      responsibilities: ['recruiter'],
    }));

    expect(store.get(applicantsFiltersAtom)).toEqual({
      ...defaultApplicantsFilters,
      stages: ['a'],
      responsibilities: ['recruiter'],
    });
  });

  it('resets all filters', () => {
    const store = createStore();

    store.set(applicantsFiltersAtom, {
      ...defaultApplicantsFilters,
      search: 'test',
      stages: ['a'],
      responsibilities: ['recruiter'],
      showArchived: true,
    });

    store.set(applicantsFiltersAtom, RESET);

    expect(store.get(applicantsFiltersAtom)).toEqual(defaultApplicantsFilters);
  });

  it('returns to the default state when the last filter is cleared', () => {
    const store = createStore();

    store.set(applicantsFiltersAtom, (previous) => ({
      ...previous,
      responsibilities: ['recruiter'],
    }));

    store.set(applicantsFiltersAtom, (previous) => ({
      ...previous,
      responsibilities: [],
    }));

    expect(store.get(applicantsFiltersAtom)).toBe(defaultApplicantsFilters);
  });
});
