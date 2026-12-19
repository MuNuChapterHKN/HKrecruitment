import { auth } from '@/lib/server/auth';
import { abilityForUserInSession } from '@/lib/abilities/server';
import { getApplicantById } from '@/lib/services/applicants';
import { readFile } from '@/lib/google/drive/files';
import { MAX_PDF_SIZE_BYTES } from '@/lib/validation/pdf';

type DocumentRouteContext = {
  params: Promise<{ id: string; kind: string }>;
};

function parseRange(value: string, length: number) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(value);
  if (!match || (!match[1] && !match[2])) return null;

  const start = match[1]
    ? Number(match[1])
    : Math.max(0, length - Number(match[2]));
  const end = match[1]
    ? match[2]
      ? Number(match[2])
      : length - 1
    : length - 1;

  if (
    !Number.isSafeInteger(start) ||
    !Number.isSafeInteger(end) ||
    start >= length ||
    end < start
  ) {
    return null;
  }

  return { start, end: Math.min(end, length - 1) };
}

export async function GET(request: Request, { params }: DocumentRouteContext) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return new Response('Unauthorized', { status: 401 });

  const { id, kind } = await params;
  if (kind !== 'cv' && kind !== 'sp') {
    return new Response('Document not found', { status: 404 });
  }

  const applicant = await getApplicantById(id);
  if (!applicant) return new Response('Document not found', { status: 404 });

  const ability = await abilityForUserInSession(
    session.user.id,
    applicant.recruitingSessionId
  );
  if (!ability.can('read', 'CandidateDetailsPage')) {
    return new Response('Forbidden', { status: 403 });
  }

  const fileId = kind === 'cv' ? applicant.cvFileId : applicant.spFileId;
  const fileResult = await readFile(fileId);
  if (fileResult.isErr()) {
    return new Response('Document unavailable', { status: 502 });
  }

  const pdf = fileResult.value;
  if (
    pdf.length === 0 ||
    pdf.length > MAX_PDF_SIZE_BYTES ||
    pdf.subarray(0, 5).toString('ascii') !== '%PDF-'
  ) {
    return new Response('Invalid PDF', { status: 422 });
  }

  const headers = new Headers({
    'Content-Type': 'application/pdf',
    'Content-Disposition': `inline; filename="${kind === 'cv' ? 'cv.pdf' : 'study-path.pdf'}"`,
    'Cache-Control': 'private, no-store, max-age=0',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'SAMEORIGIN',
    'Cross-Origin-Resource-Policy': 'same-origin',
    'Content-Security-Policy': "frame-ancestors 'self'",
    'Referrer-Policy': 'no-referrer',
    'Accept-Ranges': 'bytes',
  });

  const rangeValue = request.headers.get('range');
  if (rangeValue) {
    const range = parseRange(rangeValue, pdf.length);
    if (!range) {
      headers.set('Content-Range', `bytes */${pdf.length}`);
      return new Response(null, { status: 416, headers });
    }

    const chunk = pdf.subarray(range.start, range.end + 1);
    headers.set(
      'Content-Range',
      `bytes ${range.start}-${range.end}/${pdf.length}`
    );
    headers.set('Content-Length', String(chunk.length));
    return new Response(new Uint8Array(chunk), { status: 206, headers });
  }

  headers.set('Content-Length', String(pdf.length));
  return new Response(new Uint8Array(pdf), { status: 200, headers });
}
