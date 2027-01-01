'use client';

import { useTranslations } from 'next-intl';
import { TriangleAlert } from 'lucide-react';
import type { TelegramChatCheck } from '@/lib/health/types';
import { useHealthChecks } from './HealthCheckProvider';
import { IntegrationStatusIndicator } from './IntegrationSection';
import { IntegrationResource } from './IntegrationResource';
import { IntegrationRow } from './IntegrationRow';

export function TelegramDetails() {
  const t = useTranslations('Admin');
  const { results } = useHealthChecks();

  const telegram = results.telegram?.details?.telegram;

  if (!telegram) return null;

  const channelLabels = {
    hr: 'HR',
    it: 'IT',
    verbose: 'Verbose',
  };

  const statusLabels = {
    healthy: t('statusHealthy'),
    degraded: t('statusDegraded'),
    unhealthy: t('statusUnhealthy'),
    skipped: t('statusSkipped'),
  };

  const resultMessages: Record<string, string> = {
    telegram_chat_access_failed: t('checkTelegramChatAccessFailed'),
    telegram_chat_verified: t('checkTelegramChatVerified'),
    telegram_chat_permission_unavailable: t(
      'checkTelegramChatPermissionUnavailable'
    ),
    telegram_membership_unverified: t('checkTelegramMembershipUnverified'),
    telegram_chat_not_configured: t('checkTelegramChatNotConfigured'),
  };

  const destinations = new Map<string, TelegramChatCheck[]>();

  for (const chat of telegram.chats) {
    const key = chat.resolvedId
      ? `resolved:${chat.resolvedId}`
      : chat.configuredId
        ? `configured:${chat.configuredId}`
        : `missing:${chat.channel}`;

    const group = destinations.get(key) ?? [];
    group.push(chat);
    destinations.set(key, group);
  }

  return (
    <div className="space-y-3">
      <IntegrationRow label={t('telegramBotIdentity')}>
        <div className="flex items-center justify-end gap-3">
          <div>
            <div className="font-medium">{telegram.botName}</div>

            {telegram.botUsername && (
              <div className="text-xs text-muted-foreground">
                @{telegram.botUsername}
              </div>
            )}
          </div>

          <IntegrationStatusIndicator
            status="healthy"
            label={t('statusHealthy')}
          />
        </div>
      </IntegrationRow>

      <div className="space-y-2">
        <div className="text-sm font-medium">{t('telegramDestinations')}</div>

        {Array.from(destinations.entries()).map(([key, chats]) => {
          const chat = chats[0];

          const status = chats.some((item) => item.status === 'unhealthy')
            ? 'unhealthy'
            : chats.some((item) => item.status === 'degraded')
              ? 'degraded'
              : chats.some((item) => item.status === 'skipped')
                ? 'skipped'
                : 'healthy';

          return (
            <IntegrationResource
              key={key}
              title={
                chat.title ??
                chat.resolvedId ??
                chat.configuredId ??
                t('statusNotConfigured')
              }
              description={
                <span className="flex flex-wrap gap-1">
                  {chats.map((item) => (
                    <span
                      key={item.channel}
                      className="rounded border bg-muted/40 px-1.5 py-0.5"
                    >
                      {channelLabels[item.channel]}
                    </span>
                  ))}
                </span>
              }
              status={status === 'skipped' ? 'unknown' : status}
              statusLabel={statusLabels[status]}
            >
              {chats.map((item) => (
                <IntegrationRow
                  key={item.channel}
                  label={channelLabels[item.channel]}
                >
                  <code className="text-xs">
                    {item.configuredId ?? t('statusNotConfigured')}
                  </code>
                </IntegrationRow>
              ))}

              {chat.resolvedId && (
                <IntegrationRow label={t('telegramResolvedChatId')}>
                  <code className="text-xs">{chat.resolvedId}</code>
                </IntegrationRow>
              )}

              {chat.chatType && (
                <IntegrationRow label={t('telegramChatType')}>
                  {chat.chatType}
                </IntegrationRow>
              )}

              {chat.memberStatus && (
                <IntegrationRow label={t('telegramMembership')}>
                  {chat.memberStatus}
                </IntegrationRow>
              )}

              <IntegrationRow label={t('telegramSendPermission')}>
                <IntegrationStatusIndicator
                  status={
                    chat.canSendMessages === true
                      ? 'healthy'
                      : chat.canSendMessages === false
                        ? 'unhealthy'
                        : 'unknown'
                  }
                  label={
                    chat.canSendMessages === true
                      ? t('permissionAllowed')
                      : chat.canSendMessages === false
                        ? t('permissionDenied')
                        : t('permissionUnknown')
                  }
                />
              </IntegrationRow>

              {Array.from(new Set(chats.map((item) => item.code))).map(
                (code) => (
                  <p key={code} className="text-xs text-muted-foreground">
                    {resultMessages[code] ?? t('checkUnexpectedError')}
                  </p>
                )
              )}
            </IntegrationResource>
          );
        })}
      </div>

      {telegram.overlappingChannels && (
        <div className="flex items-start gap-2">
          <TriangleAlert
            className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400"
            aria-hidden="true"
          />

          <div className="space-y-1">
            <div className="text-sm font-medium">
              {t('telegramOverlappingChannels')}
            </div>

            <p className="text-xs text-muted-foreground">
              {telegram.verboseOverlapsOperational
                ? t('telegramVerboseOverlapWarning')
                : t('telegramOverlappingChannelsDescription')}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
