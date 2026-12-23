import { getTranslations } from 'next-intl/server';
import { db, schema } from '@/db';
import { submitBlockedTimeslots } from '@/lib/actions/blockedTimeslots';
import { requirePageAccess } from '@/lib/helpers/pageAuthorization';
import { auth } from '@/lib/server/auth';
import { findOne } from '@/lib/services/recruitmentSessions';
import { findAll } from '@/lib/services/timeslots';
import { eq } from 'drizzle-orm';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { BlockedTimeslotsClient } from './BlockedTimeslotsClient';

export default async function BlockedTimeslotsPage({
  params,
}: PageProps<'/dashboard/[rid]/availability/blocked'>) {
  const tMessages = await getTranslations('BlockedTimeslots');
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return null;
  const { rid } = await params;
  await requirePageAccess(session.user.id, rid, 'BlockedTimeslotsPage');
  if (!(await findOne(rid))) notFound();

  const [allTimeslots, availability, interviews] = await Promise.all([
    findAll(rid),
    db
      .select({
        timeslotId: schema.interviewerAvailability.timeslotId,
        userName: schema.user.name,
      })
      .from(schema.interviewerAvailability)
      .innerJoin(
        schema.user,
        eq(schema.user.id, schema.interviewerAvailability.userId)
      )
      .innerJoin(
        schema.timeslot,
        eq(schema.timeslot.id, schema.interviewerAvailability.timeslotId)
      )
      .where(eq(schema.timeslot.recruitingSessionId, rid)),
    db
      .select({
        timeslotId: schema.interview.timeslotId,
        applicantName: schema.applicant.name,
        applicantSurname: schema.applicant.surname,
      })
      .from(schema.interview)
      .innerJoin(
        schema.timeslot,
        eq(schema.timeslot.id, schema.interview.timeslotId)
      )
      .leftJoin(
        schema.applicant,
        eq(schema.applicant.interviewId, schema.interview.id)
      )
      .where(eq(schema.timeslot.recruitingSessionId, rid)),
  ]);

  const conflicts: Record<string, string[]> = {};
  for (const row of availability) {
    (conflicts[row.timeslotId] ??= []).push(
      tMessages('recruiterAvailability', { name: row.userName })
    );
  }
  for (const row of interviews) {
    (conflicts[row.timeslotId] ??= []).push(
      tMessages('candidateBooking', {
        name: `${row.applicantName ?? tMessages('unknownCandidate')} ${row.applicantSurname ?? ''}`.trim(),
      })
    );
  }

  async function handleSubmit(
    timeslotIds: string[],
    expectedBlockedTimeslotIds: string[]
  ) {
    'use server';
    return submitBlockedTimeslots(rid, timeslotIds, expectedBlockedTimeslotIds);
  }

  return (
    <main className="px-6 py-4 space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">
          {tMessages('blockedTimeslots')}{' '}
        </h1>
        <p className="text-muted-foreground mt-1 text-sm">
          {tMessages('blockedTimeslotsDescription')}{' '}
        </p>
      </header>
      <BlockedTimeslotsClient
        timeslots={allTimeslots.map((slot) => ({
          id: slot.id,
          startingFrom: slot.startingFrom,
          active: slot.adminBlocked,
          locked: false,
        }))}
        conflicts={conflicts}
        onSubmitAction={handleSubmit}
      />
    </main>
  );
}
