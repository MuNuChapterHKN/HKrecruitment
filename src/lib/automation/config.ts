export type AutomationMode = 'dry-run' | 'safe' | 'live';

export function getAutomationMode(
  env: NodeJS.ProcessEnv = process.env
): AutomationMode {
  const mode = env.AUTOMATION_MODE?.trim().toLowerCase();

  if (env.AUTOMATION_DRY_RUN === '1') {
    return 'dry-run';
  }

  switch (mode) {
    case 'dry-run':
    case 'safe':
    case 'live':
      return mode;
    case undefined:
      return 'dry-run';
    default:
      return 'dry-run';
  }
}

export function getAutomationPolicy(env: NodeJS.ProcessEnv = process.env) {
  const mode = getAutomationMode(env);

  return {
    mode,
    dryRun: mode === 'dry-run',
    allowExternalAssets: mode !== 'dry-run',
    allowApplicantEmails: mode === 'live',
    allowCalendarInvitations: mode === 'live',
    allowOperationalNotifications: mode === 'live',
    allowVerboseNotifications: mode !== 'dry-run',
  };
}
