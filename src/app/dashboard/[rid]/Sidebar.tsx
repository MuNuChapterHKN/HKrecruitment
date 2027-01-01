'use client';

import { useEffect, useState } from 'react';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Avatar,
  AvatarFallback,
  AvatarImage,
  Badge,
  Can,
  DashboardLink,
} from '@/components';
import {
  Check,
  ChevronUp,
  Copy,
  GitCommitHorizontal,
  Shield,
  Monitor,
  Moon,
  Sun,
  UserRound,
  Users,
} from 'lucide-react';
import { useTheme } from 'next-themes';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { AuthUser, AuthUserRole, authClient } from '@/lib/auth';
import { authRoleTranslationKeys } from '@/lib/server/authTypes';
import { cn } from '@/lib/utils';
import RecruitmentSwitcher from './RecruitmentSwitcher';
import { RecruitingSession } from '@/db/types';
import { LINKS } from './Sidebar.data';
import { THEME_STORAGE_KEY } from '@/components/theme-provider';

export type DashboardSidebarProps = {
  user: AuthUser;
  isPlatformAdmin: boolean;
  recruitment: {
    selected: RecruitingSession;
    options: Pick<RecruitingSession, 'id' | 'year' | 'semester'>[];
  };
};

export function DashboardSidebar({
  user,
  recruitment,
  isPlatformAdmin,
}: DashboardSidebarProps) {
  const { state } = useSidebar();
  const { theme, setTheme } = useTheme();
  const t = useTranslations('Sidebar');
  const tRoles = useTranslations('Roles');
  const [commitCopied, setCommitCopied] = useState(false);
  const commitHash = process.env.NEXT_PUBLIC_COMMIT_SHA ?? 'unknown';
  const initials = user.name
    .split(' ')
    .slice(0, 2)
    .map((w: string) => w[0])
    .join('');

  const handleSignOut = async () => {
    await authClient.signOut({
      fetchOptions: {
        onSuccess: () => {
          window.location.href = '/recruitment/signin';
        },
      },
    });
  };

  function handleThemeChange(value: string) {
    setTheme(value);
    if (value === 'system') {
      window.localStorage.removeItem(THEME_STORAGE_KEY);
    }
  }

  useEffect(() => {
    if (!commitCopied) return;
    const timeout = window.setTimeout(() => setCommitCopied(false), 1600);
    return () => window.clearTimeout(timeout);
  }, [commitCopied]);

  async function copyCommitHash() {
    if (commitHash === 'unknown') return;

    try {
      await navigator.clipboard.writeText(commitHash);
      setCommitCopied(true);
    } catch {
      setCommitCopied(false);
      toast.error(t('copyCommitError'));
    }
  }

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <RecruitmentSwitcher
          selected={recruitment.selected}
          options={recruitment.options}
          canCreateRecruitment={isPlatformAdmin}
        />
      </SidebarHeader>
      <SidebarContent>
        {Object.values(LINKS).map((group) => (
          <SidebarGroup key={group.messageKey}>
            <SidebarGroupLabel>{t(group.messageKey)}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {group.links.map((link) => (
                  <Can I="read" a={link.subject} key={link.messageKey}>
                    <SidebarMenuItem key={link.messageKey}>
                      <SidebarMenuButton asChild>
                        <DashboardLink href={link.href}>
                          {link.icon}
                          <span>{t(link.messageKey)}</span>
                        </DashboardLink>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  </Can>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
        {isPlatformAdmin && (
          <SidebarGroup>
            <SidebarGroupLabel>{t('administrationGroup')}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton asChild>
                    <DashboardLink href="/admin/integrations">
                      <Shield />
                      <span>{t('systemIntegrations')}</span>
                    </DashboardLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}
      </SidebarContent>
      <SidebarFooter>
        <SidebarMenu>
          <Can I="read" a="MembersPage">
            <SidebarMenuItem>
              <SidebarMenuButton asChild>
                <DashboardLink href={'/members'}>
                  <Users />
                  <span>{t('members')}</span>
                </DashboardLink>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </Can>
          <SidebarMenuItem>
            <SidebarMenuButton asChild>
              <DashboardLink href="/account">
                <UserRound />
                <span>{t('account')}</span>
              </DashboardLink>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <SidebarMenuButton className="h-auto">
                  <Avatar className={cn(state == 'collapsed' && 'w-5 h-5')}>
                    {user.image && <AvatarImage src={user.image} />}
                    <AvatarFallback>{initials}</AvatarFallback>
                  </Avatar>
                  {state == 'expanded' && (
                    <>
                      <div className="flex flex-col justify-center">
                        <span>{user.name}</span>
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs text-zinc-400 capitalize">
                            {tRoles(
                              authRoleTranslationKeys[
                                (user.role ??
                                  AuthUserRole.Guest) as AuthUserRole
                              ]
                            )}
                          </span>
                          {isPlatformAdmin && (
                            <Badge
                              variant="outline"
                              className="rounded-full border-zinc-300 bg-zinc-100 px-2 py-0.5 text-xs text-zinc-700 dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-200"
                            >
                              {t('admin')}
                            </Badge>
                          )}
                        </div>
                      </div>
                      <ChevronUp className="ml-auto h-4" />
                    </>
                  )}
                </SidebarMenuButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                side="top"
                className="w-(--radix-popper-anchor-width)"
              >
                <DropdownMenuLabel>{t('appearance')}</DropdownMenuLabel>
                <DropdownMenuRadioGroup
                  value={theme ?? 'system'}
                  onValueChange={handleThemeChange}
                >
                  <DropdownMenuRadioItem value="system">
                    <Monitor aria-hidden="true" />
                    {t('system')}
                  </DropdownMenuRadioItem>
                  <DropdownMenuRadioItem value="light">
                    <Sun aria-hidden="true" />
                    {t('light')}
                  </DropdownMenuRadioItem>
                  <DropdownMenuRadioItem value="dark">
                    <Moon aria-hidden="true" />
                    {t('dark')}
                  </DropdownMenuRadioItem>
                </DropdownMenuRadioGroup>
                <DropdownMenuSeparator />
                <DropdownMenuLabel className="text-muted-foreground font-normal">
                  {t('applicationVersion')}
                </DropdownMenuLabel>
                <div className="flex items-center justify-between gap-3 px-2 py-1.5 text-sm">
                  <span className="text-muted-foreground flex items-center gap-2">
                    <GitCommitHorizontal
                      className="size-4"
                      aria-hidden="true"
                    />
                    {t('commit')}
                  </span>
                  <span className="flex min-w-0 items-center gap-2">
                    <code
                      className="font-mono text-xs font-semibold"
                      title={commitHash}
                    >
                      {commitHash === 'unknown'
                        ? t('unknown')
                        : commitHash.slice(0, 7)}
                    </code>
                    <button
                      type="button"
                      aria-label={
                        commitCopied ? t('commitCopied') : t('copyCommitHash')
                      }
                      title={
                        commitCopied ? t('commitCopied') : t('copyCommitHash')
                      }
                      disabled={commitHash === 'unknown'}
                      onClick={() => void copyCommitHash()}
                      className="rounded-sm p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {commitCopied ? (
                        <Check
                          className="size-4 text-emerald-500"
                          aria-hidden="true"
                        />
                      ) : (
                        <Copy className="size-4" aria-hidden="true" />
                      )}
                    </button>
                  </span>
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  className="text-red-700"
                  onClick={handleSignOut}
                >
                  <span>{t('signOut')}</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
