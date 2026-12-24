import { db, schema } from '@/db';
import { and, desc, eq, sql } from 'drizzle-orm';

export async function getApplicantEmails(applicantId: string) {
  return db
    .select({
      id: schema.emailLog.id,
      stageStatusId: schema.emailLog.stageStatusId,
      stage: schema.stageStatus.stage,
      type: schema.emailLog.type,
      recipient: schema.emailLog.recipient,
      subject: schema.emailLog.subject,
      hasContent: sql<boolean>`length(trim(${schema.emailLog.html})) > 0`,
      status: schema.emailLog.status,
      attempts: schema.emailLog.attempts,
      providerMessageId: schema.emailLog.providerMessageId,
      sentAt: schema.emailLog.sentAt,
      createdAt: schema.emailLog.createdAt,
      updatedAt: schema.emailLog.updatedAt,
    })
    .from(schema.emailLog)
    .leftJoin(
      schema.stageStatus,
      and(
        eq(schema.emailLog.stageStatusId, schema.stageStatus.id),
        eq(schema.stageStatus.applicantId, applicantId)
      )
    )
    .where(eq(schema.emailLog.applicantId, applicantId))
    .orderBy(desc(schema.emailLog.createdAt));
}

export type ApplicantEmail = Awaited<
  ReturnType<typeof getApplicantEmails>
>[number];

export async function getApplicantEmailContent(
  applicantId: string,
  emailId: string
): Promise<{ html: string } | null> {
  const rows = await db
    .select({
      html: schema.emailLog.html,
    })
    .from(schema.emailLog)
    .where(
      and(
        eq(schema.emailLog.applicantId, applicantId),
        eq(schema.emailLog.id, emailId)
      )
    )
    .limit(1);

  return rows[0] ?? null;
}
