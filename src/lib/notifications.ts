import type { NotificationType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getEmailProvider } from "@/lib/email/provider";

/** Types that are also emailed. Everything else stays in the app, so inboxes are not flooded. */
const EMAIL_TYPES: NotificationType[] = ["CERTIFICATE", "ANNOUNCEMENT", "MODERATION"];

export interface NotifyInput { type: NotificationType; title: string; body: string; href?: string }

/** Never throws: a failed notification must not break the action that caused it. */
export async function notify(userId: string, n: NotifyInput): Promise<void> {
  try {
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true, emailVerifiedAt: true, suspendedAt: true } });
    if (!user || user.suspendedAt) return;
    await prisma.notification.create({ data: { userId, type: n.type, title: n.title.slice(0, 120), body: n.body.slice(0, 500), href: n.href ?? null } });
    if (EMAIL_TYPES.includes(n.type) && user.emailVerifiedAt) {
      await getEmailProvider().send({ to: user.email, subject: n.title.slice(0, 120), text: `${n.body}\n\n${n.href ? `${process.env.APP_URL || ""}${n.href}\n\n` : ""}CFRSI Learn` });
    }
  } catch (e) {
    console.error("notify failed:", e instanceof Error ? e.message : "unknown");
  }
}

export async function listNotifications(userId: string, page: number, pageSize = 20) {
  const [total, unread, items] = await Promise.all([
    prisma.notification.count({ where: { userId } }),
    prisma.notification.count({ where: { userId, readAt: null } }),
    prisma.notification.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, skip: (page - 1) * pageSize, take: pageSize }),
  ]);
  return { items, total, unread, page, totalPages: Math.max(1, Math.ceil(total / pageSize)) };
}

export const unreadCount = (userId: string) => prisma.notification.count({ where: { userId, readAt: null } });

/** Marks one (id given) or all notifications read. Only the owner's rows can be touched. */
export async function markRead(userId: string, id?: string) {
  await prisma.notification.updateMany({ where: { userId, readAt: null, ...(id ? { id } : {}) }, data: { readAt: new Date() } });
}
