import type { AppSubject } from '@/lib/abilities';
import {
  Calendar,
  CalendarClock,
  Gauge,
  Headset,
  Trophy,
  Users,
  FileText,
  CalendarX,
  CalendarRange,
} from 'lucide-react';

type SidebarMessageKey =
  | 'overviewGroup'
  | 'overview'
  | 'recruitmentGroup'
  | 'candidates'
  | 'templates'
  | 'leaderboard'
  | 'availabilityGroup'
  | 'availabilityOverview'
  | 'myAvailability'
  | 'upcomingInterviews'
  | 'timeslotsGroup'
  | 'blockedTimeslots'
  | 'timeslotManagement';

type SidebarLink = {
  messageKey: SidebarMessageKey;
  href: string;
  icon?: React.ReactNode;
  subject: AppSubject;
};

export const LINKS: Record<
  string,
  { messageKey: SidebarMessageKey; links: SidebarLink[] }
> = {
  overview: {
    messageKey: 'overviewGroup',
    links: [
      {
        messageKey: 'overview',
        href: '/',
        icon: <Gauge />,
        subject: 'DashboardOverviewPage',
      },
    ],
  },
  recruitment: {
    messageKey: 'recruitmentGroup',
    links: [
      {
        messageKey: 'candidates',
        href: '/candidates',
        icon: <Users />,
        subject: 'CandidatesPage',
      },
      {
        messageKey: 'templates',
        href: '/templates',
        icon: <FileText />,
        subject: 'TemplatesPage',
      },
      {
        messageKey: 'leaderboard',
        href: '/leaderboard',
        icon: <Trophy />,
        subject: 'LeaderboardPage',
      },
    ],
  },
  availability: {
    messageKey: 'availabilityGroup',
    links: [
      {
        messageKey: 'availabilityOverview',
        href: '/availability',
        icon: <CalendarClock />,
        subject: 'AvailabilityOverviewPage',
      },
      {
        messageKey: 'myAvailability',
        href: '/me/availability',
        icon: <Calendar />,
        subject: 'MyAvailabilityPage',
      },
      {
        messageKey: 'upcomingInterviews',
        href: '/me/interviews',
        icon: <Headset />,
        subject: 'UpcomingInterviewsPage',
      },
    ],
  },
  timeslots: {
    messageKey: 'timeslotsGroup',
    links: [
      {
        messageKey: 'blockedTimeslots',
        href: '/availability/blocked',
        icon: <CalendarX />,
        subject: 'BlockedTimeslotsPage',
      },
      {
        messageKey: 'timeslotManagement',
        href: '/timeslots',
        icon: <CalendarRange />,
        subject: 'TimeslotManagementPage',
      },
    ],
  },
};
