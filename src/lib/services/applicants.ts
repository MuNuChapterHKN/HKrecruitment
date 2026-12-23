import { db, schema } from '@/db';
import { applicant } from '@/db/schema';
import { and, desc, eq } from 'drizzle-orm';
import { createInsertSchema } from 'drizzle-zod';
import { z } from 'zod';
import { DEGREE_LEVELS, LANGUAGE_LEVELS } from '@/db/schema';

const appl = schema.applicant;

export const listAllApplicants = async (rid: string) =>
  await db
    .select()
    .from(appl)
    .where(eq(appl.recruitingSessionId, rid))
    .orderBy(desc(appl.createdAt));

export async function getApplicantById(id: string) {
  const rows = await db.select().from(applicant).where(eq(applicant.id, id));
  return rows.length ? rows[0] : null;
}

type InsertApplicantMessages = {
  nameRequired: string;
  surnameRequired: string;
  invalidEmail: string;
  gpaMinimum: string;
  gpaMaximum: string;
  courseRequired: string;
  courseAreaRequired: string;
};

export const createInsertApplicantSchema = (
  messages: InsertApplicantMessages
) =>
  createInsertSchema(applicant)
    .pick({
      name: true,
      surname: true,
      email: true,
      gpa: true,
      degreeLevel: true,
      course: true,
      courseArea: true,
      italianLevel: true,
    })
    .extend({
      name: z.string().nonempty(messages.nameRequired),
      surname: z.string().nonempty(messages.surnameRequired),
      email: z.email(messages.invalidEmail),
      gpa: z.number().min(0, messages.gpaMinimum).max(30, messages.gpaMaximum),
      degreeLevel: z.enum([...DEGREE_LEVELS] as [string, ...string[]]),
      course: z.string().nonempty(messages.courseRequired),
      courseArea: z.string().nonempty(messages.courseAreaRequired),
      italianLevel: z.enum([...LANGUAGE_LEVELS] as [string, ...string[]]),
    });

export type InsertApplicant = z.infer<
  ReturnType<typeof createInsertApplicantSchema>
>;

export async function setApplicantArchived(
  rid: string,
  applicantId: string,
  archived: boolean
) {
  await db
    .update(appl)
    .set({ archived })
    .where(and(eq(appl.id, applicantId), eq(appl.recruitingSessionId, rid)));
}
