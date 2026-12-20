import { db, schema, type DbExecutor } from '@/db';
import { and, eq } from 'drizzle-orm';

const tsl = schema.timeslot;

export const TIMESLOT_AVAILABILITY_MARGIN = 1;

export const findAll = async (rid: string, executor: DbExecutor = db) =>
  await executor.select().from(tsl).where(eq(tsl.recruitingSessionId, rid));

export const findAllMasked = async (rid: string) =>
  await db
    .select({
      id: tsl.id,
      recruitingSessionId: tsl.recruitingSessionId,
      startingFrom: tsl.startingFrom,
      adminBlocked: tsl.adminBlocked,
    })
    .from(tsl)
    .innerJoin(
      schema.availabilityTimeslotMask,
      and(
        eq(tsl.id, schema.availabilityTimeslotMask.timeslotId),
        eq(schema.availabilityTimeslotMask.recruitingSessionId, rid)
      )
    )
    .where(eq(tsl.recruitingSessionId, rid));

export const findForUser = async (userId: string) => {
  const availabilities = await db
    .select()
    .from(schema.interviewerAvailability)
    .where(eq(schema.interviewerAvailability.userId, userId));

  return availabilities.map((a) => a.timeslotId);
};

export const findTimeslotsWithInterviewsForUser = async (
  userId: string,
  executor: DbExecutor = db
) => {
  const interviews = await executor
    .select({
      timeslotId: schema.interview.timeslotId,
    })
    .from(schema.usersToInterviews)
    .innerJoin(
      schema.interview,
      eq(schema.usersToInterviews.interviewId, schema.interview.id)
    )
    .where(eq(schema.usersToInterviews.userId, userId));

  return interviews.map((i) => i.timeslotId);
};

export const findBlockedTimeslotsForUser = async (
  rid: string,
  userId: string,
  executor: DbExecutor = db
) => {
  const pendingInterviews = await executor
    .select({ timeslotId: schema.interview.timeslotId })
    .from(schema.interview)
    .innerJoin(
      schema.timeslot,
      eq(schema.interview.timeslotId, schema.timeslot.id)
    )
    .where(
      and(
        eq(schema.timeslot.recruitingSessionId, rid),
        eq(schema.interview.confirmed, false)
      )
    );

  const blockedTimeslotIds = new Set(
    pendingInterviews.map(({ timeslotId }) => timeslotId)
  );

  const userAvailabilities = await executor
    .select({ timeslotId: schema.interviewerAvailability.timeslotId })
    .from(schema.interviewerAvailability)
    .where(eq(schema.interviewerAvailability.userId, userId));

  return userAvailabilities
    .map((availability) => availability.timeslotId)
    .filter((timeslotId) => blockedTimeslotIds.has(timeslotId));
};

const findPendingInterviewSummaries = async (rid: string) => {
  return await db
    .select({
      timeslotId: schema.interview.timeslotId,
      applicantId: schema.applicant.id,
      applicantName: schema.applicant.name,
      applicantSurname: schema.applicant.surname,
    })
    .from(schema.interview)
    .innerJoin(
      schema.applicant,
      eq(schema.interview.id, schema.applicant.interviewId)
    )
    .innerJoin(
      schema.timeslot,
      eq(schema.interview.timeslotId, schema.timeslot.id)
    )
    .where(
      and(
        eq(schema.timeslot.recruitingSessionId, rid),
        eq(schema.interview.confirmed, false)
      )
    );
};

const buildAggregatedAvailability = async (
  rid: string,
  allTimeslots: Awaited<ReturnType<typeof findAll>>
) => {
  const timeslotIndices = new Map<string, number>();
  const sortedTimeslots = [...allTimeslots].sort(
    (a, b) => a.startingFrom.getTime() - b.startingFrom.getTime()
  );
  sortedTimeslots.forEach((ts, index) => {
    timeslotIndices.set(ts.id, index);
  });

  const interviewData = await db
    .select({
      timeslotId: schema.interview.timeslotId,
      interviewId: schema.interview.id,
      meetingId: schema.interview.meetingId,
      applicantName: schema.applicant.name,
      applicantSurname: schema.applicant.surname,
      applicantId: schema.applicant.id,
      interviewerId: schema.usersToInterviews.userId,
      interviewerName: schema.user.name,
    })
    .from(schema.interview)
    .innerJoin(
      schema.applicant,
      eq(schema.interview.id, schema.applicant.interviewId)
    )
    .innerJoin(
      schema.usersToInterviews,
      eq(schema.interview.id, schema.usersToInterviews.interviewId)
    )
    .innerJoin(schema.user, eq(schema.usersToInterviews.userId, schema.user.id))
    .innerJoin(
      schema.timeslot,
      eq(schema.interview.timeslotId, schema.timeslot.id)
    )
    .where(eq(schema.timeslot.recruitingSessionId, rid));

  const timeslotInterviewMap = new Map<
    string,
    {
      meetingId: string;
      applicant: { name: string; surname: string; id: string };
      interviewers: string[];
      interviewerIds: string[];
    }[]
  >();

  interviewData.forEach((record) => {
    if (!timeslotInterviewMap.has(record.timeslotId)) {
      timeslotInterviewMap.set(record.timeslotId, []);
    }
    const interviews = timeslotInterviewMap.get(record.timeslotId)!;

    let interview = interviews.find((i) => i.meetingId === record.meetingId);
    if (!interview) {
      interview = {
        meetingId: record.meetingId || '',
        applicant: {
          name: record.applicantName,
          surname: record.applicantSurname,
          id: record.applicantId,
        },
        interviewers: [],
        interviewerIds: [],
      };
      interviews.push(interview);
    }

    if (
      record.interviewerName &&
      !interview.interviewers.includes(record.interviewerName)
    ) {
      interview.interviewers.push(record.interviewerName);
    }

    if (
      record.interviewerId &&
      !interview.interviewerIds.includes(record.interviewerId)
    ) {
      interview.interviewerIds.push(record.interviewerId);
    }
  });

  const pendingInterviewData = await findPendingInterviewSummaries(rid);
  const pendingApplicantsByTimeslotId = new Map<
    string,
    { id: string; name: string; surname: string }[]
  >();
  pendingInterviewData.forEach((record) => {
    const applicant = {
      id: record.applicantId,
      name: record.applicantName,
      surname: record.applicantSurname,
    };

    if (!pendingApplicantsByTimeslotId.has(record.timeslotId)) {
      pendingApplicantsByTimeslotId.set(record.timeslotId, []);
    }
    pendingApplicantsByTimeslotId.get(record.timeslotId)!.push(applicant);
  });

  const blockedApplicantsByIndex = new Map<
    number,
    {
      id: string;
      name: string;
      surname: string;
      causeTimeslotId: string;
    }[]
  >();

  pendingApplicantsByTimeslotId.forEach((applicants, timeslotId) => {
    const pendingIndex = timeslotIndices.get(timeslotId);
    if (pendingIndex === undefined) return;

    for (
      let i = pendingIndex - TIMESLOT_AVAILABILITY_MARGIN;
      i <= pendingIndex + TIMESLOT_AVAILABILITY_MARGIN;
      i++
    ) {
      if (i < 0 || i >= sortedTimeslots.length) continue;

      if (!blockedApplicantsByIndex.has(i)) {
        blockedApplicantsByIndex.set(i, []);
      }

      blockedApplicantsByIndex.get(i)!.push(
        ...applicants.map((applicant) => ({
          ...applicant,
          causeTimeslotId: timeslotId,
        }))
      );
    }
  });

  const userInterviews = new Map<string, Set<number>>();
  interviewData.forEach((row) => {
    if (row.interviewerId && row.timeslotId) {
      const timeslotIndex = timeslotIndices.get(row.timeslotId);
      if (timeslotIndex !== undefined) {
        if (!userInterviews.has(row.interviewerId)) {
          userInterviews.set(row.interviewerId, new Set());
        }
        userInterviews.get(row.interviewerId)!.add(timeslotIndex);
      }
    }
  });

  const availabilityData = await db
    .select({
      timeslotId: schema.interviewerAvailability.timeslotId,
      userId: schema.interviewerAvailability.userId,
      userName: schema.user.name,
      isFirstTime: schema.user.isFirstTime,
    })
    .from(schema.interviewerAvailability)
    .innerJoin(
      schema.user,
      eq(schema.interviewerAvailability.userId, schema.user.id)
    )
    .innerJoin(
      schema.timeslot,
      eq(schema.interviewerAvailability.timeslotId, schema.timeslot.id)
    )
    .where(eq(schema.timeslot.recruitingSessionId, rid));

  const allInterviewTimeslotIds = await db
    .select({ timeslotId: schema.interview.timeslotId })
    .from(schema.interview)
    .innerJoin(
      schema.timeslot,
      eq(schema.interview.timeslotId, schema.timeslot.id)
    )
    .where(eq(schema.timeslot.recruitingSessionId, rid));

  const conflictingTimeslotIds = new Set([
    ...availabilityData.map((record) => record.timeslotId),
    ...allInterviewTimeslotIds.map((record) => record.timeslotId),
  ]);

  const timeslotAvailabilityMap = new Map<
    string,
    { users: string[]; firstTimeUsers: string[]; userIds: string[] }
  >();

  availabilityData.forEach((record) => {
    if (!timeslotAvailabilityMap.has(record.timeslotId)) {
      timeslotAvailabilityMap.set(record.timeslotId, {
        users: [],
        firstTimeUsers: [],
        userIds: [],
      });
    }
    const data = timeslotAvailabilityMap.get(record.timeslotId)!;

    const currentIndex = timeslotIndices.get(record.timeslotId)!;
    const userInterviewIndices = userInterviews.get(record.userId);

    let isAvailable = true;
    if (userInterviewIndices) {
      for (
        let i = currentIndex - TIMESLOT_AVAILABILITY_MARGIN;
        i <= currentIndex + TIMESLOT_AVAILABILITY_MARGIN;
        i++
      ) {
        if (userInterviewIndices.has(i)) {
          isAvailable = false;
          break;
        }
      }
    }

    if (isAvailable) {
      data.users.push(record.userName);
      data.userIds.push(record.userId);
      if (record.isFirstTime) {
        data.firstTimeUsers.push(record.userName);
      }
    }
  });

  return allTimeslots.map((ts) => {
    const availability = timeslotAvailabilityMap.get(ts.id) || {
      users: [],
      firstTimeUsers: [],
      userIds: [],
    };
    const interviews = timeslotInterviewMap.get(ts.id) || [];
    const blockedBy =
      blockedApplicantsByIndex.get(timeslotIndices.get(ts.id)!) || [];

    return {
      id: ts.id,
      startingFrom: ts.startingFrom,
      adminBlocked: ts.adminBlocked,
      adminBlockConflict: conflictingTimeslotIds.has(ts.id),
      totalUsers: availability.users.length,
      firstTimeUsers: availability.firstTimeUsers.length,
      userNames: availability.users,
      userIds: availability.userIds,
      firstTimeUserNames: availability.firstTimeUsers,
      interviews,
      blockedBy,
    };
  });
};

export const findWithAggregatedAvailability = async (rid: string) => {
  return await buildAggregatedAvailability(rid, await findAll(rid));
};

export const findWithMaskedAggregatedAvailability = async (rid: string) => {
  return await buildAggregatedAvailability(rid, await findAllMasked(rid));
};

const hasInterviewWithinMargin = (
  interviewIndices: Set<number>,
  currentIndex: number
) => {
  for (
    let i = currentIndex - TIMESLOT_AVAILABILITY_MARGIN;
    i <= currentIndex + TIMESLOT_AVAILABILITY_MARGIN;
    i++
  ) {
    if (interviewIndices.has(i)) {
      return true;
    }
  }
  return false;
};

export const findAvailableForBooking = async (
  rid: string,
  executor: DbExecutor = db
) => {
  const now = new Date();
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate()); // TODO: temporary remove the 48h check
  tomorrow.setHours(0, 0, 0, 0);

  const allTimeslots = await findAll(rid, executor);
  const futureTimeslots = allTimeslots.filter(
    (ts) => ts.startingFrom >= tomorrow
  );

  const allTimeslotsWithInterviews = await executor
    .select({
      timeslotId: schema.timeslot.id,
      startingFrom: schema.timeslot.startingFrom,
      interviewId: schema.interview.id,
      userId: schema.usersToInterviews.userId,
      confirmed: schema.interview.confirmed,
    })
    .from(schema.timeslot)
    .leftJoin(
      schema.interview,
      eq(schema.timeslot.id, schema.interview.timeslotId)
    )
    .leftJoin(
      schema.usersToInterviews,
      eq(schema.interview.id, schema.usersToInterviews.interviewId)
    )
    .where(eq(schema.timeslot.recruitingSessionId, rid));

  const timeslotIndices = new Map<string, number>();
  const sortedTimeslots = [...allTimeslots].sort(
    (a, b) => a.startingFrom.getTime() - b.startingFrom.getTime()
  );
  sortedTimeslots.forEach((ts, index) => {
    timeslotIndices.set(ts.id, index);
  });

  const userInterviews = new Map<string, Set<number>>();
  const pendingTimeslotIndices = new Set<number>();
  allTimeslotsWithInterviews.forEach((row) => {
    if (row.interviewId && row.confirmed === false) {
      const timeslotIndex = timeslotIndices.get(row.timeslotId);
      if (timeslotIndex !== undefined) {
        pendingTimeslotIndices.add(timeslotIndex);
      }
    }

    if (row.userId && row.interviewId && row.timeslotId) {
      const timeslotIndex = timeslotIndices.get(row.timeslotId);
      if (timeslotIndex !== undefined) {
        if (!userInterviews.has(row.userId)) {
          userInterviews.set(row.userId, new Set());
        }
        userInterviews.get(row.userId)!.add(timeslotIndex);
      }
    }
  });

  const availabilities = await executor
    .select({
      userId: schema.interviewerAvailability.userId,
      timeslotId: schema.interviewerAvailability.timeslotId,
      isFirstTime: schema.user.isFirstTime,
    })
    .from(schema.interviewerAvailability)
    .innerJoin(
      schema.timeslot,
      eq(schema.interviewerAvailability.timeslotId, schema.timeslot.id)
    )
    .innerJoin(
      schema.user,
      eq(schema.interviewerAvailability.userId, schema.user.id)
    )
    .where(eq(schema.timeslot.recruitingSessionId, rid));

  const availableTimeslots: string[] = [];

  for (const timeslot of futureTimeslots) {
    if (timeslot.adminBlocked) continue;
    const currentIndex = timeslotIndices.get(timeslot.id)!;

    if (hasInterviewWithinMargin(pendingTimeslotIndices, currentIndex)) {
      continue;
    }

    const usersAvailableInSlot = availabilities.filter(
      (a) => a.timeslotId === timeslot.id
    );

    const actuallyAvailableUsers = usersAvailableInSlot.filter((user) => {
      const userInterviewIndices = userInterviews.get(user.userId);
      if (!userInterviewIndices) return true;

      return !hasInterviewWithinMargin(userInterviewIndices, currentIndex);
    });

    const firstTimeCount = actuallyAvailableUsers.filter(
      (user) => user.isFirstTime
    ).length;

    let count = actuallyAvailableUsers.length - firstTimeCount;

    if (firstTimeCount > 0) count++;

    if (count >= 2) availableTimeslots.push(timeslot.id);
  }

  return futureTimeslots.filter((ts) => availableTimeslots.includes(ts.id));
};
