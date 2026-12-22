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
import { rejectCandidate } from '@/lib/actions/applicants';
import type { BaseModalProps } from './types';

export interface RejectFormData {
  description: string;
}

export function RejectModal({ applicant, onClose }: BaseModalProps) {
  const tMessages = useTranslations('CandidateActions');
  const router = useRouter();
  const [formData, setFormData] = useState<RejectFormData>({
    description: '',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!applicant) return;

    setIsSubmitting(true);
    setError(null);

    try {
      const result = await rejectCandidate(applicant.id, formData.description);

      if (!result.success) {
        setError(result.error || 'Failed to reject candidate');
        return;
      }

      onClose();
      setFormData({ description: '' });
      router.refresh();
    } catch (err) {
      console.error('Error rejecting candidate:', err);
      setError('Failed to reject candidate');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{tMessages('reject')}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="description"
              className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
            >
              {tMessages('rejectionReason')}{' '}
            </label>
            <textarea
              id="description"
              placeholder={tMessages('enterReasonForRejection')}
              value={formData.description}
              onChange={(e) =>
                setFormData({ ...formData, description: e.target.value })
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
              className="bg-red-600 hover:bg-red-700"
              disabled={isSubmitting}
            >
              {isSubmitting ? tMessages('rejecting') : tMessages('reject')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
