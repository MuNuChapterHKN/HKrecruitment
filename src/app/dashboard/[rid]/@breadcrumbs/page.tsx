import { Breadcrumbs } from './Breadcrumbs';
import { findOne } from '@/lib/services/recruitmentSessions';
import { getTranslations } from 'next-intl/server';

type Props = {
  params: Promise<{
    rid: string;
  }>;
};

export default async function BreadcrumbsSlot(props: Props) {
  const { rid } = await props.params;
  const recruitment = await findOne(rid);
  const t = await getTranslations('Recruitment');

  return (
    <Breadcrumbs
      breadcrumbs={[
        {
          label: t('dashboard'),
          href: '/dashboard',
        },
        {
          label: recruitment
            ? t('sessionCode', {
                year: recruitment.year,
                semester: recruitment.semester,
              })
            : rid,
          href: `/dashboard/${rid}`,
        },
      ]}
    />
  );
}
