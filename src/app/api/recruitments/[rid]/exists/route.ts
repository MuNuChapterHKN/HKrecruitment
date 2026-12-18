import { auth } from '@/lib/server/auth';
import { findOne } from '@/lib/services/recruitmentSessions';
import { headers } from 'next/headers';
import { NextResponse } from 'next/server';

export async function GET(
  _request: Request,
  { params }: RouteContext<'/api/recruitments/[rid]/exists'>
) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    return NextResponse.json({ exists: false }, { status: 401 });
  }

  const { rid } = await params;
  return NextResponse.json({ exists: Boolean(await findOne(rid)) });
}
