import Link from 'next/link';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { ArrowUpRight, CalendarDays, Info, Send } from 'lucide-react';
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
  Badge,
  Button,
} from '@/components';
import { auth } from '@/lib/server/auth';
import { AuthUserRole, AuthUserRoleName } from '@/lib/server/authTypes';
import {
  findForUser,
  findOne,
  findUserRoleForSession,
} from '@/lib/services/recruitmentSessions';
import { cn } from '@/lib/utils';

export default async function AccountPage({
  params,
}: PageProps<'/dashboard/[rid]/account'>) {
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
        <h1 className="text-3xl font-semibold tracking-tight">Account</h1>
        <p className="text-muted-foreground">
          Your profile and connected services.
        </p>
      </header>

      <section className="rounded-2xl border bg-card p-6 sm:p-8">
        <div className="space-y-1">
          <h2 className="text-xl font-semibold">Profile</h2>
          <p className="text-sm text-muted-foreground">
            Details associated with your sign-in.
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
              <Badge variant="outline">
                {user.emailVerified ? 'Email verified' : 'Email not verified'}
              </Badge>
              {user.role === AuthUserRole.Admin && (
                <Badge variant="secondary">Platform admin</Badge>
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
              Telegram
            </h2>
            <p className="text-sm text-muted-foreground">
              Telegram notifications will be available here.
            </p>
          </div>
          <Badge variant="outline">Not connected</Badge>
        </div>
        <p className="mt-8 text-sm text-muted-foreground">
          No Telegram account is linked to your profile yet.
        </p>
      </section>

      <section className="rounded-2xl border bg-card p-6 sm:p-8">
        <div className="space-y-1">
          <h2 className="flex items-center gap-2 text-xl font-semibold">
            <CalendarDays className="size-5" aria-hidden="true" />
            Current recruitment session
          </h2>
          <p className="text-sm text-muted-foreground">
            Your access and interview setting for the selected session.
          </p>
        </div>
        <div className="mt-7 grid gap-5 sm:grid-cols-2">
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">Session</p>
            <p className="font-medium">
              {recruitment.year} · Semester {recruitment.semester}
            </p>
          </div>
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">Assigned role</p>
            <Badge variant="secondary" className="capitalize">
              {AuthUserRoleName[sessionRole]}
            </Badge>
          </div>
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">First interview</p>
            <Badge variant="outline">{user.isFirstTime ? 'Yes' : 'No'}</Badge>
          </div>
        </div>
        <div className="mt-6 flex gap-3 rounded-lg border bg-muted/40 p-4 text-sm text-muted-foreground">
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <p>
            To change the first interview setting, please ask a session
            administrator for support. This setting is shared across sessions.
          </p>
        </div>
        <div className="mt-6 flex flex-wrap gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href={`/dashboard/${rid}/me/availability`}>
              My availability <ArrowUpRight className="size-4" />
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href={`/dashboard/${rid}/me/interviews`}>
              My interviews <ArrowUpRight className="size-4" />
            </Link>
          </Button>
        </div>
      </section>

      <section className="rounded-2xl border bg-card p-6 sm:p-8">
        <div className="space-y-1">
          <h2 className="text-xl font-semibold">Recruitment sessions</h2>
          <p className="text-sm text-muted-foreground">
            Sessions you belong to and your role in each one.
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
                    {membership.year} · Semester {membership.semester}
                    {membership.id === rid && (
                      <span className="text-xs font-normal text-muted-foreground">
                        Current
                      </span>
                    )}
                  </span>
                  <span className="flex items-center gap-3">
                    <Badge variant="outline" className="capitalize">
                      {AuthUserRoleName[membership.role] ?? 'guest'}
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
            You do not belong to any recruitment sessions yet.
          </p>
        )}
      </section>
    </main>
  );
}
