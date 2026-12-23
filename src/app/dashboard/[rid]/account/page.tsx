import { getTranslations } from 'next-intl/server';
import Link from 'next/link';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { ArrowUpRight, CalendarDays, Send } from 'lucide-react';
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
  Badge,
  Button,
} from '@/components';
import { auth } from '@/lib/server/auth';
import { AuthUserRole, authRoleTranslationKeys } from '@/lib/server/authTypes';
import {
  findForUser,
  findOne,
  findUserRoleForSession,
} from '@/lib/services/recruitmentSessions';
import { cn } from '@/lib/utils';
import { FirstInterviewBadge } from './FirstInterviewBadge';

export default async function AccountPage({
  params,
}: PageProps<'/dashboard/[rid]/account'>) {
  const tMessages = await getTranslations('Account');
  const tRoles = await getTranslations('Roles');
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return null;

  const { rid } = await params;
  const [recruitment, sessionRole, memberships] = await Promise.all([
    findOne(rid),
    findUserRoleForSession(session.user.id, rid),
    findForUser(session.user.id),
  ]);
  if (!recruitment) notFound();

  const { user } = session;
  const initials = user.name
    .split(' ')
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();

  return (
    <main className="mx-auto w-full max-w-5xl space-y-6 px-4 py-8 sm:px-6 lg:py-12">
      <header className="mb-8 space-y-1">
        <h1 className="text-3xl font-semibold tracking-tight">
          {tMessages('account')}
        </h1>
        <p className="text-muted-foreground">
          {tMessages('yourProfileAndConnectedServices')}{' '}
        </p>
      </header>

      <section className="rounded-2xl border bg-card p-6 sm:p-8">
        <div className="space-y-1">
          <h2 className="text-xl font-semibold">{tMessages('profile')}</h2>
          <p className="text-sm text-muted-foreground">
            {tMessages('detailsAssociatedWithYourSignIn')}{' '}
          </p>
        </div>
        <div className="mt-8 flex flex-col gap-5 sm:flex-row sm:items-center">
          <Avatar className="size-20 border sm:size-24">
            {user.image && <AvatarImage src={user.image} alt={user.name} />}
            <AvatarFallback className="text-2xl">{initials}</AvatarFallback>
          </Avatar>
          <div className="min-w-0 space-y-2">
            <h3 className="text-xl font-semibold">{user.name}</h3>
            <p className="break-all text-muted-foreground">{user.email}</p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <FirstInterviewBadge isFirstTime={Boolean(user.isFirstTime)} />
              {user.role === AuthUserRole.Admin && (
                <Badge variant="secondary">{tMessages('platformAdmin')}</Badge>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border bg-card p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h2 className="flex items-center gap-2 text-xl font-semibold">
              <Send className="size-5" aria-hidden="true" />
              {tMessages('telegram')}{' '}
            </h2>
            <p className="text-sm text-muted-foreground">
              {tMessages('telegramNotificationsWillBeAvailableHere')}{' '}
            </p>
          </div>
          <Badge variant="outline">{tMessages('notConnected')}</Badge>
        </div>
        <p className="mt-8 text-sm text-muted-foreground">
          {tMessages('noTelegramAccountIsLinkedToYourProfileYet')}{' '}
        </p>
      </section>

      <section className="rounded-2xl border bg-card p-6 sm:p-8">
        <div className="space-y-1">
          <h2 className="flex items-center gap-2 text-xl font-semibold">
            <CalendarDays className="size-5" aria-hidden="true" />
            {tMessages('currentRecruitmentSession')}{' '}
          </h2>
          <p className="text-sm text-muted-foreground">
            {tMessages('yourAccessToTheSelectedSession')}{' '}
          </p>
        </div>
        <div className="mt-7 grid gap-5 sm:grid-cols-2">
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">
              {tMessages('session')}
            </p>
            <p className="font-medium">
              {recruitment.year} {tMessages('semester')} {recruitment.semester}
            </p>
          </div>
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">
              {tMessages('assignedRole')}
            </p>
            <Badge variant="secondary" className="capitalize">
              {tRoles(
                authRoleTranslationKeys[
                  sessionRole as keyof typeof authRoleTranslationKeys
                ]
              )}
            </Badge>
          </div>
        </div>
        <div className="mt-6 flex flex-wrap gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href={`/dashboard/${rid}/me/availability`}>
              {tMessages('myAvailability')} <ArrowUpRight className="size-4" />
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href={`/dashboard/${rid}/me/interviews`}>
              {tMessages('myInterviews')} <ArrowUpRight className="size-4" />
            </Link>
          </Button>
        </div>
      </section>

      <section className="rounded-2xl border bg-card p-6 sm:p-8">
        <div className="space-y-1">
          <h2 className="text-xl font-semibold">
            {tMessages('recruitmentSessions')}
          </h2>
          <p className="text-sm text-muted-foreground">
            {tMessages('sessionsYouBelongToAndYourRoleInEachOne')}{' '}
          </p>
        </div>
        {memberships.length > 0 ? (
          <ul className="mt-7 divide-y rounded-lg border">
            {memberships.map((membership) => (
              <li key={membership.id}>
                <Link
                  href={`/dashboard/${membership.id}`}
                  className={cn(
                    'flex flex-wrap items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-muted/50',
                    membership.id === rid && 'bg-muted/30'
                  )}
                >
                  <span className="flex items-center gap-2 font-medium">
                    {membership.year} {tMessages('semester')}{' '}
                    {membership.semester}
                    {membership.id === rid && (
                      <span className="text-xs font-normal text-muted-foreground">
                        {tMessages('current')}{' '}
                      </span>
                    )}
                  </span>
                  <span className="flex items-center gap-3">
                    <Badge variant="outline" className="capitalize">
                      {tRoles(
                        authRoleTranslationKeys[
                          membership.role as keyof typeof authRoleTranslationKeys
                        ] ?? 'guest'
                      )}
                    </Badge>
                    <ArrowUpRight
                      className="size-4 text-muted-foreground"
                      aria-hidden="true"
                    />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-7 text-sm text-muted-foreground">
            {tMessages('youDoNotBelongToAnyRecruitmentSessionsYet')}{' '}
          </p>
        )}
      </section>
    </main>
  );
}
