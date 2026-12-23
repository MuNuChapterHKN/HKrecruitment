'use client';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Info } from 'lucide-react';
import { Badge, Tooltip, TooltipContent, TooltipTrigger } from '@/components';

export function FirstInterviewBadge({ isFirstTime }: { isFirstTime: boolean }) {
  const tMessages = useTranslations('Account');
  const [open, setOpen] = useState(false);

  return (
    <Tooltip open={open} onOpenChange={setOpen}>
      <TooltipTrigger asChild>
        <button
          type="button"
          onClick={(event) => {
            event.preventDefault();
            setOpen(true);
          }}
          className="cursor-help rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <Badge
            variant={isFirstTime ? 'secondary' : 'outline'}
            className={
              isFirstTime
                ? 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-200'
                : 'border-emerald-300 text-emerald-800 dark:border-emerald-800 dark:text-emerald-300'
            }
          >
            {isFirstTime
              ? tMessages('firstInterview')
              : tMessages('notFirstInterview')}
            <Info className="size-3" aria-hidden="true" />
          </Badge>
        </button>
      </TooltipTrigger>
      <TooltipContent side="bottom" sideOffset={8} className="max-w-72">
        {tMessages('firstInterviewChangeRequiresAdmin')}{' '}
      </TooltipContent>
    </Tooltip>
  );
}
