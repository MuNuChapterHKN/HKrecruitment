import type { Metadata } from 'next';
import { Geist_Mono, Outfit } from 'next/font/google';
import { Toaster } from '@/components/ui/sonner';
import { ThemeProvider } from '@/components/theme-provider';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';

import './globals.css';
import { stageColors } from '@/lib/stages';

const outfit = Outfit({
  variable: '--font-outfit',
  weight: ['400', '500', '600'],
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Metadata');

  return {
    title: t('title'),
    description: t('description'),
  };
}

const stageColorsVars = Object.fromEntries(
  Object.entries(stageColors).map(([k, v]) => ['--color-stage-' + k, v])
);

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const locale = await getLocale();

  return (
    <html lang={locale}>
      <body
        className={`${outfit.variable} ${geistMono.variable} antialiased`}
        style={stageColorsVars}
      >
        <NextIntlClientProvider>
          <ThemeProvider>
            {children}
            <Toaster />
          </ThemeProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
