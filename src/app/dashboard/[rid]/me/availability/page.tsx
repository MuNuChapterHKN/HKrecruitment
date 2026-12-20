'use server';

import { AvailabilityClient } from './AvailabilityClient';
import {
  findAll,
  findBlockedTimeslotsForUser,
  findForUser,
  findTimeslotsWithInterviewsForUser,
} from '@/lib/services/timeslots';
import { submitAvailability } from '@/lib/actions/availability';
import { auth } from '@/lib/server/auth';
import { headers } from 'next/headers';
import { findOne } from '@/lib/services/recruitmentSessions';
import { notFound } from 'next/navigation';
import { AuthUserRole } from '@/lib/server/authTypes';

export type TimeslotPeek = {
  id: string;
  startingFrom: Date;
  active: boolean;
  locked: boolean;
  blocked?: boolean;
  adminBlocked?: boolean;
};

export default async function AvailabilityPage({
  params,
}: PageProps<'/dashboard/[rid]/me/availability'>) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });
  if (!session) return null;
  const { user } = session;

  const { rid } = await params;
  const recruitmentSession = await findOne(rid);
  if (!recruitmentSession) notFound();

  const allTimeslots = await findAll(rid);
  const userTimeslotIds = await findForUser(user.id);
  const lockedTimeslotIds = await findTimeslotsWithInterviewsForUser(user.id);
  const blockedTimeslotIds = await findBlockedTimeslotsForUser(rid, user.id);

  const timeslots: TimeslotPeek[] = allTimeslots.map((ts) => ({
    id: ts.id,
    startingFrom: ts.startingFrom,
    active: userTimeslotIds.includes(ts.id),
    locked: lockedTimeslotIds.includes(ts.id),
    blocked: blockedTimeslotIds.includes(ts.id),
    adminBlocked: ts.adminBlocked,
  }));

  async function handleSubmit(
    slots: TimeslotPeek[],
    allowPastChanges: boolean
  ) {
    'use server';
    const timeslotIds = slots
      .filter((slot) => slot.active)
      .map((slot) => slot.id);
    return submitAvailability(rid, timeslotIds, allowPastChanges);
  }

  return (
    <main className="px-6 py-4">
      <div className="space-y-6">
        <AvailabilityClient
          timeslots={timeslots}
          isPlatformAdmin={user.role === AuthUserRole.Admin}
          onSubmitAction={handleSubmit}
        />
      </div>
    </main>
  );
}
