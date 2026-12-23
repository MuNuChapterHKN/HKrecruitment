'use server';

import { getTranslations } from 'next-intl/server';

import { db, schema } from '@/db';
import { abilityForUserInSession } from '@/lib/abilities/server';
import { auth } from '@/lib/server/auth';
import { eq, inArray, sql } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';

export async function submitBlockedTimeslots(
  rid: string,
  timeslotIds: string[],
  expectedBlockedTimeslotIds: string[]
) {
  const tErrors = await getTranslations('ActionErrors');
  const blockedTimeslotsConflictError = tErrors(
    'actionBlockedTimeslotsConflict'
  );
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return { success: false, error: tErrors('unauthorized') };

  const ability = await abilityForUserInSession(session.user.id, rid);
  if (!ability.can('manage', 'BlockedTimeslotsActions')) {
    return { success: false, error: tErrors('forbidden') };
  }

  try {
    const error = await db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${rid}))`);
      const sessionSlots = await tx
        .select({
          id: schema.timeslot.id,
          adminBlocked: schema.timeslot.adminBlocked,
        })
        .from(schema.timeslot)
        .where(eq(schema.timeslot.recruitingSessionId, rid));
      const validIds = new Set(sessionSlots.map((slot) => slot.id));
      const currentBlockedIds = new Set(
        sessionSlots.filter((slot) => slot.adminBlocked).map((slot) => slot.id)
      );
      const expectedBlockedIds = new Set(expectedBlockedTimeslotIds);
      const blocksChangedSinceLoad =
        currentBlockedIds.size !== expectedBlockedIds.size ||
        [...currentBlockedIds].some((id) => !expectedBlockedIds.has(id));

      if (blocksChangedSinceLoad) return blockedTimeslotsConflictError;

      if (
        new Set(timeslotIds).size !== timeslotIds.length ||
        timeslotIds.some((id) => !validIds.has(id))
      ) {
        return tErrors('actionInvalidTimeslot');
      }

      const selectedIds = new Set(timeslotIds);
      const idsToUnblock = sessionSlots
        .filter((slot) => slot.adminBlocked && !selectedIds.has(slot.id))
        .map((slot) => slot.id);
      const idsToBlock = sessionSlots
        .filter((slot) => !slot.adminBlocked && selectedIds.has(slot.id))
        .map((slot) => slot.id);

      if (idsToUnblock.length > 0) {
        await tx
          .update(schema.timeslot)
          .set({ adminBlocked: false })
          .where(inArray(schema.timeslot.id, idsToUnblock));
      }
      if (idsToBlock.length > 0) {
        await tx
          .update(schema.timeslot)
          .set({ adminBlocked: true })
          .where(inArray(schema.timeslot.id, idsToBlock));
      }
      return null;
    });

    if (error) {
      return {
        success: false,
        error,
        conflict: error === blockedTimeslotsConflictError,
      };
    }
    revalidatePath(`/dashboard/${rid}/availability/blocked`);
    revalidatePath(`/dashboard/${rid}/availability`);
    revalidatePath(`/dashboard/${rid}/me/availability`);
    return { success: true };
  } catch (error) {
    console.error('Error submitting blocked timeslots:', error);
    return {
      success: false,
      error: tErrors('actionFailedToSaveBlockedTimeslots'),
    };
  }
}
