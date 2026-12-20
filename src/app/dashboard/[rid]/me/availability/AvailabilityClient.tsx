'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
  AlertTriangle,
  Check,
  ChevronsUpDown,
  Minus,
  Plus,
  Shield,
  ShieldAlert,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { ConflictDialog } from '@/components/dashboard/ConflictDialog';
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { TimeslotPeek } from './page';
import { AvailabilitiesTable } from './AvailabilitiesTable';

type AvailabilityClientProps = {
  timeslots: TimeslotPeek[];
  isPlatformAdmin: boolean;
  currentUser: {
    id: string;
    name: string;
    email: string;
    image: string | null;
  };
  users: {
    id: string;
    name: string;
    email: string;
    image: string | null;
  }[];
  onSubmitAction?: (
    slots: TimeslotPeek[],
    expectedTimeslotIds: string[],
    allowPastChanges: boolean,
    targetUserId?: string
  ) => Promise<{ success: boolean; error?: string; conflict?: boolean }>;
  onLoadImpersonatedAction?: (targetUserId: string) => Promise<
    | {
        success: true;
        user: { id: string; name: string };
        timeslots: TimeslotPeek[];
      }
    | { success: false; error: string }
  >;
};

export function AvailabilityClient({
  timeslots,
  isPlatformAdmin,
  currentUser,
  users,
  onSubmitAction,
  onLoadImpersonatedAction,
}: AvailabilityClientProps) {
  const router = useRouter();
  const [now, setNow] = useState<number | null>(null);
  const [allowPastChanges, setAllowPastChanges] = useState(false);
  const [adminControlsOpen, setAdminControlsOpen] = useState(false);
  const [userPickerOpen, setUserPickerOpen] = useState(false);
  const [targetUserId, setTargetUserId] = useState<string | null>(null);
  const [workingTimeslots, setWorkingTimeslots] =
    useState<TimeslotPeek[]>(timeslots);
  const [selectedSlots, setSelectedSlots] = useState<TimeslotPeek[]>(timeslots);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoadingTarget, setIsLoadingTarget] = useState(false);
  const [conflictDialogOpen, setConflictDialogOpen] = useState(false);

  const isImpersonating = targetUserId !== null;
  const activeUserId = targetUserId ?? currentUser.id;
  const activeUserName = isImpersonating
    ? (users.find((user) => user.id === activeUserId)?.name ?? 'Unknown user')
    : currentUser.name;
  const activeUser = isImpersonating
    ? users.find((user) => user.id === activeUserId)
    : currentUser;

  useEffect(() => {
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (targetUserId === null) {
      setWorkingTimeslots(timeslots);
      setSelectedSlots(timeslots);
    }
  }, [timeslots, targetUserId]);

  async function reloadAfterConflict() {
    if (isImpersonating && onLoadImpersonatedAction) {
      setIsLoadingTarget(true);
      try {
        const refreshed = await onLoadImpersonatedAction(activeUserId);
        if (!refreshed.success) {
          toast.error(refreshed.error);
          return;
        }

        setWorkingTimeslots(refreshed.timeslots);
        setSelectedSlots(refreshed.timeslots);
        setConflictDialogOpen(false);
      } catch {
        toast.error('Unable to reload the latest availability');
      } finally {
        setIsLoadingTarget(false);
      }
      return;
    }

    setConflictDialogOpen(false);
    router.refresh();
  }

  async function changeAvailabilityUser(nextUserId: string) {
    if (nextUserId === activeUserId || isLoadingTarget || isSubmitting) return;

    if (
      hasChanges &&
      !window.confirm(
        'Switching users will discard unsaved availability changes. Continue?'
      )
    ) {
      return;
    }

    if (nextUserId === currentUser.id) {
      setTargetUserId(null);
      setWorkingTimeslots(timeslots);
      setSelectedSlots(timeslots);
      setAllowPastChanges(false);
      return;
    }

    if (!onLoadImpersonatedAction) {
      toast.error('Unable to load this user’s availability');
      return;
    }

    setIsLoadingTarget(true);
    try {
      const result = await onLoadImpersonatedAction(nextUserId);
      if (!result.success) {
        toast.error(result.error);
        return;
      }

      setTargetUserId(result.user.id);
      setWorkingTimeslots(result.timeslots);
      setSelectedSlots(result.timeslots);
      setAllowPastChanges(false);
    } catch {
      toast.error('Unable to load this user’s availability');
    } finally {
      setIsLoadingTarget(false);
    }
  }

  async function handleSubmit() {
    if (!onSubmitAction) return;

    try {
      setIsSubmitting(true);
      const activeSlots = selectedSlots.filter((slot) => slot.active);
      const expectedTimeslotIds = workingTimeslots
        .filter((slot) => slot.active)
        .map((slot) => slot.id);
      const result = await onSubmitAction(
        activeSlots,
        expectedTimeslotIds,
        allowPastChanges,
        isImpersonating ? activeUserId : undefined
      );

      if (result.success) {
        toast.success(
          isImpersonating
            ? `Availability saved for ${activeUserName}`
            : 'Availability submitted successfully!'
        );
        if (isImpersonating) {
          setWorkingTimeslots(selectedSlots);
        } else {
          router.refresh();
        }
      } else if (result.conflict) {
        setConflictDialogOpen(true);
      } else {
        toast.error(result.error || 'Failed to submit availability');
      }
    } catch (error) {
      console.error(error);
      toast.error('An unexpected error occurred');
    } finally {
      setIsSubmitting(false);
    }
  }

  function toggleAdminControls() {
    if (
      adminControlsOpen &&
      (pendingPastAdditions || allowPastChanges || isImpersonating)
    ) {
      return;
    }

    if (adminControlsOpen) setAllowPastChanges(false);
    setAdminControlsOpen((open) => !open);
  }

  const activeCount = selectedSlots.filter((slot) => slot.active).length;

  const initialActiveIds = workingTimeslots
    .filter((slot) => slot.active)
    .map((slot) => slot.id)
    .sort();
  const currentActiveIds = selectedSlots
    .filter((slot) => slot.active)
    .map((slot) => slot.id)
    .sort();

  const hasChanges =
    initialActiveIds.length !== currentActiveIds.length ||
    initialActiveIds.some((id, index) => id !== currentActiveIds[index]);
  const initialActiveIdSet = new Set(initialActiveIds);
  const currentActiveIdSet = new Set(currentActiveIds);
  const addedCount = currentActiveIds.filter(
    (id) => !initialActiveIdSet.has(id)
  ).length;
  const removedCount = initialActiveIds.filter(
    (id) => !currentActiveIdSet.has(id)
  ).length;
  const removedPastCount = workingTimeslots.filter(
    (slot) =>
      slot.active &&
      now !== null &&
      slot.startingFrom.getTime() < now &&
      !currentActiveIdSet.has(slot.id)
  ).length;
  const blockedAvailabilityCount = selectedSlots.filter(
    (slot) => slot.active && slot.adminBlocked
  ).length;
  const pendingPastAdditions = workingTimeslots.some(
    (slot) =>
      !slot.active &&
      now !== null &&
      slot.startingFrom.getTime() < now &&
      currentActiveIdSet.has(slot.id)
  );

  return (
    <div className="flex flex-col items-center gap-4">
      <ConflictDialog
        open={conflictDialogOpen}
        description={`The availability for ${activeUserName} changed after it was loaded. Your changes were not saved to prevent overwriting the latest data.`}
        onReload={() => void reloadAfterConflict()}
      />
      <header className="flex w-full items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Interview availability
          </h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Select your weekly availability for interviews.
          </p>
        </div>
        {isPlatformAdmin && (
          <button
            type="button"
            aria-label={
              adminControlsOpen ? 'Close admin controls' : 'Open admin controls'
            }
            aria-pressed={adminControlsOpen}
            aria-controls="availability-admin-controls"
            title={
              isImpersonating
                ? 'Return to your own availability before closing admin controls'
                : allowPastChanges
                  ? 'Disable past-timeslot editing before closing admin controls'
                  : pendingPastAdditions
                    ? 'Save or remove pending past-slot additions before closing admin controls'
                    : adminControlsOpen
                      ? 'Close admin controls'
                      : 'Open admin controls'
            }
            disabled={
              adminControlsOpen &&
              (pendingPastAdditions || allowPastChanges || isImpersonating)
            }
            onClick={toggleAdminControls}
            className={`inline-flex size-9 shrink-0 items-center justify-center rounded-md border transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${adminControlsOpen ? 'border-red-500 bg-red-50 text-red-700 hover:bg-red-100 dark:border-red-700 dark:bg-red-950/50 dark:text-red-300 dark:hover:bg-red-950' : 'bg-background hover:bg-muted/50'}`}
          >
            <Shield className="size-4" aria-hidden="true" />
          </button>
        )}
      </header>
      {isImpersonating && (
        <div
          role="alert"
          className="flex w-full flex-wrap items-center justify-between gap-3 rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-950 dark:border-red-800 dark:bg-red-950/40 dark:text-red-100"
        >
          <div className="flex items-start gap-3">
            <ShieldAlert
              className="mt-0.5 size-5 shrink-0"
              aria-hidden="true"
            />
            <p>
              <span className="font-bold uppercase tracking-wide">
                Admin impersonation active.
              </span>{' '}
              You are viewing and editing the availability of{' '}
              <strong>{activeUserName}</strong>. Changes will be saved to their
              account.
            </p>
          </div>
          <button
            type="button"
            className="shrink-0 rounded-md border border-red-400 px-3 py-1.5 font-medium hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-50 dark:hover:bg-red-900/50"
            disabled={isLoadingTarget || isSubmitting}
            onClick={() => void changeAvailabilityUser(currentUser.id)}
          >
            Return to my availability
          </button>
        </div>
      )}
      {blockedAvailabilityCount > 0 && (
        <div
          role="alert"
          className="flex w-full items-start gap-3 rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100"
        >
          <AlertTriangle
            className="mt-0.5 size-4 shrink-0"
            aria-hidden="true"
          />
          <p>
            <span className="font-semibold">
              {blockedAvailabilityCount}{' '}
              {blockedAvailabilityCount === 1
                ? 'availability selection is'
                : 'availability selections are'}{' '}
              on administrator-blocked timeslots.
            </span>{' '}
            Click the affected cells in the calendar to remove these selections,
            then save your changes to resolve the conflict.
          </p>
        </div>
      )}
      <div
        aria-busy={isLoadingTarget}
        className={`w-full ${isLoadingTarget ? 'pointer-events-none opacity-50' : ''}`}
      >
        <AvailabilitiesTable
          timeslots={workingTimeslots}
          onSelectionChange={setSelectedSlots}
          restrictPastSelection
          currentTime={now}
          allowPastSelection={isPlatformAdmin && allowPastChanges}
        />
      </div>
      <div className="flex flex-col items-center gap-2">
        {removedPastCount > 0 && (
          <div
            role="alert"
            className="flex max-w-3xl items-start gap-3 rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100"
          >
            <AlertTriangle
              className="mt-0.5 size-4 shrink-0"
              aria-hidden="true"
            />
            <p>
              <span className="font-semibold">
                Irreversible change: {removedPastCount}{' '}
                {removedPastCount === 1
                  ? 'past availability slot will be removed.'
                  : 'past availability slots will be removed.'}
              </span>{' '}
              Once saved, this availability cannot be added again because the
              timeslot is in the past.
            </p>
          </div>
        )}
        {hasChanges && (
          <div
            aria-live="polite"
            className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-sm"
          >
            <span className="font-medium">
              Changes to save{isImpersonating ? ` for ${activeUserName}` : ''}:
            </span>
            {addedCount > 0 && (
              <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
                <Plus className="size-4" aria-hidden="true" />
                {addedCount} {addedCount === 1 ? 'slot to add' : 'slots to add'}
              </span>
            )}
            {removedCount > 0 && (
              <span className="inline-flex items-center gap-1.5 text-rose-700 dark:text-rose-400">
                <Minus className="size-4" aria-hidden="true" />
                {removedCount}{' '}
                {removedCount === 1 ? 'slot to remove' : 'slots to remove'}
              </span>
            )}
          </div>
        )}
        <button
          className="rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground disabled:opacity-60"
          onClick={handleSubmit}
          disabled={isSubmitting || isLoadingTarget || !hasChanges}
        >
          {isSubmitting
            ? 'Saving...'
            : isImpersonating
              ? `Save for ${activeUserName} (${activeCount} selected)`
              : `Submit (${activeCount} selected)`}
        </button>

        {!hasChanges && !isSubmitting && (
          <p className="text-muted-foreground text-sm">
            Your availability is already up to date.
          </p>
        )}
      </div>
      {isPlatformAdmin && (
        <section
          id="availability-admin-controls"
          className="w-full max-w-3xl space-y-3"
          hidden={!adminControlsOpen}
        >
          <div className="space-y-3 rounded-md border p-4">
            <div className="space-y-1">
              <Label htmlFor="availability-user">View availability for</Label>
              <Popover open={userPickerOpen} onOpenChange={setUserPickerOpen}>
                <PopoverTrigger asChild>
                  <Button
                    id="availability-user"
                    type="button"
                    variant="outline"
                    role="combobox"
                    aria-expanded={userPickerOpen}
                    disabled={isLoadingTarget || isSubmitting}
                    className="h-auto min-h-12 w-full justify-between px-3 py-2"
                  >
                    <span className="flex min-w-0 items-center gap-3 text-left">
                      <Avatar className="size-8">
                        {activeUser?.image && (
                          <AvatarImage src={activeUser.image} alt="" />
                        )}
                        <AvatarFallback>
                          {activeUserName
                            .split(/\s+/)
                            .slice(0, 2)
                            .map((part) => part[0])
                            .join('')
                            .toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <span className="min-w-0">
                        <span className="block truncate font-medium">
                          {isImpersonating ? activeUserName : 'My availability'}
                        </span>
                        {isImpersonating && activeUser?.email && (
                          <span className="block truncate text-xs text-muted-foreground">
                            {activeUser.email}
                          </span>
                        )}
                      </span>
                    </span>
                    <ChevronsUpDown
                      className="ml-2 size-4 shrink-0 opacity-50"
                      aria-hidden="true"
                    />
                  </Button>
                </PopoverTrigger>
                <PopoverContent
                  align="start"
                  className="w-[var(--radix-popover-trigger-width)] p-0"
                >
                  <Command>
                    <CommandInput placeholder="Search users by name or email..." />
                    <CommandList>
                      <CommandEmpty>No users found.</CommandEmpty>
                      <CommandItem
                        value={`${currentUser.name} ${currentUser.email}`}
                        onSelect={() => {
                          setUserPickerOpen(false);
                          void changeAvailabilityUser(currentUser.id);
                        }}
                      >
                        <Avatar className="size-8">
                          {currentUser.image && (
                            <AvatarImage src={currentUser.image} alt="" />
                          )}
                          <AvatarFallback>
                            {currentUser.name
                              .split(/\s+/)
                              .slice(0, 2)
                              .map((part) => part[0])
                              .join('')
                              .toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate">
                            My availability
                          </span>
                          <span className="block truncate text-xs text-muted-foreground">
                            {currentUser.name}
                          </span>
                        </span>
                        <Check
                          className={`size-4 ${activeUserId === currentUser.id ? 'opacity-100' : 'opacity-0'}`}
                          aria-hidden="true"
                        />
                      </CommandItem>
                      {users
                        .filter((user) => user.id !== currentUser.id)
                        .map((user) => (
                          <CommandItem
                            key={user.id}
                            value={`${user.name} ${user.email}`}
                            onSelect={() => {
                              setUserPickerOpen(false);
                              void changeAvailabilityUser(user.id);
                            }}
                          >
                            <Avatar className="size-8">
                              {user.image && (
                                <AvatarImage src={user.image} alt="" />
                              )}
                              <AvatarFallback>
                                {user.name
                                  .split(/\s+/)
                                  .slice(0, 2)
                                  .map((part) => part[0])
                                  .join('')
                                  .toUpperCase()}
                              </AvatarFallback>
                            </Avatar>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate">
                                {user.name}
                              </span>
                              <span className="block truncate text-xs text-muted-foreground">
                                {user.email}
                              </span>
                            </span>
                            <Check
                              className={`size-4 ${activeUserId === user.id ? 'opacity-100' : 'opacity-0'}`}
                              aria-hidden="true"
                            />
                          </CommandItem>
                        ))}
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
              {isLoadingTarget && (
                <p className="text-sm text-muted-foreground">
                  Loading selected user’s availability…
                </p>
              )}
            </div>
            <div className="flex items-center justify-between gap-4">
              <div className="space-y-1">
                <Label
                  htmlFor="allow-past-availability"
                  className="font-medium"
                >
                  Allow changes to past timeslots
                </Label>
                <p className="text-sm text-muted-foreground">
                  Let platform admins add or remove availability for slots that
                  have already started.
                </p>
              </div>
              <Switch
                id="allow-past-availability"
                checked={allowPastChanges}
                disabled={pendingPastAdditions || isSubmitting}
                onCheckedChange={setAllowPastChanges}
              />
            </div>
            {pendingPastAdditions && (
              <p className="text-sm text-muted-foreground">
                Save or discard the pending past-slot additions before disabling
                this option.
              </p>
            )}
            {isImpersonating && (
              <p className="text-sm text-muted-foreground">
                Return to your own availability before closing admin controls.
              </p>
            )}
            {allowPastChanges && (
              <div
                role="alert"
                className="flex items-start gap-3 rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100"
              >
                <AlertTriangle
                  className="mt-0.5 size-4 shrink-0"
                  aria-hidden="true"
                />
                <p>
                  Past-slot editing is enabled. Changes can alter historical
                  availability; review the calendar and change summary carefully
                  before saving.
                </p>
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
