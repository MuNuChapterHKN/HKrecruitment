import { createStore } from 'jotai';
import { RESET } from 'jotai/utils';
import { describe, expect, it } from 'vitest';
import {
  applicantsFiltersAtom,
  type ApplicantsFilters,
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

  it.each<Partial<ApplicantsFilters>>([
    { search: 'test' },
    { stages: ['a'] },
    { responsibilities: ['recruiter'] },
    { degreeLevels: ['msc'] },
    { showArchived: true },
  ])('recognizes active filters: %j', (update) => {
    const store = createStore();

    store.set(applicantsFiltersAtom, (previous) => ({
      ...previous,
      ...update,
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
