import { execute } from '../config/database';

export async function logAudit(params: {
  actorId: string;
  actorRole: 'admin' | 'employee' | 'system';
  action: string;
  targetId?: string | null;
  description: string;
}): Promise<void> {
  try {
    await execute(
      `INSERT INTO audit_logs (actor_id, actor_role, action, target_id, description)
       VALUES (?, ?, ?, ?, ?)`,
      [params.actorId, params.actorRole, params.action, params.targetId ?? null, params.description]
    );
  } catch (err) {
    console.error('[AuditLog Error]', err instanceof Error ? err.message : err);
  }
}

export async function createNotification(params: {
  recipientId: string;
  recipientRole: 'admin' | 'employee';
  title: string;
  message: string;
}): Promise<void> {
  try {
    await execute(
      `INSERT INTO notifications (recipient_id, recipient_role, title, message)
       VALUES (?, ?, ?, ?)`,
      [params.recipientId, params.recipientRole, params.title, params.message]
    );
  } catch (err) {
    console.error('[Notification Error]', err instanceof Error ? err.message : err);
  }
}
