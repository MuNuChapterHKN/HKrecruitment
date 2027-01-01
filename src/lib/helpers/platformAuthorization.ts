import { auth } from '@/lib/server/auth';
import { AuthUserRole } from '@/lib/server/authTypes';
import { headers } from 'next/headers';
import { forbidden } from 'next/navigation';

export async function requirePlatformAdmin() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session || session.user.role !== AuthUserRole.Admin) {
    forbidden();
  }

  return session.user;
}
