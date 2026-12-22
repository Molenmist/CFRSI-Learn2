import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/password";
import { issueToken } from "@/lib/tokens";
import { sendEmail, appUrl } from "@/lib/email";
import { registerSchema } from "@/lib/validation/auth";
import { localRegistrationAllowed, portalRegisterUrl } from "@/lib/portal/config";

export const dynamic = "force-dynamic";

// Same response whether or not the email exists, to avoid account enumeration.
const GENERIC_OK = {
  message: "If this email can be registered, a verification link has been sent. Check your inbox.",
};

export async function POST(request: Request) {
  if (!localRegistrationAllowed()) {
    return NextResponse.json({ error: { code: "REGISTRATION_CLOSED", message: `Apply for admission on the CFRSI portal: ${portalRegisterUrl()}` } }, { status: 403 });
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: { code: "BAD_JSON", message: "Request body must be JSON." } }, { status: 400 });
  }

  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: { code: "VALIDATION_ERROR", message: "Please correct the highlighted fields.", fields: parsed.error.flatten().fieldErrors } },
      { status: 400 }
    );
  }

  const { name, email, password } = parsed.data;
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) return NextResponse.json(GENERIC_OK, { status: 202 });

  // Development convenience only: with no email provider configured (and never in production) there is nobody to
  // read a verification email, so the account is verified at once. Production always requires the emailed link.
  const autoVerify = process.env.NODE_ENV !== "production" && !process.env.EMAIL_API_KEY;
  const user = await prisma.user.create({
    data: { name, email, passwordHash: await hashPassword(password), role: "STUDENT", emailVerifiedAt: autoVerify ? new Date() : null },
  });
  if (autoVerify) return NextResponse.json({ message: "Account created. You can log in now." }, { status: 202 });

  const token = await issueToken(user.id, "EMAIL_VERIFICATION");
  const link = appUrl(`/api/auth/verify?token=${encodeURIComponent(token)}`);
  await sendEmail({
    to: email,
    subject: "Verify your CFRSI Learn account",
    text: `Welcome to CFRSI Learn. Verify your email within 24 hours:\n\n${link}`,
  });

  return NextResponse.json(GENERIC_OK, { status: 202 });
}
