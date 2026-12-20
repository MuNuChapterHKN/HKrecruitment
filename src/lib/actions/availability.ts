'use server';

import { db, schema } from '@/db';
import { interviewerAvailability } from '@/db/schema';
import { auth } from '@/lib/server/auth';
import { headers } from 'next/headers';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import {
  findBlockedTimeslotsForUser,
  findTimeslotsWithInterviewsForUser,
} from '@/lib/services/timeslots';
import { abilityForUserInSession } from '@/lib/abilities/server';
import { AuthUserRole } from '@/lib/server/authTypes';

export async function submitAvailability(
  rid: string,
  timeslotIds: string[],
  allowPastChanges = false
) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });
  if (!session) {
    return { success: false, error: 'Unauthorized' };
  }
  const { user } = session;
  const canChangePastAvailability =
    allowPastChanges && user.role === AuthUserRole.Admin;

  if (allowPastChanges && !canChangePastAvailability) {
    return { success: false, error: 'Forbidden' };
  }

  try {
    // Validate all timeslots belong to the same recruiting session
    const timeslotRows = await db
      .select({ recruitingSessionId: schema.timeslot.recruitingSessionId })
      .from(schema.timeslot)
      .where(inArray(schema.timeslot.id, timeslotIds));

    if (timeslotRows.length !== timeslotIds.length) {
      return { success: false, error: 'Invalid timeslot' };
    }

    // Ensure all timeslots belong to the same recruiting session
    // If the Set contains more than one element, it means the time intervals come from different sessions
    // (this is either an attack or a client error -> reject them)
    const uniqueSessions = new Set(
      timeslotRows.map((t) => t.recruitingSessionId)
    );

    if (uniqueSessions.size > 1) {
      return {
        success: false,
        error: 'Timeslots must belong to the same session',
      };
    }

    if (uniqueSessions.size === 1 && !uniqueSessions.has(rid)) {
      return {
        success: false,
        error: 'Timeslots must belong to the requested session',
      };
    }

    const ability = await abilityForUserInSession(user.id, rid);
    if (!ability.can('submit', 'AvailabilityActions')) {
      return { success: false, error: 'Forbidden' };
    }

    const lockedError = await db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${rid}))`);

      if (timeslotIds.length > 0) {
        const blocked = await tx
          .select({ id: schema.timeslot.id })
          .from(schema.timeslot)
          .where(
            and(
              inArray(schema.timeslot.id, timeslotIds),
              eq(schema.timeslot.adminBlocked, true)
            )
          );
        const existing = await tx
          .select({ timeslotId: interviewerAvailability.timeslotId })
          .from(interviewerAvailability)
          .where(
            and(
              eq(interviewerAvailability.userId, user.id),
              inArray(interviewerAvailability.timeslotId, timeslotIds)
            )
          );
        const existingIds = new Set(existing.map((row) => row.timeslotId));
        if (blocked.some((row) => !existingIds.has(row.id))) {
          return 'Cannot add availability to an admin blocked timeslot';
        }
      }

      const lockedTimeslotIds = [
        ...(await findTimeslotsWithInterviewsForUser(user.id, tx)),
        ...(await findBlockedTimeslotsForUser(rid, user.id, tx)),
      ];

      const existingAvailabilities = await tx
        .select()
        .from(interviewerAvailability)
        .where(eq(interviewerAvailability.userId, user.id));

      const sessionTimeslotRows = await tx
        .select({
          id: schema.timeslot.id,
          startingFrom: schema.timeslot.startingFrom,
        })
        .from(schema.timeslot)
        .where(eq(schema.timeslot.recruitingSessionId, rid));

      const sessionTimeslotIds = sessionTimeslotRows.map(
        (timeslot) => timeslot.id
      );

      const existingSessionAvailabilities = existingAvailabilities.filter(
        (av) => sessionTimeslotIds.includes(av.timeslotId)
      );
      const existingSessionAvailabilityIds = new Set(
        existingSessionAvailabilities.map(
          (availability) => availability.timeslotId
        )
      );
      const now = new Date();
      const addingPastAvailability = sessionTimeslotRows.some(
        (timeslot) =>
          timeslot.startingFrom < now &&
          timeslotIds.includes(timeslot.id) &&
          !existingSessionAvailabilityIds.has(timeslot.id)
      );

      if (addingPastAvailability && !canChangePastAvailability) {
        return 'Cannot add availability to a past timeslot';
      }

      const pastTimeslotIds = new Set(
        sessionTimeslotRows
          .filter((timeslot) => timeslot.startingFrom < now)
          .map((timeslot) => timeslot.id)
      );

      const existingLockedTimeslots = existingSessionAvailabilities
        .filter((av) => lockedTimeslotIds.includes(av.timeslotId))
        .map((av) => av.timeslotId);

      const attemptingToRemoveLocked = existingLockedTimeslots.some(
        (lockedId) =>
          !timeslotIds.includes(lockedId) && !pastTimeslotIds.has(lockedId)
      );

      if (attemptingToRemoveLocked) {
        return 'Cannot remove availability from locked or blocked timeslots';
      }

      if (sessionTimeslotIds.length > 0) {
        await tx
          .delete(interviewerAvailability)
          .where(
            and(
              eq(interviewerAvailability.userId, user.id),
              inArray(interviewerAvailability.timeslotId, sessionTimeslotIds)
            )
          );
      }

      if (timeslotIds.length > 0) {
        await tx.insert(interviewerAvailability).values(
          timeslotIds.map((timeslotId) => ({
            userId: user.id,
            timeslotId,
          }))
        );
      }

      return null;
    });

    if (lockedError) {
      return { success: false, error: lockedError };
    }

    revalidatePath(`/dashboard/${rid}/me/availability`);

    return { success: true };
  } catch (error) {
    console.error('Error submitting availability:', error);
    return { success: false, error: 'Failed to submit availability' };
  }
}
