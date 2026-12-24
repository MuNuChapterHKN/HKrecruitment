'use client';

import { useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';
import { UserRound, History, CalendarDays, Files } from 'lucide-react';
import { cn } from '@/lib/utils';

type Tab = 'details' | 'activity' | 'booking' | 'documents';

type CandidateTabsProps = {
  detailsContent: ReactNode;
  activityContent: ReactNode;
  bookingContent?: ReactNode;
  documentsContent?: ReactNode;
};

export function CandidateTabs({
  detailsContent,
  activityContent,
  bookingContent,
  documentsContent,
}: CandidateTabsProps) {
  const t = useTranslations('CandidateDetails');
  const [activeTab, setActiveTab] = useState<Tab>('details');
  const [documentsOpened, setDocumentsOpened] = useState(false);

  const tabs = [
    {
      value: 'details',
      label: t('details'),
      icon: UserRound,
    },
    {
      value: 'activity',
      label: t('activity'),
      icon: History,
    },
    {
      value: 'booking',
      label: t('manualBooking'),
      icon: CalendarDays,
    },
    {
      value: 'documents',
      label: t('documents'),
      icon: Files,
    },
  ] as const;

  function selectTab(tab: Tab) {
    setActiveTab(tab);

    if (tab === 'documents') {
      setDocumentsOpened(true);
    }
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-border">
        <nav className="flex gap-8 overflow-x-auto">
          {tabs
            .filter((tab) => tab.value !== 'booking' || bookingContent)
            .map(({ value, label, icon: Icon }) => (
              <button
                key={value}
                type="button"
                aria-pressed={activeTab === value}
                onClick={() => selectTab(value)}
                className={cn(
                  'flex shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-1 py-2 text-sm font-medium transition-colors cursor-pointer',
                  activeTab === value
                    ? 'border-primary text-primary'
                    : 'border-transparent text-muted-foreground hover:text-foreground hover:border-border'
                )}
              >
                <Icon aria-hidden="true" className="size-4" />
                {label}
              </button>
            ))}
        </nav>
      </div>

      <div>
        {activeTab === 'details' && detailsContent}
        {activeTab === 'activity' && activityContent}
        {activeTab === 'booking' && bookingContent}
        {documentsOpened && (
          <div hidden={activeTab !== 'documents'}>{documentsContent}</div>
        )}
      </div>
    </div>
  );
}
