'use client';

import {
  SidebarMenuButton,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  SidebarMenuItem,
  SidebarMenu,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  useSidebar,
} from '@/components';
import { RecruitingSession } from '@/db/types';
import { ChevronsUpDown, Plus } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';

export type RecruitmentSwitcherProps = {
  selected: RecruitingSession;
  options: Pick<RecruitingSession, 'id' | 'year' | 'semester'>[];
  canCreateRecruitment: boolean;
};

export const makeLogo = (rs: Pick<RecruitingSession, 'year'>) =>
  rs.year.toString().replace('20', '');

export default function RecruitmentSwitcher({
  selected,
  options,
  canCreateRecruitment,
}: RecruitmentSwitcherProps) {
  const { isMobile } = useSidebar();
  const router = useRouter();
  const t = useTranslations('Recruitment');

  const switchTo = (option: RecruitmentSwitcherProps['options'][number]) => {
    router.push(`/dashboard/${option.id}`);
  };

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              size="lg"
              className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
            >
              <div className="bg-sidebar-primary text-sidebar-primary-foreground flex aspect-square size-8 items-center justify-center rounded-lg">
                {makeLogo(selected)}
              </div>

              <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-medium">
                  {t('sessionCode', {
                    year: selected.year,
                    semester: selected.semester,
                  })}
                </span>
                <span className="truncate text-xs font-mono text-muted-foreground">
                  {selected.id}
                </span>
              </div>

              <ChevronsUpDown className="ml-auto" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="w-(--radix-dropdown-menu-trigger-width) min-w-56 rounded-lg"
            align="start"
            side={isMobile ? 'bottom' : 'right'}
            sideOffset={4}
          >
            <DropdownMenuLabel className="text-muted-foreground text-xs">
              {t('sessions')}
            </DropdownMenuLabel>

            {options.map((option) => (
              <DropdownMenuItem
                key={option.id}
                onClick={() => switchTo(option)}
                className="gap-2 p-2"
              >
                <div className="flex size-6 items-center justify-center rounded-md border">
                  {makeLogo(option)}
                </div>
                {t('sessionCode', {
                  year: option.year,
                  semester: option.semester,
                })}
              </DropdownMenuItem>
            ))}

            {canCreateRecruitment && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem className="gap-2 p-2">
                  <Link href="/dashboard/recruitments/new" className="contents">
                    <div className="flex size-6 items-center justify-center rounded-md border bg-transparent">
                      <Plus className="size-4" />
                    </div>
                    <div className="text-muted-foreground font-medium">
                      {t('add')}
                    </div>
                  </Link>
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
