import { formatRecruitmentCode } from '@/lib/recruitment';
import { capitalize } from '@/lib/utils';
import { Breadcrumbs } from '../Breadcrumbs';
import { findOne } from '@/lib/services/recruitmentSessions';
import { getApplicantById } from '@/lib/services/applicants';
import { getTranslations } from 'next-intl/server';

type Props = {
  params: Promise<{
    catchAll: string[];
    rid: string;
  }>;
};

export default async function BreadcrumbsSlot(props: Props) {
  const { catchAll, rid } = await props.params;
  const t = await getTranslations();

  const labels = new Map<string, string>([
    ['dashboard', t('Recruitment.dashboard')],
    ['account', t('Sidebar.account')],
    ['admin', t('Admin.title')],
    ['integrations', t('Admin.integrations')],
    ['availability', t('Sidebar.availabilityGroup')],
    ['blocked', t('Breadcrumbs.blocked')],
    ['mask', t('Breadcrumbs.mask')],
    ['candidates', t('Sidebar.candidates')],
    ['leaderboard', t('Breadcrumbs.leaderboard')],
    ['me', t('Breadcrumbs.me')],
    ['interviews', t('Breadcrumbs.interviews')],
    ['members', t('Sidebar.members')],
    ['templates', t('Sidebar.templates')],
    ['timeslots', t('Sidebar.timeslotsGroup')],
  ]);

  const breadcrumbs = await Promise.all(
    catchAll.map(async (part, i, a) => {
      let label = labels.get(part) ?? capitalize(part);

      if (part === rid) {
        const recruitment = await findOne(rid);
        label = recruitment
          ? formatRecruitmentCode(recruitment.year, recruitment.semester)
          : capitalize(part);
      } else if (i > 0 && a[i - 1] === 'candidates') {
        const candidate = await getApplicantById(part);
        label = candidate
          ? `${candidate.name} ${candidate.surname}`
          : capitalize(part);
      }

      return {
        label,
        href: '/' + a.slice(0, i + 1).join('/'),
      };
    })
  );

  return <Breadcrumbs breadcrumbs={breadcrumbs} />;
}
