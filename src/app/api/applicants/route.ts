import { getTranslations } from 'next-intl/server';
import { NextResponse } from 'next/server';
import { db } from '@/db';
import {
  applicant,
  stageStatus,
  DEGREE_LEVELS,
  LANGUAGE_LEVELS,
  STAGES,
} from '@/db/schema';
import { createInsertApplicantSchema } from '@/lib/services/applicants';
import { getFolderByName, createFolder } from '@/lib/google/drive/folders';
import { uploadFile, shareFileWithGroup } from '@/lib/google/drive/files';
import { ZodError } from 'zod';
import { findLatest } from '@/lib/services/recruitmentSessions';
import { nanoid } from 'nanoid';
import { emitStageChangedEventForStageStatus } from '@/lib/automation/stageEvents';
import { recordEmailDispatchFailure } from '@/lib/automation/email';
import { validatePdf } from '@/lib/validation/pdf';
export async function POST(req: Request) {
  const tErrors = await getTranslations('ActionErrors');
  try {
    const t = await getTranslations('ApplicantValidation');
    const form = await req.formData();

    const recruiting = await findLatest();

    if (!recruiting) {
      return NextResponse.json(
        { error: tErrors('actionNoRecruitingSessionFound') },
        { status: 400 }
      );
    }

    const now = new Date();
    const isValidWindow =
      now >= recruiting.start_date && now <= recruiting.end_date;

    if (!isValidWindow)
      return NextResponse.json(
        {
          error: tErrors('applicationsClosed'),
          session: {
            start_date: recruiting.start_date,
            end_date: recruiting.end_date,
          },
        },
        { status: 403 }
      );

    const cvFile = form.get('cvFile');
    const spFile = form.get('spFile');

    if (!(cvFile instanceof File) || !(spFile instanceof File)) {
      return NextResponse.json(
        {
          error: tErrors('actionCvFileAndStudypathFileAreRequired'),
        },
        { status: 422 }
      );
    }

    const data = {
      name: form.get('name')?.toString(),
      surname: form.get('surname')?.toString(),
      email: form.get('email')?.toString(),
      gpa: Number(form.get('gpa')),
      degreeLevel: form.get('degreeLevel')?.toString(),
      course: form.get('course')?.toString(),
      courseArea: form.get('courseArea')?.toString(),
      italianLevel: form.get('italianLevel')?.toString(),
    };

    const parsed = createInsertApplicantSchema({
      nameRequired: t('nameIsRequired'),
      surnameRequired: t('surnameIsRequired'),
      invalidEmail: t('invalidEmail'),
      gpaMinimum: t('gpaMustBe0OrHigher'),
      gpaMaximum: t('gpaMustBe30OrLower'),
      courseRequired: t('courseIsRequired'),
      courseAreaRequired: t('courseAreaIsRequired'),
    }).parse(data);

    const toInsert = {
      id: nanoid(),
      recruitingSessionId: recruiting.id,
      name: parsed.name,
      surname: parsed.surname,
      email: parsed.email,
      gpa: parsed.gpa.toString(),
      degreeLevel: parsed.degreeLevel as (typeof DEGREE_LEVELS)[number],
      course: parsed.course,
      courseArea: parsed.courseArea,
      italianLevel: parsed.italianLevel as (typeof LANGUAGE_LEVELS)[number],
      stage: 'a' as (typeof STAGES)[number],
      cvFileId: '',
      spFileId: '',
      token: nanoid(),
    };

    const tPdf = await getTranslations('PdfValidation');
    const cvValidation = await validatePdf(cvFile, {
      tooLarge: tPdf('tooLarge', { document: tPdf('cvName') }),
      invalidPdf: tPdf('invalidPdf', { document: tPdf('cvName') }),
    });
    if (cvValidation.isErr()) {
      return NextResponse.json(
        { error: cvValidation.error.message },
        { status: 422 }
      );
    }

    const spValidation = await validatePdf(spFile, {
      tooLarge: tPdf('tooLarge', { document: tPdf('studyPathName') }),
      invalidPdf: tPdf('invalidPdf', { document: tPdf('studyPathName') }),
    });
    if (spValidation.isErr()) {
      return NextResponse.json(
        { error: spValidation.error.message },
        { status: 422 }
      );
    }

    const ROOT = process.env.CANDIDATES_DIR_ID!;
    const baseFolderName = `${parsed.surname} ${parsed.name}`;

    const existingFolderResult = await getFolderByName(baseFolderName, ROOT);
    if (existingFolderResult.isErr()) {
      return NextResponse.json(
        { error: existingFolderResult.error.message },
        { status: 500 }
      );
    }

    let folderName = baseFolderName;
    if (existingFolderResult.value) {
      folderName = `${folderName} - ${toInsert.id}`;
    }

    const folderResult = await createFolder({
      name: folderName,
      parentId: ROOT,
    });

    if (folderResult.isErr()) {
      return NextResponse.json(
        { error: folderResult.error.message },
        { status: 500 }
      );
    }

    const folderId = folderResult.value.id;

    const cvUploadResult = await uploadFile({
      parentId: folderId,
      file: {
        name: 'curriculum.pdf',
        type: 'application/pdf',
        data: await cvFile.arrayBuffer(),
      },
    });

    if (cvUploadResult.isErr()) {
      return NextResponse.json(
        { error: cvUploadResult.error.message },
        { status: 500 }
      );
    }

    const spUploadResult = await uploadFile({
      parentId: folderId,
      file: {
        name: 'studypath.pdf',
        type: 'application/pdf',
        data: await spFile.arrayBuffer(),
      },
    });

    if (spUploadResult.isErr()) {
      return NextResponse.json(
        { error: spUploadResult.error.message },
        { status: 500 }
      );
    }

    const infoTxt = JSON.stringify(parsed, null, 2);
    const infoUploadResult = await uploadFile({
      parentId: folderId,
      file: {
        name: 'info.txt',
        type: 'text/plain',
        data: new TextEncoder().encode(infoTxt).buffer,
      },
    });

    if (infoUploadResult.isErr()) {
      return NextResponse.json(
        { error: infoUploadResult.error.message },
        { status: 500 }
      );
    }

    toInsert.cvFileId = cvUploadResult.value.id;
    toInsert.spFileId = spUploadResult.value.id;

    const shareGroup = process.env.GOOGLE_DRIVE_SHARE_GROUP;
    if (shareGroup) {
      await shareFileWithGroup(cvUploadResult.value.id, shareGroup);
      await shareFileWithGroup(spUploadResult.value.id, shareGroup);
      await shareFileWithGroup(infoUploadResult.value.id, shareGroup);
    }
    const result = await db.transaction(async (tx) => {
      const insertedApplicants = await tx
        .insert(applicant)
        .values([toInsert])
        .returning();

      const insertedStatuses = await tx
        .insert(stageStatus)
        .values({
          id: nanoid(),
          applicantId: insertedApplicants[0].id,
          stage: 'a',
          processed: false,
        })
        .returning();

      return {
        applicant: insertedApplicants[0],
        stageStatus: insertedStatuses[0],
      };
    });

    try {
      await emitStageChangedEventForStageStatus(result.stageStatus);
    } catch (emitError) {
      console.error('[POST /api/applicants] Event dispatch error:', emitError);
      await recordEmailDispatchFailure({
        type: 'application_receipt',
        to: result.applicant.email,
        subject:
          process.env.STAGE_A_EMAIL_SUBJECT ||
          'HKN Mu Nu Chapter - Application received',
        applicantId: result.applicant.id,
        stageStatusId: result.stageStatus.id,
        error: emitError,
      }).catch((logError) =>
        console.error('[POST /api/applicants] Email log error:', logError)
      );
    }

    return NextResponse.json(result.applicant, { status: 201 });
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json({ error: error.issues }, { status: 400 });
    }

    console.error('[POST /api/applicants] Error:', error);
    return NextResponse.json(
      { error: tErrors('actionInternalServerError') },
      { status: 500 }
    );
  }
}
