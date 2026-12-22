export interface EmailMessage { to: string; subject: string; text: string }
export interface EmailProvider { readonly name: string; send(m: EmailMessage): Promise<{ sent: boolean; detail?: string }> }

/** Development fallback: prints the email. Used when no email key is configured. */
export class ConsoleEmailProvider implements EmailProvider {
  readonly name = "console";
  constructor(private readonly includeBody: boolean, private readonly out: (line: string) => void = (l) => console.log(l)) {}
  async send(m: EmailMessage) {
    this.out(`[email:dev] to=${m.to} subject=${JSON.stringify(m.subject)}${this.includeBody ? `\n${m.text}` : ""}`);
    return { sent: false, detail: "logged to console" };
  }
}

/** Resend (https://resend.com) over HTTPS. No SDK dependency. */
export class ResendEmailProvider implements EmailProvider {
  readonly name = "resend";
  constructor(private readonly apiKey: string, private readonly from: string, private readonly baseUrl = "https://api.resend.com") {}
  async send(m: EmailMessage) {
    try {
      const res = await fetch(`${this.baseUrl}/emails`, {
        method: "POST",
        headers: { Authorization: `Bearer ${this.apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from: this.from, to: [m.to], subject: m.subject, text: m.text }),
      });
      return res.ok ? { sent: true } : { sent: false, detail: `provider returned ${res.status}` };
    } catch {
      return { sent: false, detail: "provider unreachable" };
    }
  }
}

export function getEmailProvider(env: Record<string, string | undefined> = process.env): EmailProvider {
  const key = env.EMAIL_API_KEY?.trim();
  const from = env.EMAIL_FROM?.trim();
  if ((env.EMAIL_PROVIDER || "resend") === "resend" && key && from) return new ResendEmailProvider(key, from, env.EMAIL_API_BASE || undefined);
  // Without a key, only development prints message bodies. In production only the metadata is logged.
  return new ConsoleEmailProvider(env.NODE_ENV !== "production");
}
