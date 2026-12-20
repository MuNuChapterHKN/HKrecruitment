import { auth } from '@/lib/server/auth';
import { requirePageAccess } from '@/lib/helpers/pageAuthorization';
import { findOne } from '@/lib/services/recruitmentSessions';
import { findAll } from '@/lib/services/timeslots';
import { localDateKey, previewTimeslotChanges } from '@/lib/timeslotRange';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { TimeslotManagementClient } from './TimeslotManagementClient';

export default async function TimeslotManagementPage({
  params,
}: PageProps<'/dashboard/[rid]/timeslots'>) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return null;

  const { rid } = await params;
  await requirePageAccess(session.user.id, rid, 'TimeslotManagementPage');

  const recruitment = await findOne(rid);
  if (!recruitment) notFound();

  const slots = await findAll(rid);
  const hours = slots.map((slot) => slot.startingFrom.getHours());
  const firstHour = hours.reduce(
    (minimum, hour) => Math.min(minimum, hour),
    23
  );
  const lastHour = hours.reduce((maximum, hour) => Math.max(maximum, hour), 0);
  const currentRange = {
    startDate: localDateKey(recruitment.start_date),
    endDate: localDateKey(recruitment.end_date),
    startHour: firstHour,
    endHour: lastHour,
  };

  return (
    <main className="space-y-6 px-6 py-4">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">
          Timeslot management
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Preview how changing the session dates or daily hours would affect
          timeslots. Range changes remain a dry run; missing timeslots can be
          restored below.
        </p>
      </header>
      {hours.length > 0 ? (
        <TimeslotManagementClient
          rid={rid}
          currentRange={currentRange}
          currentSlotCount={slots.length}
          initialMissing={previewTimeslotChanges(slots, currentRange).additions}
        />
      ) : (
        <p className="rounded-lg border p-6 text-sm text-muted-foreground">
          No timeslots are defined for this session, so its current daily hours
          cannot be determined.
        </p>
      )}
    </main>
  );
}
