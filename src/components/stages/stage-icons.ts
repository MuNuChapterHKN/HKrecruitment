import {
  Users,
  UserRound,
  CircleCheck,
  CirclePause,
  type LucideIcon,
} from 'lucide-react';
import type { StageResponsibility } from '@/lib/stages';

export const stageResponsibilityIcons = {
  recruiter: Users,
  candidate: UserRound,
  completed: CircleCheck,
  suspended: CirclePause,
} satisfies Record<StageResponsibility, LucideIcon>;
