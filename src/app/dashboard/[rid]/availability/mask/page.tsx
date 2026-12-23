'use server';

import { getTranslations } from 'next-intl/server';
import { AggregatedAvailabilityTable } from '../AggregatedAvailabilityTable';
import { findWithMaskedAggregatedAvailability } from '@/lib/services/timeslots';
import { findOne } from '@/lib/services/recruitmentSessions';
import { notFound } from 'next/navigation';
import { auth } from '@/lib/server/auth';
import { headers } from 'next/headers';
import { requirePageAccess } from '@/lib/helpers/pageAuthorization';

export default async function AvailabilityOverviewPage({
  params,
}: PageProps<'/dashboard/[rid]/availability'>) {
  const tMessages = await getTranslations('Availability');
  const session = await auth.api.getSession({
    headers: await headers(),
  });
  if (!session) return null;

  const { rid } = await params;

  await requirePageAccess(session.user.id, rid, 'AvailabilityOverviewPage');

  const recruitmentSession = await findOne(rid);
  if (!recruitmentSession) notFound();

  const timeslots = await findWithMaskedAggregatedAvailability(rid);

  return (
    <main className="px-6 py-4">
      <div className="space-y-6">
        <header>
          <h1 className="text-2xl font-semibold tracking-tight">
            {tMessages('availabilityOverview')}{' '}
          </h1>
          <p className="text-muted-foreground mt-1 text-sm">
            {tMessages('availabilityOverviewDescription')}{' '}
          </p>
        </header>

        <AggregatedAvailabilityTable timeslots={timeslots} />
      </div>
    </main>
  );
}
