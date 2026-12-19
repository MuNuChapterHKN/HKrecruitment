'use client';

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
  DropdownMenuTrigger,
  Avatar,
  AvatarFallback,
  AvatarImage,
  Can,
  DashboardLink,
} from '@/components';
import { ChevronUp, UserRound, Users } from 'lucide-react';
import {
  AuthUser,
  AuthUserRole,
  AuthUserRoleName,
  authClient,
} from '@/lib/auth';
import { capitalize, cn } from '@/lib/utils';
import RecruitmentSwitcher from './RecruitmentSwitcher';
import { RecruitingSession } from '@/db/types';
import { LINKS } from './Sidebar.data';

export type DashboardSidebarProps = {
  user: AuthUser;
  recruitment: {
    selected: RecruitingSession;
    options: Pick<RecruitingSession, 'id' | 'year' | 'semester'>[];
  };
};

export function DashboardSidebar({ user, recruitment }: DashboardSidebarProps) {
  const { state } = useSidebar();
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

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <RecruitmentSwitcher
          selected={recruitment.selected}
          options={recruitment.options}
        />
      </SidebarHeader>
      <SidebarContent>
        {Object.entries(LINKS).map(([groupName, group], i) => (
          <SidebarGroup key={i}>
            <SidebarGroupLabel>{capitalize(groupName)}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {group.links.map((link, j) => (
                  <Can I="read" a={link.subject} key={j}>
                    <SidebarMenuItem key={link.label}>
                      <SidebarMenuButton asChild>
                        <DashboardLink href={link.href}>
                          {link.icon}
                          <span>{link.label}</span>
                        </DashboardLink>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  </Can>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>
      <SidebarFooter>
        <SidebarMenu>
          <Can I="read" a="MembersPage">
            <SidebarMenuItem>
              <SidebarMenuButton asChild>
                <DashboardLink href={'/members'}>
                  <Users />
                  <span>Members</span>
                </DashboardLink>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </Can>
          <SidebarMenuItem>
            <SidebarMenuButton asChild>
              <DashboardLink href="/account">
                <UserRound />
                <span>Account</span>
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
                        <span className="text-xs text-zinc-400 capitalize">
                          {AuthUserRoleName[user.role ?? AuthUserRole.Guest]}
                        </span>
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
                <DropdownMenuItem
                  className="text-red-700"
                  onClick={handleSignOut}
                >
                  <span>Sign out</span>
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
