'use client';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  Button,
} from '@/components';
import { undoRejection } from '@/lib/actions/applicants';
import type { BaseModalProps } from './types';

export interface UndoRejectionFormData {
  reason: string;
}

export function UndoRejectionModal({ applicant, onClose }: BaseModalProps) {
  const tMessages = useTranslations('CandidateActions');
  const router = useRouter();
  const [formData, setFormData] = useState<UndoRejectionFormData>({
    reason: '',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!applicant) return;

    setIsSubmitting(true);
    setError(null);

    try {
      const result = await undoRejection(applicant.id, formData.reason);

      if (!result.success) {
        setError(result.error || 'Failed to undo rejection');
        return;
      }

      onClose();
      setFormData({ reason: '' });
      router.refresh();
    } catch (err) {
      console.error('Error undoing rejection:', err);
      setError('Failed to undo rejection');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{tMessages('undoRejection')}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="reason"
              className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
            >
              {tMessages('reason')}{' '}
            </label>
            <textarea
              id="reason"
              placeholder={tMessages('enterReasonForUndoingRejection')}
              value={formData.reason}
              onChange={(e) =>
                setFormData({ ...formData, reason: e.target.value })
              }
              required
              className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 mt-2"
              rows={3}
            />
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              {tMessages('cancel')}{' '}
            </Button>
            <Button
              type="submit"
              className="bg-blue-600 hover:bg-blue-700"
              disabled={isSubmitting}
            >
              {isSubmitting ? tMessages('undoing') : tMessages('undoRejection')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
