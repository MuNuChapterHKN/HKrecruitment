import { getAutomationPolicy } from '@/lib/automation/config';
import { runHealthCheck } from './runner';
import type { TelegramChatCheck } from './types';

type TelegramResponse<T> = {
  ok: boolean;
  result?: T;
};

type TelegramBot = {
  id: number;
  first_name: string;
  username?: string;
  is_bot: boolean;
};

type TelegramChat = {
  id: number;
  title?: string;
  username?: string;
  type: string;
  permissions?: {
    can_send_messages?: boolean;
  };
};

type TelegramMember = {
  status: string;
  is_member?: boolean;
  can_post_messages?: boolean;
  can_send_messages?: boolean;
};

type ChatInspection = Omit<TelegramChatCheck, 'channel' | 'configuredId'>;

type ReadOnlyTelegramMethod = 'getMe' | 'getChat' | 'getChatMember';

async function telegramRequest<T>(
  token: string,
  method: ReadOnlyTelegramMethod,
  body: Record<string, unknown> = {}
): Promise<T> {
  const response = await fetch(
    `https://api.telegram.org/bot${token}/${method}`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10000),
      cache: 'no-store',
      redirect: 'error',
    }
  );

  if (!response.ok) {
    throw new Error('Telegram API request failed');
  }

  const data = (await response.json()) as TelegramResponse<T>;

  if (!data.ok || data.result === undefined) {
    throw new Error('Telegram API operation failed');
  }

  return data.result;
}

function resolveSendPermission(
  chat: TelegramChat,
  member: TelegramMember
): boolean | null {
  if (member.status === 'left' || member.status === 'kicked') {
    return false;
  }

  if (member.status === 'creator') {
    return true;
  }

  if (chat.type === 'channel') {
    return member.status === 'administrator'
      ? (member.can_post_messages ?? null)
      : false;
  }

  if (chat.type === 'group' || chat.type === 'supergroup') {
    if (member.status === 'administrator') {
      return true;
    }

    if (member.status === 'restricted') {
      return member.is_member === false
        ? false
        : (member.can_send_messages ?? null);
    }

    if (member.status === 'member') {
      return chat.permissions?.can_send_messages ?? null;
    }
  }

  return null;
}

export async function checkTelegram() {
  return runHealthCheck('telegram', 'passive', async () => {
    const configuredToken = process.env.TELEGRAM_BOT_TOKEN;

    if (!configuredToken?.trim()) {
      return {
        status: getAutomationPolicy().dryRun ? 'skipped' : 'unhealthy',
        code: 'telegram_token_missing',
      };
    }

    const token: string = configuredToken;

    let bot: TelegramBot;

    try {
      bot = await telegramRequest<TelegramBot>(token, 'getMe');

      if (!bot.is_bot) {
        throw new Error('Invalid bot identity');
      }
    } catch {
      return {
        status: 'unhealthy',
        code: 'telegram_bot_access_failed',
      };
    }

    const destinations = [
      {
        channel: 'hr' as const,
        id: process.env.NOTIFY_TG_HR,
      },
      {
        channel: 'it' as const,
        id: process.env.NOTIFY_TG_IT,
      },
      {
        channel: 'verbose' as const,
        id: process.env.NOTIFY_TG_VERBOSE,
      },
    ];

    const inspections = new Map<string, Promise<ChatInspection>>();

    async function inspectChat(id: string): Promise<ChatInspection> {
      let chat: TelegramChat;

      try {
        chat = await telegramRequest<TelegramChat>(token, 'getChat', {
          chat_id: id,
        });
      } catch {
        return {
          status: 'unhealthy',
          code: 'telegram_chat_access_failed',
        };
      }

      const metadata = {
        resolvedId: String(chat.id),
        title: chat.title ?? chat.username,
        chatType: chat.type,
      };

      try {
        const member = await telegramRequest<TelegramMember>(
          token,
          'getChatMember',
          {
            chat_id: chat.id,
            user_id: bot.id,
          }
        );

        const canSendMessages = resolveSendPermission(chat, member);

        return {
          ...metadata,
          memberStatus: member.status,
          canSendMessages,
          status:
            canSendMessages === true
              ? 'healthy'
              : canSendMessages === false
                ? 'unhealthy'
                : 'degraded',
          code:
            canSendMessages === true
              ? 'telegram_chat_verified'
              : 'telegram_chat_permission_unavailable',
        };
      } catch {
        return {
          ...metadata,
          status: 'degraded',
          code: 'telegram_membership_unverified',
        };
      }
    }

    const chats = await Promise.all(
      destinations.map(async ({ channel, id }): Promise<TelegramChatCheck> => {
        if (!id?.trim()) {
          return {
            channel,
            configuredId: null,
            status: 'skipped',
            code: 'telegram_chat_not_configured',
          };
        }

        if (!inspections.has(id)) {
          inspections.set(id, inspectChat(id));
        }

        const inspection = await inspections.get(id)!;

        return {
          channel,
          configuredId: id,
          ...inspection,
        };
      })
    );

    const configuredIds = chats
      .map((chat) => chat.resolvedId ?? chat.configuredId)
      .filter((id): id is string => id !== null);

    const overlappingChannels =
      new Set(configuredIds).size !== configuredIds.length;

    const verbose = chats.find((chat) => chat.channel === 'verbose');

    const verboseId = verbose?.resolvedId ?? verbose?.configuredId;

    const verboseOverlapsOperational =
      Boolean(verboseId) &&
      chats.some(
        (chat) =>
          chat.channel !== 'verbose' &&
          (chat.resolvedId ?? chat.configuredId) === verboseId
      );

    const status = chats.some((chat) => chat.status === 'unhealthy')
      ? 'unhealthy'
      : overlappingChannels || chats.some((chat) => chat.status !== 'healthy')
        ? 'degraded'
        : 'healthy';

    return {
      status,
      code:
        status === 'healthy'
          ? 'telegram_verified'
          : 'telegram_configuration_incomplete',
      details: {
        telegram: {
          botUsername: bot.username,
          botName: bot.first_name,
          chats,
          overlappingChannels,
          verboseOverlapsOperational,
        },
      },
    };
  });
}
