import { prisma } from "@/lib/prisma";
import { hashPassword, verifyPassword } from "@/lib/password";
import { issueToken, consumeToken } from "@/lib/tokens";
import { sendEmail, appUrl } from "@/lib/email";
import { ServiceError } from "@/lib/service-error";

/** Always resolves the same way, so the response never reveals whether an email has an account. */
export async function requestPasswordReset(email: string): Promise<void> {
  const user = await prisma.user.findUnique({ where: { email }, select: { id: true, passwordHash: true, suspendedAt: true } });
  if (!user || !user.passwordHash || user.suspendedAt) return;
  const token = await issueToken(user.id, "PASSWORD_RESET");
  const link = appUrl(`/reset-password?token=${encodeURIComponent(token)}`);
  await sendEmail({
    to: email,
    subject: "Reset your CFRSI Learn password",
    text: `Use this link within 1 hour to choose a new password. If you did not ask for this, ignore this email.\n\n${link}`,
  });
}

export async function confirmPasswordReset(token: string, newPassword: string): Promise<void> {
  const userId = await consumeToken(token, "PASSWORD_RESET");
  if (!userId) throw new ServiceError(400, "INVALID_TOKEN", "This reset link is invalid, expired or already used.");
  await prisma.user.update({ where: { id: userId }, data: { passwordHash: await hashPassword(newPassword) } });
  // Any other outstanding reset links stop working.
  await prisma.authToken.deleteMany({ where: { userId, type: "PASSWORD_RESET", usedAt: null } });
}

export async function changePassword(userId: string, currentPassword: string, newPassword: string): Promise<void> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { passwordHash: true } });
  if (!user?.passwordHash || !(await verifyPassword(currentPassword, user.passwordHash))) {
    throw new ServiceError(400, "WRONG_PASSWORD", "Current password is incorrect.");
  }
  await prisma.user.update({ where: { id: userId }, data: { passwordHash: await hashPassword(newPassword) } });
}

export async function updateProfile(
  userId: string,
  data: { name: string; username?: string | null; bio?: string | null; skills: string[]; profileVisibility: "PUBLIC" | "PRIVATE" },
) {
  const username = data.username ? data.username : null;
  if (username) {
    const taken = await prisma.user.findFirst({ where: { username, NOT: { id: userId } }, select: { id: true } });
    if (taken) throw new ServiceError(409, "USERNAME_TAKEN", "That username is already taken.");
  }
  try {
    return await prisma.user.update({
      where: { id: userId },
      data: { name: data.name, username, bio: data.bio || null, skills: data.skills, profileVisibility: data.profileVisibility },
      select: { id: true, name: true, username: true, bio: true, skills: true, profileVisibility: true },
    });
  } catch (e) {
    // Two requests racing for the same username: the unique index decides.
    if (typeof e === "object" && e && (e as { code?: string }).code === "P2002") {
      throw new ServiceError(409, "USERNAME_TAKEN", "That username is already taken.");
    }
    throw e;
  }
}

export async function updateTheme(userId: string, theme: "LIGHT" | "DARK" | "SYSTEM") {
  await prisma.user.update({ where: { id: userId }, data: { theme } });
  return { theme };
}

/** Requires the current password. Related rows are removed by the schema's cascading relations. */
export async function deleteAccount(userId: string, password: string): Promise<void> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { passwordHash: true, role: true } });
  if (!user?.passwordHash || !(await verifyPassword(password, user.passwordHash))) {
    throw new ServiceError(400, "WRONG_PASSWORD", "Password is incorrect.");
  }
  if (user.role === "SUPER_ADMIN") {
    const others = await prisma.user.count({ where: { role: "SUPER_ADMIN", NOT: { id: userId } } });
    if (others === 0) throw new ServiceError(409, "LAST_SUPER_ADMIN", "The last super admin cannot delete their account.");
  }
  await prisma.user.delete({ where: { id: userId } });
}
