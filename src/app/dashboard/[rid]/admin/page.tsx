import { redirect } from 'next/navigation';
import { requirePlatformAdmin } from '@/lib/helpers/platformAuthorization';

export default async function AdminHomepage({
  params,
}: {
  params: Promise<{ rid: string }>;
}) {
  await requirePlatformAdmin();

  const { rid } = await params;
  redirect(`/dashboard/${rid}/admin/integrations`);
}
