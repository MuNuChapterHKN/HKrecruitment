'use client';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import { DataTable, type DataTableColumn } from '@/components';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  toggleIsFirstTimeCheckbox,
  updateSessionMemberRole,
} from '@/lib/actions/users';
import { AuthUserRole, AuthUserRoleName } from '@/lib/auth';

interface UserDB {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  image: string | null;
  createdAt: Date;
  updatedAt: Date;
  role: number | null;
  isFirstTime: boolean;
}

interface MembersTableProps {
  users: UserDB[];
  rid: string;
  currentUserId: string;
}

const editableRoles = [
  AuthUserRole.Guest,
  AuthUserRole.Member,
  AuthUserRole.Clerk,
  AuthUserRole.Admin,
];

const memberRoleLabelKeys = {
  [AuthUserRole.Guest]: 'roleGuest',
  [AuthUserRole.Member]: 'roleMember',
  [AuthUserRole.Clerk]: 'roleClerk',
  [AuthUserRole.Admin]: 'roleAdmin',
} as const;

export function MembersTable({
  users: initialUsers,
  rid,
  currentUserId,
}: MembersTableProps) {
  const tMessages = useTranslations('Members');
  const [users, setUsers] = useState(initialUsers);
  const [isPending, startTransition] = useTransition();
  const [roleFilter, setRoleFilter] = useState('all');
  const [updatingFirstInterviewIds, setUpdatingFirstInterviewIds] = useState<
    Set<string>
  >(() => new Set());

  async function updateFirstInterview(user: UserDB, checked: boolean) {
    setUpdatingFirstInterviewIds((current) => new Set(current).add(user.id));

    try {
      const result = await toggleIsFirstTimeCheckbox(
        user.id,
        user.isFirstTime,
        rid
      );
      if (!result.success) {
        toast.error(
          result.error ?? tMessages('couldNotUpdateFirstInterviewStatus')
        );
        return;
      }

      setUsers((previous) =>
        previous.map((member) =>
          member.id === user.id ? { ...member, isFirstTime: checked } : member
        )
      );
    } catch {
      toast.error(tMessages('couldNotUpdateFirstInterviewStatus'));
    } finally {
      setUpdatingFirstInterviewIds((current) => {
        const next = new Set(current);
        next.delete(user.id);
        return next;
      });
    }
  }

  const filteredUsers = users.filter(
    (user) =>
      roleFilter === 'all' ||
      String(user.role ?? AuthUserRole.Guest) === roleFilter
  );

  const columns: DataTableColumn<UserDB>[] = [
    {
      id: 'profile',
      header: tMessages('profile'),
      cell: (user) => (
        <Avatar className="size-8">
          <AvatarImage src={user.image || undefined} alt={user.name} />
          <AvatarFallback>
            {user.name
              .split(' ')
              .map((part) => part[0])
              .join('')
              .toUpperCase()
              .slice(0, 2)}
          </AvatarFallback>
        </Avatar>
      ),
    },
    {
      id: 'name',
      header: tMessages('memberNameColumn'),
      sortValue: (user) => user.name,
      cell: (user) => <span className="font-medium">{user.name}</span>,
    },
    {
      id: 'email',
      header: tMessages('memberEmailColumn'),
      sortValue: (user) => user.email,
      cell: (user) => <span>{user.email}</span>,
    },
    {
      id: 'firstInterview',
      header: tMessages('memberFirstInterviewColumn'),
      cell: (user) => {
        return (
          <Checkbox
            checked={user.isFirstTime}
            loading={updatingFirstInterviewIds.has(user.id)}
            aria-label={tMessages('firstInterviewCheckboxLabel', {
              name: user.name,
            })}
            onCheckedChange={(value) =>
              updateFirstInterview(user, value === true)
            }
          />
        );
      },
    },
    {
      id: 'role',
      header: tMessages('memberRoleColumn'),
      cell: (user) => {
        return (
          <div className="space-y-1">
            <Select
              value={String(user.role ?? AuthUserRole.Guest)}
              disabled={isPending || user.id === currentUserId}
              onValueChange={(value) => {
                const nextRole = Number(value) as AuthUserRole;
                startTransition(async () => {
                  const response = await updateSessionMemberRole(
                    user.id,
                    nextRole,
                    rid
                  );
                  if (response.success) {
                    setUsers((previous) =>
                      previous.map((member) =>
                        member.id === user.id
                          ? { ...member, role: nextRole }
                          : member
                      )
                    );
                  }
                });
              }}
            >
              <SelectTrigger size="sm" className="w-36">
                <SelectValue placeholder={tMessages('noRole')} />
              </SelectTrigger>
              <SelectContent>
                {editableRoles.map((role) => (
                  <SelectItem key={role} value={String(role)}>
                    {tMessages(memberRoleLabelKeys[role])}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {user.id === currentUserId && (
              <p className="text-[11px] leading-tight text-muted-foreground">
                {tMessages('youCannotEditYourOwnRole')}{' '}
              </p>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <DataTable
      columns={columns}
      data={filteredUsers}
      searchValue={(user) => `${user.name} ${user.email}`}
      searchPlaceholder={tMessages('searchMembers')}
      emptyMessage={tMessages('noMembersFound')}
      toolbarActions={
        <Select value={roleFilter} onValueChange={setRoleFilter}>
          <SelectTrigger
            size="sm"
            className="w-32"
            aria-label={tMessages('filterByRole')}
          >
            <SelectValue placeholder={tMessages('allRoles')} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{tMessages('allRoles')}</SelectItem>
            {Object.entries(AuthUserRoleName).map(([key]) => (
              <SelectItem key={key} value={key}>
                {tMessages(memberRoleLabelKeys[Number(key) as AuthUserRole])}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      }
    />
  );
}
