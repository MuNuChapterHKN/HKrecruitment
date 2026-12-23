'use client';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Button } from '@/components/ui/button';

export default function Forbidden() {
  const tMessages = useTranslations('NavigationErrors');
  const pathname = usePathname();
  const segment = pathname.match(/(?:^|\/)dashboard\/([^/]+)(?:\/|$)/)?.[1];
  const rid = segment && segment !== 'recruitments' ? segment : null;

  return (
    <main className="flex min-h-[70vh] items-center justify-center px-6 py-12">
      <div className="max-w-md space-y-4 text-center">
        <p className="text-sm font-semibold text-muted-foreground">403</p>
        <h1 className="text-3xl font-semibold tracking-tight">
          {tMessages('accessDenied')}
        </h1>
        <p className="text-sm text-muted-foreground">
          {tMessages('youDoNotHavePermissionToViewThisPage')}{' '}
        </p>
        <Button asChild>
          <Link href={rid ? `/dashboard/${rid}` : '/dashboard'}>
            {rid
              ? tMessages('backToSessionOverview')
              : tMessages('backToDashboard')}
          </Link>
        </Button>
      </div>
    </main>
  );
}
