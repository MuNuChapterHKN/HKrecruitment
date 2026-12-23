'use client';
import { useTranslations } from 'next-intl';
import { AlertTriangle } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

type ConflictDialogProps = {
  open: boolean;
  description: string;
  onReload: () => void;
};

export function ConflictDialog({
  open,
  description,
  onReload,
}: ConflictDialogProps) {
  const tMessages = useTranslations('Dialogs');
  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && open) onReload();
      }}
    >
      <DialogContent showCloseButton={false} className="sm:max-w-md">
        <DialogHeader>
          <div className="mb-1 flex size-11 items-center justify-center rounded-full bg-destructive/10 text-destructive">
            <AlertTriangle className="size-5" aria-hidden="true" />
          </div>
          <DialogTitle>{tMessages('changesNotSaved')}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button type="button" onClick={onReload}>
            {tMessages('reloadLatestData')}{' '}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
