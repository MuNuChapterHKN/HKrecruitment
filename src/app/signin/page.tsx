'use client';
import { useTranslations } from 'next-intl';
import { authClient } from '@/lib/auth';
import { Button } from '@/components/ui/button';
import LogoLong from '@/components/logo/LogoLong';

export default function SignUp() {
  const tMessages = useTranslations('SignIn');
  const handleLogin = async () => {
    await authClient.signIn.social({
      provider: 'google',
      callbackURL: '/recruitment/dashboard',
    });
  };

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-background">
      <div className="absolute inset-0 bg-grid-black/[0.02] dark:bg-grid-white/[0.02]" />
      <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-primary/10" />

      <div className="relative z-10 w-full max-w-md space-y-8 px-6">
        <div className="flex flex-col items-center space-y-6">
          <div className="flex w-full items-center justify-center">
            <LogoLong className="h-8 w-auto text-foreground" />
          </div>

          <div className="space-y-2 text-center">
            <h1 className="text-2xl font-semibold tracking-tight">
              {tMessages('welcomeBack')}{' '}
            </h1>
            <p className="text-sm text-muted-foreground">
              {tMessages('signInToYourAccountToContinue')}{' '}
            </p>
          </div>
        </div>

        <div className="rounded-lg border bg-card p-8 shadow-sm">
          <Button
            onClick={handleLogin}
            className="w-full cursor-pointer"
            size="lg"
          >
            <svg className="size-5" viewBox="0 0 24 24" fill="currentColor">
              <path
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                fill="#4285F4"
              />
              <path
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                fill="#34A853"
              />
              <path
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                fill="#FBBC05"
              />
              <path
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                fill="#EA4335"
              />
            </svg>
            {tMessages('continueWithGoogle')}{' '}
          </Button>
        </div>

        <p className="text-center text-xs text-muted-foreground">
          {tMessages('hknMunuRecruitmentPlatform')}{' '}
        </p>
      </div>
    </div>
  );
}
