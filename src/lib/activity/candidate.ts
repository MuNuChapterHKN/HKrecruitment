import type { ApplicationStage } from '@/db/types';
import type { ApplicantEmail } from '@/lib/services/emails';
import type { StageHistoryItem } from '@/lib/services/stages';

export type CandidateActivityEvent =
  | {
      kind: 'stage';
      id: string;
      timestamp: Date;
      data: StageHistoryItem;
    }
  | {
      kind: 'email';
      id: string;
      timestamp: Date;
      data: ApplicantEmail;
    };

export type CandidateActivityFilter = 'all' | CandidateActivityEvent['kind'];

export function buildCandidateActivity(
  history: StageHistoryItem[],
  emails: ApplicantEmail[]
): CandidateActivityEvent[] {
  const events: CandidateActivityEvent[] = [
    ...history.map(
      (item): CandidateActivityEvent => ({
        kind: 'stage',
        id: `stage:${item.id}`,
        timestamp: new Date(item.createdAt),
        data: item,
      })
    ),
    ...emails.map(
      (email): CandidateActivityEvent => ({
        kind: 'email',
        id: `email:${email.id}`,
        timestamp: new Date(email.sentAt ?? email.createdAt),
        data: email,
      })
    ),
  ];

  return events.sort(
    (a, b) =>
      b.timestamp.getTime() - a.timestamp.getTime() || a.id.localeCompare(b.id)
  );
}

export function filterCandidateActivity(
  events: CandidateActivityEvent[],
  filter: CandidateActivityFilter
): CandidateActivityEvent[] {
  return filter === 'all'
    ? events
    : events.filter((event) => event.kind === filter);
}

export function findCurrentStageEntryId(
  history: StageHistoryItem[],
  currentStage: ApplicationStage
): string | undefined {
  return history.reduce<StageHistoryItem | undefined>((latest, item) => {
    if (item.stage !== currentStage || item.deletedAt) {
      return latest;
    }

    if (
      !latest ||
      new Date(item.createdAt).getTime() > new Date(latest.createdAt).getTime()
    ) {
      return item;
    }

    return latest;
  }, undefined)?.id;
}
