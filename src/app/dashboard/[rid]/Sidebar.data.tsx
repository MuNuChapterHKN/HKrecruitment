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

type SidebarLink = {
  label: string;
  href: string;
  icon?: React.ReactNode;
  subject: AppSubject;
};

export const LINKS: Record<string, { label: string; links: SidebarLink[] }> = {
  overview: {
    label: 'Overview',
    links: [
      {
        label: 'Overview',
        href: '/',
        icon: <Gauge />,
        subject: 'DashboardOverviewPage',
      },
    ],
  },
  recruitment: {
    label: 'Recruitment',
    links: [
      {
        label: 'Candidates',
        href: '/candidates',
        icon: <Users />,
        subject: 'CandidatesPage',
      },
      {
        label: 'Templates',
        href: '/templates',
        icon: <FileText />,
        subject: 'TemplatesPage',
      },
      {
        label: 'Recruiter Leaderboard',
        href: '/leaderboard',
        icon: <Trophy />,
        subject: 'LeaderboardPage',
      },
    ],
  },
  availability: {
    label: 'Availability',
    links: [
      {
        label: 'Availability Overview',
        href: '/availability',
        icon: <CalendarClock />,
        subject: 'AvailabilityOverviewPage',
      },
      {
        label: 'My Availability',
        href: '/me/availability',
        icon: <Calendar />,
        subject: 'MyAvailabilityPage',
      },
      {
        label: 'Upcoming Interviews',
        href: '/me/interviews',
        icon: <Headset />,
        subject: 'UpcomingInterviewsPage',
      },
    ],
  },
  timeslots: {
    label: 'Timeslots',
    links: [
      {
        label: 'Blocked Timeslots',
        href: '/availability/blocked',
        icon: <CalendarX />,
        subject: 'BlockedTimeslotsPage',
      },
      {
        label: 'Timeslot Management',
        href: '/timeslots',
        icon: <CalendarRange />,
        subject: 'TimeslotManagementPage',
      },
    ],
  },
};
