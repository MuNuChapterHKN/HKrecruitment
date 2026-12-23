'use client';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Mail } from 'lucide-react';
import { cn } from '@/lib/utils';

type Tab = 'details' | 'history' | 'booking' | 'documents' | 'correspondence';

type CandidateTabsProps = {
  detailsContent: React.ReactNode;
  historyContent: React.ReactNode;
  bookingContent?: React.ReactNode;
  documentsContent?: React.ReactNode;
};

export function CandidateTabs({
  detailsContent,
  historyContent,
  bookingContent,
  documentsContent,
}: CandidateTabsProps) {
  const tMessages = useTranslations('CandidateDetails');
  const [activeTab, setActiveTab] = useState<Tab>('details');
  const [documentsOpened, setDocumentsOpened] = useState(false);
  const tabClassName = (tab: Tab) =>
    cn(
      'shrink-0 whitespace-nowrap py-2 px-1 border-b-2 font-medium text-sm transition-colors cursor-pointer',
      activeTab === tab
        ? 'border-primary text-primary'
        : 'border-transparent text-muted-foreground hover:text-foreground hover:border-border'
    );

  return (
    <div className="space-y-6">
      <div className="border-b border-border">
        <nav className="flex gap-8 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('details')}
            className={tabClassName('details')}
          >
            {tMessages('details')}{' '}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className={tabClassName('history')}
          >
            {tMessages('stageHistory')}{' '}
          </button>
          {bookingContent && (
            <button
              type="button"
              onClick={() => setActiveTab('booking')}
              className={tabClassName('booking')}
            >
              {tMessages('manualBooking')}{' '}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setActiveTab('documents');
              setDocumentsOpened(true);
            }}
            className={tabClassName('documents')}
          >
            {tMessages('documents')}{' '}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('correspondence')}
            className={tabClassName('correspondence')}
          >
            {tMessages('correspondence')}{' '}
          </button>
        </nav>
      </div>

      <div>
        {activeTab === 'details' && detailsContent}
        {activeTab === 'history' && historyContent}
        {activeTab === 'booking' && bookingContent}
        {documentsOpened && (
          <div hidden={activeTab !== 'documents'}>{documentsContent}</div>
        )}
        {activeTab === 'correspondence' && (
          <div className="rounded-lg border bg-muted/30 p-8 text-center">
            <Mail
              className="mx-auto mb-3 size-8 text-muted-foreground"
              aria-hidden="true"
            />
            <h2 className="font-semibold">
              {tMessages('emailCorrespondence')}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {tMessages('correspondenceUnderDevelopmentNotice')}{' '}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
