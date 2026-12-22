'use server';

import { db, schema } from '@/db';
import { nanoid } from 'nanoid';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { auth } from '@/lib/server/auth';
import { defineAbilityFor } from '@/lib/abilities/user';
import { headers } from 'next/headers';
import { AuthUserRole } from '@/lib/server/authTypes';
import { getTranslations } from 'next-intl/server';

type MessagesTranslator = Awaited<
  ReturnType<typeof getTranslations<'RecruitmentForm'>>
>;

const createRecruitmentSessionSchema = (t: MessagesTranslator) =>
  z
    .object({
      year: z.coerce
        .number()
        .int(t('yearMustBeAnInteger'))
        .min(2000, t('yearMustBeAtLeast'))
        .max(3000, t('yearMustBeAtMost')),
      semester: z.coerce
        .number()
        .int(t('semesterMustBeAnInteger'))
        .min(1, t('semesterMustBeAtLeast'))
        .max(10, t('semesterMustBeAtMost')),
      start_date: z.coerce.date({ message: t('invalidStartDate') }),
      end_date: z.coerce.date({ message: t('invalidEndDate') }),
      startHour: z.coerce
        .number()
        .int(t('startHourMustBeAnInteger'))
        .min(0, t('startHourMustBeAtLeast'))
        .max(23, t('startHourMustBeAtMost'))
        .default(9),
      endHour: z.coerce
        .number()
        .int(t('endHourMustBeAnInteger'))
        .min(0, t('endHourMustBeAtLeast'))
        .max(23, t('endHourMustBeAtMost'))
        .default(20),
    })
    .refine((data) => data.start_date < data.end_date, {
      message: t('startDateMustBeBeforeEndDate'),
      path: ['end_date'],
    })
    .refine((data) => data.startHour < data.endHour, {
      message: t('startHourMustBeBeforeEndHour'),
      path: ['endHour'],
    });

function generateTimeslots(
  recruitingSessionId: string,
  startDate: Date,
  endDate: Date,
  startHour: number,
  endHour: number
) {
  const timeslots = [];
  const currentDate = new Date(startDate);
  currentDate.setHours(0, 0, 0, 0);

  const finalDate = new Date(endDate);
  finalDate.setHours(0, 0, 0, 0);

  while (currentDate <= finalDate) {
    for (let hour = startHour; hour <= endHour; hour++) {
      const timeslotDate = new Date(currentDate);
      timeslotDate.setHours(hour, 0, 0, 0);

      timeslots.push({
        id: nanoid(),
        recruitingSessionId,
        startingFrom: timeslotDate,
      });
    }

    currentDate.setDate(currentDate.getDate() + 1);
  }

  return timeslots;
}

export async function createRecruitmentSession(
  formData: FormData,
  startHour?: number,
  endHour?: number
) {
  const t = await getTranslations('RecruitmentForm');
  const tErrors = await getTranslations('ActionErrors');
  const tRecruitmentActions = await getTranslations('RecruitmentActions');
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return { success: false, error: tErrors('unauthorized') };

  const ability = defineAbilityFor(session.user);
  if (!ability.can('manage', 'RecruitmentActions')) {
    return { success: false, error: tErrors('forbidden') };
  }
  try {
    const rawData = {
      year: formData.get('year'),
      semester: formData.get('semester'),
      start_date: formData.get('start_date'),
      end_date: formData.get('end_date'),
      startHour,
      endHour,
    };

    const validatedData = createRecruitmentSessionSchema(t).parse(rawData);

    const id = nanoid();

    const timeslots = generateTimeslots(
      id,
      validatedData.start_date,
      validatedData.end_date,
      validatedData.startHour,
      validatedData.endHour
    );

    await db.transaction(async (tx) => {
      await tx.insert(schema.recruitingSession).values({
        id,
        year: validatedData.year,
        semester: validatedData.semester,
        start_date: validatedData.start_date,
        end_date: validatedData.end_date,
      });

      await tx.insert(schema.usersToRecruitingSessions).values({
        userId: session.user.id,
        recruitingSessionId: id,
        role: AuthUserRole.Admin,
      });

      if (timeslots.length > 0) {
        await tx.insert(schema.timeslot).values(timeslots);
      }
    });

    revalidatePath('/dashboard/[rid]/recruitments');

    return { success: true, id };
  } catch (error) {
    if (error instanceof z.ZodError) {
      const firstError = error.issues[0];
      return { success: false, error: firstError.message };
    }

    console.error('Error creating recruitment session:', error);
    return {
      success: false,
      error: tRecruitmentActions('failedToCreateRecruitmentSession'),
    };
  }
}
