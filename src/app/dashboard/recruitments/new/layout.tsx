import { auth } from '@/lib/server/auth';
import { AuthUserRole } from '@/lib/server/authTypes';
import { headers } from 'next/headers';
import { forbidden, unauthorized } from 'next/navigation';

export default async function NewRecruitmentLayout({
  children,
}: LayoutProps<'/dashboard/recruitments/new'>) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) unauthorized();
  if (session.user.role !== AuthUserRole.Admin) forbidden();

  return children;
}
