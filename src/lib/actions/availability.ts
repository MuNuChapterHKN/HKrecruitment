'use server';

import { getTranslations } from 'next-intl/server';

import { db, schema } from '@/db';
import { interviewerAvailability } from '@/db/schema';
import { auth } from '@/lib/server/auth';
import { headers } from 'next/headers';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { abilityForUserInSession } from '@/lib/abilities/server';
import { AuthUserRole } from '@/lib/server/authTypes';
import {
  findAll,
  findBlockedTimeslotsForUser,
  findForUser,
  findTimeslotsWithInterviewsForUser,
} from '@/lib/services/timeslots';

export async function loadAvailabilityForAdmin(
  rid: string,
  targetUserId: string
) {
  const tErrors = await getTranslations('ActionErrors');
  const session = await auth.api.getSession({
    headers: await headers(),
  });
  if (!session)
    return {
      success: false as const,
      error: tErrors('unauthorized'),
    };
  if (session.user.role !== AuthUserRole.Admin) {
    return {
      success: false as const,
      error: tErrors('forbidden'),
    };
  }

  const target = await db
    .select({ id: schema.user.id, name: schema.user.name })
    .from(schema.user)
    .where(eq(schema.user.id, targetUserId))
    .limit(1);

  if (!target[0]) {
    return {
      success: false as const,
      error: tErrors('actionUserNotFound'),
    };
  }

  const [allTimeslots, userTimeslotIds, lockedTimeslotIds, blockedTimeslotIds] =
    await Promise.all([
      findAll(rid),
      findForUser(targetUserId),
      findTimeslotsWithInterviewsForUser(targetUserId),
      findBlockedTimeslotsForUser(rid, targetUserId),
    ]);

  return {
    success: true as const,
    user: target[0],
    timeslots: allTimeslots.map((timeslot) => ({
      id: timeslot.id,
      startingFrom: timeslot.startingFrom,
      active: userTimeslotIds.includes(timeslot.id),
      locked: lockedTimeslotIds.includes(timeslot.id),
      blocked: blockedTimeslotIds.includes(timeslot.id),
      adminBlocked: timeslot.adminBlocked,
    })),
  };
}

export async function submitAvailability(
  rid: string,
  timeslotIds: string[],
  expectedTimeslotIds: string[],
  allowPastChanges = false,
  targetUserId?: string
) {
  const tErrors = await getTranslations('ActionErrors');
  const availabilityConflictError = tErrors('actionAvailabilityConflict');
  const session = await auth.api.getSession({
    headers: await headers(),
  });
  if (!session) {
    return { success: false, error: tErrors('unauthorized') };
  }
  const { user } = session;
  const availabilityUserId = targetUserId ?? user.id;
  const isImpersonating = availabilityUserId !== user.id;

  if (isImpersonating && user.role !== AuthUserRole.Admin) {
    return { success: false, error: tErrors('forbidden') };
  }

  if (isImpersonating) {
    const target = await db
      .select({ id: schema.user.id })
      .from(schema.user)
      .where(eq(schema.user.id, availabilityUserId))
      .limit(1);
    if (!target[0])
      return {
        success: false,
        error: tErrors('actionUserNotFound'),
      };
  }
  const canChangePastAvailability =
    allowPastChanges && user.role === AuthUserRole.Admin;

  if (allowPastChanges && !canChangePastAvailability) {
    return { success: false, error: tErrors('forbidden') };
  }

  try {
    // Validate all timeslots belong to the same recruiting session
    const timeslotRows = await db
      .select({ recruitingSessionId: schema.timeslot.recruitingSessionId })
      .from(schema.timeslot)
      .where(inArray(schema.timeslot.id, timeslotIds));

    if (timeslotRows.length !== timeslotIds.length) {
      return {
        success: false,
        error: tErrors('actionInvalidTimeslot'),
      };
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
        error: tErrors('actionTimeslotsMustBelongToTheSameSession'),
      };
    }

    if (uniqueSessions.size === 1 && !uniqueSessions.has(rid)) {
      return {
        success: false,
        error: tErrors('actionTimeslotsMustBelongToTheRequestedSession'),
      };
    }

    const ability = await abilityForUserInSession(availabilityUserId, rid);
    if (!ability.can('submit', 'AvailabilityActions')) {
      return { success: false, error: tErrors('forbidden') };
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
              eq(interviewerAvailability.userId, availabilityUserId),
              inArray(interviewerAvailability.timeslotId, timeslotIds)
            )
          );
        const existingIds = new Set(existing.map((row) => row.timeslotId));
        if (blocked.some((row) => !existingIds.has(row.id))) {
          return 'Cannot add availability to an admin blocked timeslot';
        }
      }

      const lockedTimeslotIds = [
        ...(await findTimeslotsWithInterviewsForUser(availabilityUserId, tx)),
        ...(await findBlockedTimeslotsForUser(rid, availabilityUserId, tx)),
      ];

      const sessionTimeslotRows = await tx
        .select({
          id: schema.timeslot.id,
          startingFrom: schema.timeslot.startingFrom,
        })
        .from(schema.timeslot)
        .where(eq(schema.timeslot.recruitingSessionId, rid));

      const existingSessionAvailabilities = await tx
        .select({ timeslotId: interviewerAvailability.timeslotId })
        .from(interviewerAvailability)
        .innerJoin(
          schema.timeslot,
          eq(interviewerAvailability.timeslotId, schema.timeslot.id)
        )
        .where(
          and(
            eq(interviewerAvailability.userId, availabilityUserId),
            eq(schema.timeslot.recruitingSessionId, rid)
          )
        );

      const sessionTimeslotIds = sessionTimeslotRows.map(
        (timeslot) => timeslot.id
      );

      const currentAvailabilityIds = new Set(
        existingSessionAvailabilities.map(
          (availability) => availability.timeslotId
        )
      );
      const expectedAvailabilityIds = new Set(expectedTimeslotIds);
      const availabilityChangedSinceLoad =
        currentAvailabilityIds.size !== expectedAvailabilityIds.size ||
        [...currentAvailabilityIds].some(
          (timeslotId) => !expectedAvailabilityIds.has(timeslotId)
        );

      if (availabilityChangedSinceLoad) {
        return availabilityConflictError;
      }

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
              eq(interviewerAvailability.userId, availabilityUserId),
              inArray(interviewerAvailability.timeslotId, sessionTimeslotIds)
            )
          );
      }

      if (timeslotIds.length > 0) {
        await tx.insert(interviewerAvailability).values(
          timeslotIds.map((timeslotId) => ({
            userId: availabilityUserId,
            timeslotId,
          }))
        );
      }

      return null;
    });

    if (lockedError) {
      return {
        success: false,
        error: lockedError,
        conflict: lockedError === availabilityConflictError,
      };
    }

    revalidatePath(`/dashboard/${rid}/me/availability`);

    return { success: true };
  } catch (error) {
    console.error('Error submitting availability:', error);
    return {
      success: false,
      error: tErrors('actionFailedToSubmitAvailability'),
    };
  }
}
