type GuestOverviewProps = {
  name?: string | null;
};

export function GuestOverview({ name }: GuestOverviewProps) {
  const t = useTranslations('Overview');
  const displayName = name?.trim();

  return (
    <div className="flex h-full items-center justify-center p-6">
      <div className="text-center">
        <h1 className="text-4xl font-semibold tracking-tight">
          {displayName
            ? t('welcomeNamed', { name: displayName })
            : t('welcome')}
        </h1>

        <p className="mt-3 text-sm text-muted-foreground">
          {t('guestDescription')}
        </p>
      </div>
    </div>
  );
}
import { useTranslations } from 'next-intl';
