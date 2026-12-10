import {
  pgTable,
  primaryKey,
  text,
  timestamp,
  numeric,
  boolean,
  integer,
  uniqueIndex,
  pgEnum,
  check,
} from 'drizzle-orm/pg-core';
import { account, user, session, verification } from './auth-schema';
import { relations, sql } from 'drizzle-orm';

const timestamps = {
  updatedAt: timestamp('updated_at')
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
};

export const DEGREE_LEVELS = ['bsc', 'msc', 'phd'] as const;
export const LANGUAGE_LEVELS = [
  'a1',
  'a2',
  'b1',
  'b2',
  'c1',
  'c2',
  'native',
] as const;
export const STAGES = ['a', 'b', 'c', 'd', 'e', 'f', 'z', 's', 'r'] as const;
export const EMAIL_STATUSES = ['pending', 'sent', 'failed'] as const;
export const EMAIL_TYPES = [
  'application_receipt',
  'interview_booking',
] as const;
export const AREAS = [
  'it',
  'hr',
  'tutoring',
  'comms',
  'training',
  'events',
] as const;

export const degreeLevelEnum = pgEnum('degree_level', DEGREE_LEVELS);
export const languageLevelEnum = pgEnum('language_level', LANGUAGE_LEVELS);
export const applicantStageEnum = pgEnum('applicant_stage', STAGES);
export const areaEnum = pgEnum('area', AREAS);

export const recruitingSession = pgTable('recruitment_session', {
  id: text('id').primaryKey(),
  year: integer('year').notNull(),
  semester: integer('semester').notNull(),
  start_date: timestamp('start_date').notNull(),
  end_date: timestamp('end_date').notNull(),
});

export const recruitingSessionRelations = relations(
  recruitingSession,
  ({ many }) => ({
    applicants: many(applicant),
    timeslots: many(timeslot),
    availabilityTimeslotMasks: many(availabilityTimeslotMask),
  })
);

export const applicant = pgTable(
  'applicant',
  {
    id: text('id').primaryKey(),
    recruitingSessionId: text('recruiting_session_id')
      .notNull()
      .references(() => recruitingSession.id),
    name: text('name').notNull(),
    surname: text('surname').notNull(),
    email: text('email').notNull(),
    gpa: numeric('gpa').notNull(),
    degreeLevel: degreeLevelEnum('degree').notNull(),
    course: text('course').notNull(),
    courseArea: text('course_area').notNull(),
    italianLevel: languageLevelEnum('italian_level').notNull(),
    stage: applicantStageEnum('stage').notNull(),
    cvFileId: text('cv_file_id').notNull(),
    spFileId: text('sp_file_id').notNull(),
    interviewId: text('interview_id').references(() => interview.id),
    token: text('token'),
    chosenArea: areaEnum('chosen_area'),
    accepted: boolean('accepted'),
    archived: boolean('archived').notNull().default(false),
    ...timestamps,
  },
  (t) => [check('applicant_gpa_range', sql`${t.gpa} BETWEEN 0 AND 30`)]
);

export const applicantRelations = relations(applicant, ({ one }) => ({
  recruitingSession: one(recruitingSession, {
    fields: [applicant.recruitingSessionId],
    references: [recruitingSession.id],
  }),
  interview: one(interview, {
    fields: [applicant.interviewId],
    references: [interview.id],
  }),
}));

export const stageStatus = pgTable('stage_status', {
  id: text('id').primaryKey(),
  applicantId: text('applicant_id')
    .notNull()
    .references(() => applicant.id),
  assignedById: text('assigned_by_id').references(() => user.id),
  stage: applicantStageEnum('stage').notNull(),
  processed: boolean('processed').default(false).notNull(),
  deletedAt: timestamp('deleted_at'),
  notes: text('notes'),
  ...timestamps,
});

export const timeslot = pgTable('timeslot', {
  id: text('id').primaryKey(),
  recruitingSessionId: text('recruiting_session_id')
    .notNull()
    .references(() => recruitingSession.id),
  startingFrom: timestamp('starting_from').notNull(),
});

export const timeslotRelations = relations(timeslot, ({ many, one }) => ({
  recruitingSession: one(recruitingSession, {
    fields: [timeslot.recruitingSessionId],
    references: [recruitingSession.id],
  }),
  interviews: many(interview),
  interviewerAvailability: many(interviewerAvailability),
  availabilityTimeslotMasks: many(availabilityTimeslotMask),
}));

export const availabilityTimeslotMask = pgTable(
  'availability_timeslot_mask',
  {
    recruitingSessionId: text('recruiting_session_id')
      .notNull()
      .references(() => recruitingSession.id),
    timeslotId: text('timeslot_id')
      .notNull()
      .references(() => timeslot.id),
  },
  (t) => [primaryKey({ columns: [t.recruitingSessionId, t.timeslotId] })]
);

export const availabilityTimeslotMaskRelations = relations(
  availabilityTimeslotMask,
  ({ one }) => ({
    recruitingSession: one(recruitingSession, {
      fields: [availabilityTimeslotMask.recruitingSessionId],
      references: [recruitingSession.id],
    }),
    timeslot: one(timeslot, {
      fields: [availabilityTimeslotMask.timeslotId],
      references: [timeslot.id],
    }),
  })
);

export const interview = pgTable('interview', {
  id: text('id').primaryKey(),
  timeslotId: text('timeslot_id')
    .references(() => timeslot.id)
    .notNull(),
  meetingId: text('meeting_id'),
  reportDocId: text('report_doc_id'),
  confirmed: boolean('confirmed').default(false).notNull(),
});

export const interviewRelations = relations(interview, ({ one, many }) => ({
  interviewee: one(applicant),
  timeslot: one(timeslot, {
    fields: [interview.timeslotId],
    references: [timeslot.id],
  }),
  interviewers: many(usersToInterviews),
}));

export const userRelations = relations(user, ({ many }) => ({
  interviews: many(usersToInterviews),
  interviewerAvailability: many(interviewerAvailability),
}));

export const usersToInterviews = pgTable(
  'users_to_interviews',
  {
    userId: text('user_id')
      .notNull()
      .references(() => user.id),
    interviewId: text('interview_id')
      .notNull()
      .references(() => interview.id),
  },
  (t) => [primaryKey({ columns: [t.interviewId, t.userId] })]
);

export const usersToInterviewsRelations = relations(
  usersToInterviews,
  ({ one }) => ({
    user: one(user, {
      fields: [usersToInterviews.userId],
      references: [user.id],
    }),
    interview: one(interview, {
      fields: [usersToInterviews.interviewId],
      references: [interview.id],
    }),
  })
);

export const interviewerAvailability = pgTable(
  'interviewer_availability',
  {
    userId: text('user_id')
      .notNull()
      .references(() => user.id),
    timeslotId: text('timeslot_id')
      .notNull()
      .references(() => timeslot.id),
    ...timestamps,
  },
  (t) => [primaryKey({ columns: [t.userId, t.timeslotId] })]
);

export const interviewerAvailabilityRelations = relations(
  interviewerAvailability,
  ({ one }) => ({
    user: one(user, {
      fields: [interviewerAvailability.userId],
      references: [user.id],
    }),
    timeslot: one(timeslot, {
      fields: [interviewerAvailability.timeslotId],
      references: [timeslot.id],
    }),
  })
);

export const usersToRecruitingSessions = pgTable(
  'users_to_recruiting_sessions',
  {
    userId: text('user_id')
      .notNull()
      .references(() => user.id),
    recruitingSessionId: text('recruiting_session_id')
      .notNull()
      .references(() => recruitingSession.id),
    role: integer('role').notNull(),
    ...timestamps,
  },
  (t) => [
    primaryKey({ columns: [t.recruitingSessionId, t.userId] }),
    check(
      'users_to_recruiting_sessions_role_range',
      sql`${t.role} BETWEEN 0 AND 3`
    ),
  ]
);

export const usersToRecruitingSessionsRelations = relations(
  usersToRecruitingSessions,
  ({ one }) => ({
    user: one(user, {
      fields: [usersToRecruitingSessions.userId],
      references: [user.id],
    }),
    recruitingSession: one(recruitingSession, {
      fields: [usersToRecruitingSessions.recruitingSessionId],
      references: [recruitingSession.id],
    }),
  })
);

export const emailLog = pgTable(
  'email_log',
  {
    id: text('id').primaryKey(),
    applicantId: text('applicant_id').references(() => applicant.id, {
      onDelete: 'cascade',
    }),
    stageStatusId: text('stage_status_id').references(() => stageStatus.id, {
      onDelete: 'cascade',
    }),
    type: text('type', { enum: EMAIL_TYPES }).notNull(),
    recipient: text('recipient').notNull(),
    subject: text('subject').notNull(),
    html: text('html').notNull(),
    status: text('status', { enum: EMAIL_STATUSES })
      .default('pending')
      .notNull(),
    attempts: integer('attempts').default(0).notNull(),
    lastError: text('last_error'),
    providerMessageId: text('provider_message_id'),
    sentAt: timestamp('sent_at'),
    ...timestamps,
  },
  (t) => [
    uniqueIndex('email_log_stage_status_type_uq').on(t.stageStatusId, t.type),
  ]
);

export { account, user, session, verification };
