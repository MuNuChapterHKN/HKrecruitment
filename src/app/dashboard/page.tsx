import { getTranslations } from 'next-intl/server';
import { findLatest } from '@/lib/services/recruitmentSessions';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { auth } from '@/lib/server/auth';
import { AuthUserRole } from '@/lib/server/authTypes';
import { headers } from 'next/headers';

export default async function DashboardHomepage() {
  const tMessages = await getTranslations('Dashboard');
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return null;
  const latestRecruitment = await findLatest();

  if (latestRecruitment) redirect('/dashboard/' + latestRecruitment.id);

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-background to-muted/20">
      <div className="w-full max-w-md text-center">
        <div className="rounded-lg border bg-card p-8 shadow-lg">
          <div className="mb-6">
            <h1 className="text-3xl font-bold tracking-tight">
              {tMessages('noRecruitmentsFound')}{' '}
            </h1>
            <p className="text-muted-foreground mt-3 text-base">
              {session.user.role === AuthUserRole.Admin
                ? tMessages('createFirstRecruitmentSessionHint')
                : tMessages('askAdminToCreateFirstRecruitmentSession')}
            </p>
          </div>
          {session.user.role === AuthUserRole.Admin && (
            <Button asChild size="lg" className="w-full">
              <Link href="/dashboard/recruitments/new">
                {tMessages('newRecruitmentSession')}{' '}
              </Link>
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
