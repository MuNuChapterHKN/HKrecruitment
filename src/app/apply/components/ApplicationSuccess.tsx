import { CheckCircle2, ExternalLink, Mail } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
  CardDescription,
} from '@/components/ui/card';

export function ApplicationSuccess() {
  const t = useTranslations('Apply');

  return (
    <Card className="mx-auto max-w-xl">
      <CardHeader className="text-center">
        <div role="status">
          <CheckCircle2
            className="mx-auto mb-4 size-10 text-emerald-600"
            aria-hidden="true"
          />

          <CardTitle className="text-2xl">{t('successTitle')}</CardTitle>

          <CardDescription className="mt-2">
            {t('successDescription')}
          </CardDescription>
        </div>
      </CardHeader>

      <CardContent>
        <div className="flex items-start gap-3 border-t pt-5">
          <Mail
            className="mt-0.5 size-5 shrink-0 text-muted-foreground"
            aria-hidden="true"
          />

          <div>
            <h3 className="text-sm font-medium">{t('successNextSteps')}</h3>

            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              {t('successNextStepsDescription')}
            </p>
          </div>
        </div>
      </CardContent>

      <CardFooter>
        <Button asChild className="min-h-11 w-full cursor-pointer">
          <a href="https://hknpolito.org/">
            {t('backToWebsite')}
            <ExternalLink aria-hidden="true" />
          </a>
        </Button>
      </CardFooter>
    </Card>
  );
}
