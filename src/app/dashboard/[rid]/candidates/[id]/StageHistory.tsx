import { useTranslations } from 'next-intl';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui';
import { stageKeysLabel } from '@/lib/stages';
import type { ApplicationStage } from '@/db/types';
import { formatItalianDateTime } from '@/lib/date';

type StageHistoryItem = {
  id: string;
  stage: ApplicationStage;
  processed: boolean;
  createdAt: Date;
  deletedAt: Date | null;
  assignedBy: {
    id: string;
    name: string;
    image: string | null;
  } | null;
  notes: string | null;
};

type StageHistoryProps = {
  history: StageHistoryItem[];
};

export function StageHistory({ history }: StageHistoryProps) {
  const tMessages = useTranslations('CandidateDetails');
  const tStages = useTranslations('Stages');
  if (history.length === 0) {
    return (
      <div className="text-center py-12 text-muted-foreground">
        {tMessages('noStageHistoryAvailable')}{' '}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {history.map((item) => (
        <div
          key={item.id}
          className={`bg-muted/30 rounded-lg border p-4 ${
            item.deletedAt ? 'line-through opacity-60' : ''
          }`}
        >
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <div className="flex items-center gap-3 mb-2">
                <h3 className="font-semibold text-lg">
                  {tStages(stageKeysLabel[item.stage])}
                </h3>
                <span className="text-xs px-2 py-1 rounded-full bg-primary/10 text-primary">
                  {tStages('stageCode', { stage: item.stage.toUpperCase() })}
                </span>
              </div>
              <div className="text-sm text-muted-foreground space-y-1">
                <div>
                  <span className="font-medium">{tMessages('created')}</span>{' '}
                  {formatItalianDateTime(new Date(item.createdAt))}
                </div>
                {item.deletedAt && (
                  <div>
                    <span className="font-medium">{tMessages('deleted')}</span>{' '}
                    {formatItalianDateTime(new Date(item.deletedAt))}
                  </div>
                )}
                <div>
                  <span className="font-medium">{tMessages('processed')}</span>{' '}
                  {item.processed ? tMessages('yes') : tMessages('no')}
                </div>
                {item.notes && (
                  <div className="mt-2 pt-2 border-t border-border">
                    <span className="font-medium">{tMessages('notes')}</span>
                    <p className="mt-1 text-foreground whitespace-pre-wrap">
                      {item.notes}
                    </p>
                  </div>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2">
              {item.assignedBy ? (
                <>
                  <Avatar className="size-8">
                    {item.assignedBy.image && (
                      <AvatarImage
                        src={item.assignedBy.image}
                        alt={item.assignedBy.name}
                      />
                    )}
                    <AvatarFallback className="text-xs">
                      {item.assignedBy.name
                        .split(' ')
                        .map((n) => n[0])
                        .join('')
                        .toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <span className="text-sm font-medium">
                    {item.assignedBy.name}
                  </span>
                </>
              ) : (
                <span className="text-sm font-medium text-muted-foreground">
                  {tMessages('system')}{' '}
                </span>
              )}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
