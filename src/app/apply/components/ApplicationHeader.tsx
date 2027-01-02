import { LogoSquare } from '@/components/logo';
import { useTranslations } from 'next-intl';

export function ApplicationHeader({
  showDescription = true,
}: {
  showDescription?: boolean;
}) {
  const t = useTranslations('Apply');

  return (
    <header className="mb-6 text-center sm:mb-8">
      <LogoSquare
        className="mx-auto size-24 text-white sm:size-28"
        role="img"
        aria-label="HKN"
      />

      <p className="text-xs font-medium tracking-[0.2em] text-slate-300 uppercase">
        HKN Mu Nu Chapter
      </p>

      <h1 className="mt-4 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
        {t('title')}
      </h1>

      {showDescription && (
        <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-slate-300 sm:text-base">
          {t('description')}
        </p>
      )}
    </header>
  );
}
