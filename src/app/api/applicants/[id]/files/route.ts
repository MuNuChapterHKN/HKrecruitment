import { NextResponse } from 'next/server';
import { headers } from 'next/headers';
import { db } from '@/db';
import { applicant } from '@/db/schema';
import { eq } from 'drizzle-orm';
import {
  uploadFile,
  shareFileWithGroup,
  getFileMetadata,
} from '@/lib/google/drive/files';
import { abilityForUserInSession } from '@/lib/abilities/server';
import { getApplicantById } from '@/lib/services/applicants';
import { auth } from '@/lib/server/auth';
import { validatePdf } from '@/lib/validation/pdf';

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const { user } = session;

    const { id } = await params;

    const currentApplicant = await getApplicantById(id);
    if (!currentApplicant) {
      return NextResponse.json(
        { error: 'Applicant not found' },
        { status: 404 }
      );
    }

    const ability = await abilityForUserInSession(
      user.id,
      currentApplicant.recruitingSessionId
    );
    if (!ability.can('manage', 'CandidatesActions')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const form = await req.formData();
    const fileType = form.get('fileType') as 'cv' | 'sp' | null;
    const file = form.get('file');

    if (!fileType || !(file instanceof File)) {
      return NextResponse.json(
        { error: 'fileType and file are required' },
        { status: 422 }
      );
    }

    if (fileType !== 'cv' && fileType !== 'sp') {
      return NextResponse.json(
        { error: 'fileType must be either "cv" or "sp"' },
        { status: 422 }
      );
    }

    const fileLabel = fileType === 'cv' ? 'The CV' : 'The study plan';
    const pdfValidation = await validatePdf(file, fileLabel);
    if (pdfValidation.isErr()) {
      return NextResponse.json(
        { error: pdfValidation.error.message },
        { status: 422 }
      );
    }

    const oldFileId =
      fileType === 'cv' ? currentApplicant.cvFileId : currentApplicant.spFileId;

    const oldFileMetadata = await getFileMetadata(oldFileId);
    if (oldFileMetadata.isErr()) {
      return NextResponse.json(
        { error: 'Could not retrieve existing file metadata' },
        { status: 500 }
      );
    }

    const parentFolderId = oldFileMetadata.value.parents?.[0];
    if (!parentFolderId) {
      return NextResponse.json(
        { error: 'Could not determine parent folder' },
        { status: 500 }
      );
    }

    const timestamp = new Date().toISOString().split('.')[0].replace(/:/g, '-');
    const fileName =
      fileType === 'cv'
        ? `curriculum_${timestamp}.pdf`
        : `studypath_${timestamp}.pdf`;

    const uploadResult = await uploadFile({
      parentId: parentFolderId,
      file: {
        name: fileName,
        type: 'application/pdf',
        data: await file.arrayBuffer(),
      },
    });

    if (uploadResult.isErr()) {
      return NextResponse.json(
        { error: uploadResult.error.message },
        { status: 500 }
      );
    }

    const newFileId = uploadResult.value.id;

    const shareGroup = process.env.GOOGLE_DRIVE_SHARE_GROUP;
    if (shareGroup) {
      await shareFileWithGroup(newFileId, shareGroup);
    }

    const updateData =
      fileType === 'cv' ? { cvFileId: newFileId } : { spFileId: newFileId };

    await db.update(applicant).set(updateData).where(eq(applicant.id, id));

    return NextResponse.json(
      {
        success: true,
        fileId: newFileId,
        fileType,
        oldFileId,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('[PATCH /api/applicants/[id]/files] Error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
