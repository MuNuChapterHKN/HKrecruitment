'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';

export default function NotFound() {
  const pathname = usePathname();
  const candidateRid = pathname.match(
    /(?:^|\/)dashboard\/([^/]+)(?:\/|$)/
  )?.[1];
  const [checked, setChecked] = useState<{
    rid: string;
    exists: boolean;
  } | null>(null);

  useEffect(() => {
    if (!candidateRid || candidateRid === 'recruitments') return;
    let active = true;

    fetch(
      `/recruitment/api/recruitments/${encodeURIComponent(candidateRid)}/exists`
    )
      .then(async (response) => {
        if (!response.ok) return false;
        const result: { exists: boolean } = await response.json();
        return result.exists;
      })
      .then((exists) => {
        if (active) setChecked({ rid: candidateRid, exists });
      })
      .catch(() => {
        if (active) setChecked({ rid: candidateRid, exists: false });
      });

    return () => {
      active = false;
    };
  }, [candidateRid]);

  const checking = Boolean(
    candidateRid &&
      candidateRid !== 'recruitments' &&
      checked?.rid !== candidateRid
  );
  const rid =
    checked?.rid === candidateRid && checked?.exists ? candidateRid : null;

  return (
    <main className="flex min-h-[70vh] items-center justify-center px-6 py-12">
      <div className="max-w-md space-y-4 text-center">
        <p className="text-sm font-semibold text-muted-foreground">404</p>
        <h1 className="text-3xl font-semibold tracking-tight">
          Page not found
        </h1>
        <p className="text-sm text-muted-foreground">
          The page you are looking for does not exist.
        </p>
        {checking ? (
          <Button disabled>Checking session...</Button>
        ) : (
          <Button asChild>
            <Link href={rid ? `/dashboard/${rid}` : '/dashboard'}>
              {rid ? 'Back to session overview' : 'Back to dashboard'}
            </Link>
          </Button>
        )}
      </div>
    </main>
  );
}
