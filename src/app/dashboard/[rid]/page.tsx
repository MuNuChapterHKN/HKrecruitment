import { getTranslations } from 'next-intl/server';
import { auth } from '@/lib/server/auth';
import { headers } from 'next/headers';
import { findUserRoleForSession } from '@/lib/services/recruitmentSessions';
import { AuthUserRole } from '@/lib/server/authTypes';
import { notFound } from 'next/navigation';
import { GuestOverview } from './GuestOverview';
import { getDashboardData } from '@/lib/services/dashboard';
import { ActivityChart } from '@/components/dashboard/ActivityChart';
import { StageSummary } from '@/components/dashboard/StageSummary';
import { CourseSummary } from '@/components/dashboard/CourseSummary';
import { LatestApplicantsSection } from '@/components/dashboard/LatestApplicantsSection';

export default async function Dashboard({
  params,
}: PageProps<'/dashboard/[rid]'>) {
  const tMessages = await getTranslations('Dashboard');
  const session = await auth.api.getSession({
    headers: await headers(),
  });
  if (!session) return null;

  const { rid } = await params;

  const role = await findUserRoleForSession(session.user.id, rid);

  if (role === AuthUserRole.Guest) {
    return <GuestOverview name={session.user.name} />;
  }

  const data = await getDashboardData(rid);
  if (!data.session) notFound();

  const {
    session: recruitmentSession,
    activity,
    stageCounts,
    courseCounts,
    latestApplicants,
  } = data;

  return (
    <main className="px-6 py-4 space-y-6">
      <header>
        <h1 className="text-2xl font-bold">
          {tMessages('recruitment')} {recruitmentSession.year}{' '}
          {tMessages('semester')} {recruitmentSession.semester}
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          {tMessages('dashboardOverviewDescription')}{' '}
        </p>
      </header>

      <section className="rounded-lg border bg-card p-4">
        <h2 className="text-base font-semibold mb-4">
          {tMessages('applicantActivity')}
        </h2>
        <ActivityChart activity={activity} />
      </section>

      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <StageSummary stageCounts={stageCounts} />
        <CourseSummary courseCounts={courseCounts} />
      </section>

      {/* <AutomationsSection automations={automations} /> */}

      <LatestApplicantsSection applicants={latestApplicants} />
    </main>
  );
}
