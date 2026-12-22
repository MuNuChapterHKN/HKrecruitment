import { getTranslations } from 'next-intl/server';
import { auth } from '@/lib/server/auth';
import { headers } from 'next/headers';
import { requirePageAccess } from '@/lib/helpers/pageAuthorization';
import { TemplateLinks, type TemplateLink } from './TemplateLinks';

const googleDocsBaseUrl = 'https://docs.google.com/document/d/';
const googleFoldersBaseUrl = 'https://drive.google.com/drive/folders/';

const interviewTemplates: TemplateLink[] = [
  {
    labelKey: 'candidatesFolder',
    href: `${googleFoldersBaseUrl}${process.env.CANDIDATES_DIR_ID}`,
  },
  {
    labelKey: 'reportFolder',
    href: `${googleFoldersBaseUrl}${process.env.INTERVIEW_REPORTS_FOLDER_ID}`,
  },
  {
    labelKey: 'interviewReportTemplate',
    href: `${googleDocsBaseUrl}${process.env.INTERVIEW_REPORT_TEMPLATE_ID}`,
    editable: true,
  },
];

const emailTemplates: TemplateLink[] = [
  {
    labelKey: 'templateStageA',
    href: `${googleDocsBaseUrl}${process.env.STAGE_A_TEMPLATE_ID}`,
    editable: true,
  },
  {
    labelKey: 'templateStageB',
    href: `${googleDocsBaseUrl}${process.env.STAGE_B_TEMPLATE_ID}`,
    editable: true,
  },
];

export default async function TemplatesPage({
  params,
}: PageProps<'/dashboard/[rid]/templates'>) {
  const tMessages = await getTranslations('Templates');
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session) return null;

  const { rid } = await params;

  await requirePageAccess(session.user.id, rid, 'TemplatesPage');

  return (
    <main className="p-6">
      <header className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">
          {tMessages('templates')}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {tMessages('templateQuickAccessDescription')}{' '}
        </p>
      </header>

      <div className="mb-6 rounded-lg border bg-muted/40 p-4">
        <h2 className="text-sm font-semibold">{tMessages('importantNotes')}</h2>

        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
          <li>{tMessages('templateAccessDescription')} </li>
          <li>{tMessages('templateEditingWarning')} </li>
          <li>{tMessages('templateChangeScope')} </li>
        </ul>
      </div>

      <TemplateLinks
        interviewTemplates={interviewTemplates}
        emailTemplates={emailTemplates}
      />
    </main>
  );
}
