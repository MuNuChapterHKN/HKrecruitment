'use server';

import { db, schema } from '@/db';
import { abilityForUserInSession } from '@/lib/abilities/server';
import { auth } from '@/lib/server/auth';
import { findOne } from '@/lib/services/recruitmentSessions';
import { findAll } from '@/lib/services/timeslots';
import {
  parseLocalDate,
  previewTimeslotChanges,
  localDateKey,
  type TimeslotRange,
} from '@/lib/timeslotRange';
import { eq, sql } from 'drizzle-orm';
import { headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { nanoid } from 'nanoid';
import { z } from 'zod';

const rangeSchema = z.object({
  startDate: z.string(),
  endDate: z.string(),
  startHour: z.number().int().min(0).max(23),
  endHour: z.number().int().min(0).max(23),
});

const hoursSchema = z.object({
  startHour: z.number().int().min(0).max(23),
  endHour: z.number().int().min(0).max(23),
});

export async function checkMissingTimeslots(
  rid: string,
  input: { startHour: number; endHour: number }
) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return { success: false as const, error: 'Unauthorized' };
  const ability = await abilityForUserInSession(session.user.id, rid);
  if (!ability.can('read', 'TimeslotManagementPage')) {
    return { success: false as const, error: 'Forbidden' };
  }

  const parsed = hoursSchema.safeParse(input);
  if (!parsed.success || parsed.data.startHour > parsed.data.endHour) {
    return {
      success: false as const,
      error: 'Enter a valid daily hour range.',
    };
  }

  const recruitment = await findOne(rid);
  if (!recruitment) {
    return { success: false as const, error: 'Session not found.' };
  }
  const slots = await findAll(rid);
  const { additions } = previewTimeslotChanges(slots, {
    startDate: localDateKey(recruitment.start_date),
    endDate: localDateKey(recruitment.end_date),
    ...parsed.data,
  });
  return { success: true as const, missing: additions };
}

export async function restoreMissingTimeslots(
  rid: string,
  input: { startHour: number; endHour: number }
) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return { success: false as const, error: 'Unauthorized' };
  const ability = await abilityForUserInSession(session.user.id, rid);
  if (!ability.can('manage', 'TimeslotManagementPage')) {
    return { success: false as const, error: 'Forbidden' };
  }

  const parsed = hoursSchema.safeParse(input);
  if (!parsed.success || parsed.data.startHour > parsed.data.endHour) {
    return {
      success: false as const,
      error: 'Enter a valid daily hour range.',
    };
  }

  const restored = await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${rid}))`);
    const [recruitment] = await tx
      .select()
      .from(schema.recruitingSession)
      .where(eq(schema.recruitingSession.id, rid));
    if (!recruitment) return null;

    const slots = await findAll(rid, tx);
    const { additions } = previewTimeslotChanges(slots, {
      startDate: localDateKey(recruitment.start_date),
      endDate: localDateKey(recruitment.end_date),
      ...parsed.data,
    });

    for (let index = 0; index < additions.length; index += 500) {
      await tx.insert(schema.timeslot).values(
        additions.slice(index, index + 500).map((startingFrom) => ({
          id: nanoid(),
          recruitingSessionId: rid,
          startingFrom,
        }))
      );
    }
    return additions.length;
  });

  if (restored === null) {
    return { success: false as const, error: 'Session not found.' };
  }
  revalidatePath(`/dashboard/${rid}/timeslots`);
  revalidatePath(`/dashboard/${rid}/availability`);
  revalidatePath(`/dashboard/${rid}/availability/blocked`);
  return { success: true as const, restored };
}

export async function previewTimeslotRange(rid: string, input: TimeslotRange) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return { success: false as const, error: 'Unauthorized' };

  const ability = await abilityForUserInSession(session.user.id, rid);
  if (!ability.can('read', 'TimeslotManagementPage')) {
    return { success: false as const, error: 'Forbidden' };
  }

  const parsed = rangeSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false as const, error: 'Enter valid dates and hours.' };
  }

  const range = parsed.data;
  const start = parseLocalDate(range.startDate);
  const end = parseLocalDate(range.endDate);
  if (!start || !end || start > end || range.startHour > range.endHour) {
    return {
      success: false as const,
      error: 'The start cannot be after the end of either range.',
    };
  }

  const dayCount =
    (Date.UTC(end.getFullYear(), end.getMonth(), end.getDate()) -
      Date.UTC(start.getFullYear(), start.getMonth(), start.getDate())) /
      86_400_000 +
    1;
  if (dayCount > 1096) {
    return {
      success: false as const,
      error: 'The preview supports a maximum range of three years.',
    };
  }

  if (!(await findOne(rid))) {
    return { success: false as const, error: 'Session not found.' };
  }

  const slots = await findAll(rid);
  const { additions, removals } = previewTimeslotChanges(slots, range);

  if (removals.length === 0) {
    return {
      success: true as const,
      additionCount: additions.length,
      removalCount: 0,
      affected: [],
      recruiterAvailabilityCount: 0,
      interviewCount: 0,
    };
  }

  const [availabilities, interviews, masks] = await Promise.all([
    db
      .select({
        timeslotId: schema.interviewerAvailability.timeslotId,
        name: schema.user.name,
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
        interviewId: schema.interview.id,
        name: schema.applicant.name,
        surname: schema.applicant.surname,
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
    db
      .select({ timeslotId: schema.availabilityTimeslotMask.timeslotId })
      .from(schema.availabilityTimeslotMask)
      .where(eq(schema.availabilityTimeslotMask.recruitingSessionId, rid)),
  ]);

  const removedIds = new Set(removals.map((slot) => slot.id));
  const details = new Map(
    removals.map((slot) => [
      slot.id,
      {
        id: slot.id,
        startingFrom: slot.startingFrom,
        recruiters: [] as string[],
        candidates: [] as string[],
        adminBlocked: slot.adminBlocked,
        masked: false,
      },
    ])
  );

  let recruiterAvailabilityCount = 0;
  for (const row of availabilities) {
    if (!removedIds.has(row.timeslotId)) continue;
    details.get(row.timeslotId)?.recruiters.push(row.name);
    recruiterAvailabilityCount++;
  }

  let interviewCount = 0;
  for (const row of interviews) {
    if (!removedIds.has(row.timeslotId)) continue;
    details
      .get(row.timeslotId)
      ?.candidates.push(
        row.name
          ? `${row.name} ${row.surname ?? ''}`.trim()
          : `Interview ${row.interviewId}`
      );
    interviewCount++;
  }

  for (const row of masks) {
    const detail = details.get(row.timeslotId);
    if (detail) detail.masked = true;
  }

  const affected = [...details.values()]
    .filter(
      (slot) =>
        slot.recruiters.length > 0 ||
        slot.candidates.length > 0 ||
        slot.adminBlocked ||
        slot.masked
    )
    .sort((a, b) => a.startingFrom.getTime() - b.startingFrom.getTime());

  return {
    success: true as const,
    additionCount: additions.length,
    removalCount: removals.length,
    affected,
    recruiterAvailabilityCount,
    interviewCount,
  };
}
