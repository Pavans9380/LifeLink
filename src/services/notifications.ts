import { eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { auditLogs, notifications, users } from '../db/schema.ts';

export type NotificationChannel = 'in_app' | 'email' | 'sms' | 'whatsapp';

export interface ChannelIntegrationStatus {
  inApp: boolean;
  emailConfigured: boolean;
  smsConfigured: boolean;
  whatsappConfigured: boolean;
}

export function getChannelIntegrationStatus(): ChannelIntegrationStatus {
  return {
    inApp: true,
    emailConfigured: Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS),
    smsConfigured: Boolean(
      process.env.TWILIO_ACCOUNT_SID &&
        process.env.TWILIO_AUTH_TOKEN &&
        process.env.TWILIO_PHONE_NUMBER
    ),
    whatsappConfigured: Boolean(
      process.env.TWILIO_ACCOUNT_SID &&
        process.env.TWILIO_AUTH_TOKEN &&
        process.env.TWILIO_WHATSAPP_NUMBER
    ),
  };
}

export async function dispatchNotification(params: {
  userId: number;
  title: string;
  message: string;
  type: string;
  relatedEntityId?: string;
}) {
  try {
    const userRows = await db.select().from(users).where(eq(users.id, params.userId)).limit(1);
    const user = userRows[0];
    if (!user) return;

    const prefs = user.notificationPrefs || {
      inApp: true,
      email: true,
      sms: false,
      whatsapp: false,
      emergencyAlerts: true,
    };
    const status = getChannelIntegrationStatus();

    // Always persist in-app notification if enabled
    if (prefs.inApp) {
      await db.insert(notifications).values({
        userId: user.id,
        title: params.title,
        message: params.message,
        type: params.type,
        channel: 'in_app',
        deliveryStatus: 'delivered_in_app',
        relatedEntityId: params.relatedEntityId ?? null,
        isRead: false,
      });
    }

    // Optional external channels: only dispatch when explicitly configured via env vars
    if (prefs.email) {
      await db.insert(notifications).values({
        userId: user.id,
        title: params.title,
        message: params.message,
        type: params.type,
        channel: 'email',
        deliveryStatus: status.emailConfigured ? 'queued_smtp' : 'not_configured_simulated',
        relatedEntityId: params.relatedEntityId ?? null,
        isRead: true,
      });
    }

    if (prefs.sms && user.phone) {
      await db.insert(notifications).values({
        userId: user.id,
        title: params.title,
        message: params.message,
        type: params.type,
        channel: 'sms',
        deliveryStatus: status.smsConfigured ? 'queued_twilio_sms' : 'not_configured_simulated',
        relatedEntityId: params.relatedEntityId ?? null,
        isRead: true,
      });
    }

    if (prefs.whatsapp && user.phone) {
      await db.insert(notifications).values({
        userId: user.id,
        title: params.title,
        message: params.message,
        type: params.type,
        channel: 'whatsapp',
        deliveryStatus: status.whatsappConfigured
          ? 'queued_twilio_whatsapp'
          : 'not_configured_simulated',
        relatedEntityId: params.relatedEntityId ?? null,
        isRead: true,
      });
    }
  } catch (err) {
    console.error('Failed to dispatch notification:', err);
  }
}

export async function recordAuditLog(params: {
  actorUserId?: number | null;
  actorEmail?: string | null;
  action: string;
  entityType: string;
  entityId?: string | number | null;
  details?: Record<string, unknown>;
  ipAddress?: string | null;
}) {
  try {
    await db.insert(auditLogs).values({
      actorUserId: params.actorUserId ?? null,
      actorEmail: params.actorEmail ?? null,
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId !== undefined && params.entityId !== null ? String(params.entityId) : null,
      details: params.details ?? {},
      ipAddress: params.ipAddress ?? null,
    });
  } catch (err) {
    console.error('Failed to write audit log:', err);
  }
}
