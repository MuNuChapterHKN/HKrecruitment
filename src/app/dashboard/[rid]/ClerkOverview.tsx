import { useTranslations } from 'next-intl';

export function ClerkOverview() {
  const t = useTranslations('Overview');
  return (
    <div className="flex h-full items-center justify-center p-6">
      <h1 className="text-2xl font-semibold text-muted-foreground">
        {t('clerkAccessible')}
      </h1>
    </div>
  );
}
