'use client';
import type { Applicant } from '@/db/types';
import { useTranslations } from 'next-intl';

import { stageButtons } from './stageButtons';

export default function ActionButtons({ applicant }: { applicant: Applicant }) {
  const tMessages = useTranslations('CandidateActions');
  const buttons = stageButtons[applicant.stage];

  return (
    <div className="space-y-3">
      {buttons.length > 0 ? (
        buttons.map((button, index) => (
          <button
            key={index}
            onClick={() => button.callback(applicant, tMessages)}
            className={`w-full ${button.className} text-white px-4 py-2.5 rounded-md font-medium transition-colors cursor-pointer`}
          >
            {tMessages(button.messageKey)}
          </button>
        ))
      ) : (
        <div className="text-muted-foreground text-center py-4 bg-muted/30 rounded-lg">
          {tMessages('noAvailableActions')}{' '}
        </div>
      )}
    </div>
  );
}
