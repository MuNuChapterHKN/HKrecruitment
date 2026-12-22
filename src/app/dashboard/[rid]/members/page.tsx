import { getTranslations } from 'next-intl/server';
import { listAllUsers } from '@/lib/services/users';
import { auth } from '@/lib/server/auth';
import { headers } from 'next/headers';
import { requirePageAccess } from '@/lib/helpers/pageAuthorization';
import { MembersTable } from './MembersTable';

export default async function MembersPage({
  params,
}: PageProps<'/dashboard/[rid]/members'>) {
  const tMessages = await getTranslations('Members');
  const session = await auth.api.getSession({
    headers: await headers(),
  });
  if (!session) return null;

  const { rid } = await params;

  await requirePageAccess(session.user.id, rid, 'MembersPage');

  const users = await listAllUsers(rid);

  return (
    <main className="p-6">
      <h1 className="text-2xl font-bold mb-6">{tMessages('members')}</h1>

      <MembersTable users={users} rid={rid} currentUserId={session.user.id} />
    </main>
  );
}
