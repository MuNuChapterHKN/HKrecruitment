export const STAGES = ['a', 'b', 'c', 'd', 'e', 'f', 'z', 's', 'r'] as const;

export type ApplicationStage = (typeof STAGES)[number];
