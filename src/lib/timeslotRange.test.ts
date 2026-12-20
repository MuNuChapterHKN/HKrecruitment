import { describe, expect, it } from 'vitest';
import {
  localDateKey,
  parseLocalDate,
  previewTimeslotChanges,
} from './timeslotRange';

describe('timeslot range preview', () => {
  it('compares existing slots with every day and hour of the proposed range', () => {
    const existing = [
      { id: 'a', startingFrom: new Date(2026, 0, 1, 9) },
      { id: 'b', startingFrom: new Date(2026, 0, 1, 10) },
      { id: 'c', startingFrom: new Date(2026, 0, 2, 9) },
      { id: 'd', startingFrom: new Date(2026, 0, 2, 10) },
    ];

    const result = previewTimeslotChanges(existing, {
      startDate: '2026-01-01',
      endDate: '2026-01-03',
      startHour: 10,
      endHour: 11,
    });

    expect(result.removals.map((slot) => slot.id)).toEqual(['a', 'c']);
    expect(
      result.additions.map((date) => `${localDateKey(date)} ${date.getHours()}`)
    ).toEqual([
      '2026-01-01 11',
      '2026-01-02 11',
      '2026-01-03 10',
      '2026-01-03 11',
    ]);
  });

  it('counts gaps already present among the existing timeslots as additions', () => {
    const result = previewTimeslotChanges(
      [{ id: 'a', startingFrom: new Date(2026, 0, 1, 9) }],
      {
        startDate: '2026-01-01',
        endDate: '2026-01-02',
        startHour: 9,
        endHour: 10,
      }
    );

    expect(result.additions).toHaveLength(3);
    expect(result.removals).toHaveLength(0);
  });

  it('rejects invalid calendar dates', () => {
    expect(parseLocalDate('2026-02-29')).toBeNull();
    expect(parseLocalDate('2026-13-01')).toBeNull();
  });

  it('counts duplicate stored timeslots separately', () => {
    const date = new Date(2026, 0, 1, 9);
    const result = previewTimeslotChanges(
      [
        { id: 'a', startingFrom: date },
        { id: 'b', startingFrom: new Date(date) },
      ],
      {
        startDate: '2026-01-01',
        endDate: '2026-01-01',
        startHour: 9,
        endHour: 9,
      }
    );

    expect(result.additions).toHaveLength(0);
    expect(result.removals.map((slot) => slot.id)).toEqual(['b']);
  });

  it('finds no missing timeslots after the additions are restored', () => {
    const range = {
      startDate: '2026-01-01',
      endDate: '2026-01-02',
      startHour: 9,
      endHour: 10,
    };
    const existing = [{ id: 'a', startingFrom: new Date(2026, 0, 1, 9) }];
    const first = previewTimeslotChanges(existing, range);
    const restored = first.additions.map((startingFrom, index) => ({
      id: `restored-${index}`,
      startingFrom,
    }));

    expect(first.additions).toHaveLength(3);
    expect(
      previewTimeslotChanges([...existing, ...restored], range).additions
    ).toHaveLength(0);
  });
});
