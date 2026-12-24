import { describe, expect, it } from 'vitest';
import type { ApplicantEmail } from '@/lib/services/emails';
import type { StageHistoryItem } from '@/lib/services/stages';
import {
  buildCandidateActivity,
  filterCandidateActivity,
  findCurrentStageEntryId,
} from './candidate';

function makeStage(
  overrides: Partial<StageHistoryItem> = {}
): StageHistoryItem {
  return {
    id: 'stage-1',
    stage: 'a',
    processed: true,
    createdAt: new Date('2026-12-20T10:00:00Z'),
    deletedAt: null,
    assignedBy: null,
    notes: null,
    ...overrides,
  };
}

function makeEmail(overrides: Partial<ApplicantEmail> = {}): ApplicantEmail {
  return {
    id: 'email-1',
    stageStatusId: null,
    stage: null,
    type: 'application_receipt',
    recipient: 'candidate@example.invalid',
    subject: 'Test email',
    hasContent: true,
    status: 'sent',
    attempts: 1,
    providerMessageId: 'dry-run',
    sentAt: new Date('2026-12-20T11:00:00Z'),
    createdAt: new Date('2026-12-20T10:30:00Z'),
    updatedAt: new Date('2026-12-20T11:00:00Z'),
    ...overrides,
  };
}

describe('buildCandidateActivity', () => {
  it('handles empty activity', () => {
    expect(buildCandidateActivity([], [])).toEqual([]);
  });

  it('combines events in reverse chronological order', () => {
    const history = [
      makeStage({ id: 'old' }),
      makeStage({
        id: 'new',
        createdAt: new Date('2026-12-20T12:00:00Z'),
      }),
    ];

    const events = buildCandidateActivity(history, [makeEmail()]);

    expect(events.map((event) => event.id)).toEqual([
      'stage:new',
      'email:email-1',
      'stage:old',
    ]);
  });

  it('uses the sent timestamp for sent emails', () => {
    const email = makeEmail();

    const [event] = buildCandidateActivity([], [email]);

    expect(event.timestamp).toEqual(email.sentAt);
  });

  it('falls back to creation time for unsent emails', () => {
    const email = makeEmail({
      status: 'failed',
      sentAt: null,
    });

    const [event] = buildCandidateActivity([], [email]);

    expect(event.timestamp).toEqual(email.createdAt);
  });

  it('avoids identifier collisions between event types', () => {
    const events = buildCandidateActivity(
      [makeStage({ id: 'same-id' })],
      [makeEmail({ id: 'same-id' })]
    );

    expect(new Set(events.map((event) => event.id)).size).toBe(2);
  });

  it('orders identical timestamps deterministically', () => {
    const date = new Date('2026-12-20T10:00:00Z');

    const events = buildCandidateActivity(
      [
        makeStage({ id: 'b', createdAt: date }),
        makeStage({ id: 'a', createdAt: date }),
      ],
      [makeEmail({ id: 'c', sentAt: date })]
    );

    expect(events.map((event) => event.id)).toEqual([
      'email:c',
      'stage:a',
      'stage:b',
    ]);
  });

  it('does not mutate the source arrays', () => {
    const history = [makeStage({ id: 'first' }), makeStage({ id: 'second' })];

    const emails = [makeEmail({ id: 'first' }), makeEmail({ id: 'second' })];

    buildCandidateActivity(history, emails);

    expect(history.map((item) => item.id)).toEqual(['first', 'second']);

    expect(emails.map((item) => item.id)).toEqual(['first', 'second']);
  });
});

describe('filterCandidateActivity', () => {
  const events = buildCandidateActivity([makeStage()], [makeEmail()]);

  it('returns all events for the all filter', () => {
    expect(filterCandidateActivity(events, 'all')).toEqual(events);
  });

  it('returns only stage events', () => {
    expect(
      filterCandidateActivity(events, 'stage').map((event) => event.kind)
    ).toEqual(['stage']);
  });

  it('returns only email events', () => {
    expect(
      filterCandidateActivity(events, 'email').map((event) => event.kind)
    ).toEqual(['email']);
  });

  it('handles filters without matching events', () => {
    expect(
      filterCandidateActivity(
        buildCandidateActivity([makeStage()], []),
        'email'
      )
    ).toEqual([]);
  });
});

describe('findCurrentStageEntryId', () => {
  it('returns undefined for empty history', () => {
    expect(findCurrentStageEntryId([], 'a')).toBeUndefined();
  });

  it('returns undefined when the current stage is missing', () => {
    expect(findCurrentStageEntryId([makeStage()], 'b')).toBeUndefined();
  });

  it('ignores invalidated stage entries', () => {
    const history = [
      makeStage({
        id: 'invalidated',
        deletedAt: new Date('2026-12-20T12:00:00Z'),
      }),
      makeStage({ id: 'valid' }),
    ];

    expect(findCurrentStageEntryId(history, 'a')).toBe('valid');
  });

  it('selects the latest valid matching stage regardless of input order', () => {
    const history = [
      makeStage({ id: 'old' }),
      makeStage({
        id: 'latest',
        createdAt: new Date('2026-12-21T10:00:00Z'),
      }),
      makeStage({
        id: 'other-stage',
        stage: 'b',
        createdAt: new Date('2026-12-22T10:00:00Z'),
      }),
    ];

    expect(findCurrentStageEntryId(history, 'a')).toBe('latest');

    expect(findCurrentStageEntryId([...history].reverse(), 'a')).toBe('latest');
  });

  it('returns undefined when all matching entries are invalidated', () => {
    const history = [
      makeStage({
        deletedAt: new Date('2026-12-20T12:00:00Z'),
      }),
    ];

    expect(findCurrentStageEntryId(history, 'a')).toBeUndefined();
  });
});
