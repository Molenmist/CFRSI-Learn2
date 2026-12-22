import { getEmailProvider } from "@/lib/email/provider";

// Auth emails (verification, password reset) go through the same provider abstraction as notification emails.
// With no EMAIL_API_KEY/EMAIL_FROM the console provider is used, which is for development only.
export interface OutgoingEmail {
  to: string;
  subject: string;
  text: string;
}

export async function sendEmail(message: OutgoingEmail): Promise<void> {
  const provider = getEmailProvider();
  if (provider.name === "console" && process.env.NODE_ENV === "production") {
    throw new Error("No email provider is configured for production (set EMAIL_API_KEY and EMAIL_FROM). Email was not sent.");
  }
  const result = await provider.send(message);
  if (provider.name !== "console" && !result.sent) {
    throw new Error(`Email delivery failed (${result.detail ?? "unknown reason"}).`);
  }
}

export function appUrl(path: string): string {
  const base = process.env.AUTH_URL ?? "https://learn.cfrsi.in";
  return new URL(path, base).toString();
}
