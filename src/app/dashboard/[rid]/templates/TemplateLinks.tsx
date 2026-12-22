'use client';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';

export type TemplateLink = {
  labelKey:
    | 'candidatesFolder'
    | 'reportFolder'
    | 'interviewReportTemplate'
    | 'templateStageA'
    | 'templateStageB';
  href: string;
  editable?: boolean;
};

type TemplateLinksProps = {
  interviewTemplates: TemplateLink[];
  emailTemplates: TemplateLink[];
};

export function TemplateLinks({
  interviewTemplates,
  emailTemplates,
}: TemplateLinksProps) {
  const tMessages = useTranslations('Templates');
  const [editMode, setEditMode] = useState(false);

  const getHref = (template: TemplateLink) => {
    if (!template.editable) return template.href;

    return `${template.href}/${editMode ? 'edit' : 'preview'}`;
  };

  const renderLinks = (templates: TemplateLink[]) => (
    <div className="mt-4 space-y-2">
      {templates.map((template) => (
        <a
          key={template.labelKey}
          href={getHref(template)}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-between rounded-md border px-4 py-3 text-sm font-medium transition-colors hover:bg-muted"
        >
          {tMessages(template.labelKey)}
          <ExternalLink className="h-4 w-4 text-muted-foreground" />
        </a>
      ))}
    </div>
  );

  return (
    <>
      <div
        className={
          editMode
            ? 'mb-6 flex items-center justify-between rounded-lg border border-red-500 bg-red-50 p-4 dark:bg-red-950/20'
            : 'mb-6 flex items-center justify-between rounded-lg border p-4'
        }
      >
        <div>
          <Label htmlFor="template-edit-mode" className="font-semibold">
            {tMessages('templateEditingMode')}{' '}
          </Label>

          <p
            className={
              editMode
                ? 'mt-1 text-sm text-red-600 dark:text-red-400'
                : 'mt-1 text-sm text-muted-foreground'
            }
          >
            {editMode
              ? tMessages('templateEditingNotice')
              : tMessages('templatePreviewNotice')}
          </p>
        </div>

        <Switch
          id="template-edit-mode"
          checked={editMode}
          onCheckedChange={setEditMode}
        />
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <section className="rounded-lg border p-5">
          <h2 className="text-lg font-semibold">
            {tMessages('candidatesAndReportsFilesAndTemplates')}{' '}
          </h2>

          <p className="mt-1 text-sm text-muted-foreground">
            {tMessages('templatesAndResourcesUsedDuringInterviews')}{' '}
          </p>

          {renderLinks(interviewTemplates)}
        </section>

        <section className="rounded-lg border p-5">
          <h2 className="text-lg font-semibold">
            {tMessages('emailTemplates')}
          </h2>

          <p className="mt-1 text-sm text-muted-foreground">
            {tMessages(
              'templatesForRecruitmentRelatedEmailCommunications'
            )}{' '}
          </p>

          {renderLinks(emailTemplates)}
        </section>
      </div>
    </>
  );
}
