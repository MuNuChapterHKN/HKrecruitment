import { getTranslations } from 'next-intl/server';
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
  const tErrors = await getTranslations('ActionErrors');
  try {
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session) {
      return NextResponse.json(
        { error: tErrors('unauthorized') },
        { status: 401 }
      );
    }
    const { user } = session;

    const { id } = await params;

    const currentApplicant = await getApplicantById(id);
    if (!currentApplicant) {
      return NextResponse.json(
        { error: tErrors('actionApplicantNotFound') },
        { status: 404 }
      );
    }

    const ability = await abilityForUserInSession(
      user.id,
      currentApplicant.recruitingSessionId
    );
    if (!ability.can('manage', 'CandidatesActions')) {
      return NextResponse.json(
        { error: tErrors('forbidden') },
        { status: 403 }
      );
    }

    const form = await req.formData();
    const fileType = form.get('fileType') as 'cv' | 'sp' | null;
    const file = form.get('file');

    if (!fileType || !(file instanceof File)) {
      return NextResponse.json(
        { error: tErrors('actionFiletypeAndFileAreRequired') },
        { status: 422 }
      );
    }

    if (fileType !== 'cv' && fileType !== 'sp') {
      return NextResponse.json(
        { error: tErrors('actionFiletypeMustBeEitherCvOrSp') },
        { status: 422 }
      );
    }

    const tPdf = await getTranslations('PdfValidation');
    const document = fileType === 'cv' ? tPdf('cvName') : tPdf('studyPathName');
    const pdfValidation = await validatePdf(file, {
      tooLarge: tPdf('tooLarge', { document }),
      invalidPdf: tPdf('invalidPdf', { document }),
    });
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
        {
          error: tErrors('actionCouldNotRetrieveExistingFileMetadata'),
        },
        { status: 500 }
      );
    }

    const parentFolderId = oldFileMetadata.value.parents?.[0];
    if (!parentFolderId) {
      return NextResponse.json(
        { error: tErrors('actionCouldNotDetermineParentFolder') },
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
      { error: tErrors('actionInternalServerError') },
      { status: 500 }
    );
  }
}
