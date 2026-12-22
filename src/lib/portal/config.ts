/**
 * CFRSI portal integration settings. Read at call time (never cached at import) so tests and deployments can change env.
 *  PORTAL_URL            the public CFRSI site (homepage, student login, admissions)      default https://cfrsi.in
 *  AUTH_URL              this Learn app's own public address                              default https://learn.cfrsi.in
 *  PORTAL_SSO_SECRET     shared HMAC secret, 32+ characters, identical in the portal and here
 *  PORTAL_RECHECK_SECONDS  how often a signed-in student is re-confirmed with the portal  default 600
 *  PORTAL_GRACE_SECONDS    how long the last confirmation is trusted if the portal is unreachable   default 3600
 *  LEARN_REQUIRE_ADMISSION  set to 1 to switch on PORTAL MODE (students may only enter through the CFRSI portal). Default: off,
 *                           which means ordinary user accounts: anyone can register and sign in on this app.
 *  ALLOW_LOCAL_REGISTRATION set to 0 to close self-service sign-up (user mode only); on by default
 */
export const DEFAULT_PORTAL_URL = "https://cfrsi.in";
export const DEFAULT_LEARN_URL = "https://learn.cfrsi.in";

const trimSlash = (s: string) => s.replace(/\/+$/, "");
const positiveInt = (raw: string | undefined, fallback: number) => {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : fallback;
};

export const portalUrl = () => trimSlash(process.env.PORTAL_URL || DEFAULT_PORTAL_URL);
export const learnUrl = () => trimSlash(process.env.AUTH_URL || DEFAULT_LEARN_URL);
export const portalLoginUrl = () => `${portalUrl()}/student/login?next=learn`;
export const portalRegisterUrl = () => `${portalUrl()}/register`;
export const portalDashboardUrl = () => `${portalUrl()}/student`;

/** The shared secret, or null if it is missing or too short. Null means portal sign-in is disabled (fail closed). */
export function ssoSecret(): string | null {
  const s = process.env.PORTAL_SSO_SECRET ?? "";
  return s.length >= 32 ? s : null;
}
export const recheckSeconds = () => positiveInt(process.env.PORTAL_RECHECK_SECONDS, 600);
export const graceSeconds = () => positiveInt(process.env.PORTAL_GRACE_SECONDS, 3600);

/** Portal mode is opt-in. By default CFRSI Learn uses its own user accounts (register, verify email, sign in). */
export function admissionRequired(): boolean {
  return process.env.LEARN_REQUIRE_ADMISSION === "1";
}
/** Self-service sign-up: on by default in user mode, never in portal mode (the portal decides who is admitted). */
export const localRegistrationAllowed = () => !admissionRequired() && process.env.ALLOW_LOCAL_REGISTRATION !== "0";

/** Portal program code -> the Learn course an admitted student is enrolled in. Titles come from the portal's own program text. */
export const COURSE_BY_BATCH: Record<string, { slug: string; title: string; description: string }> = {
  AI: { slug: "artificial-intelligence", title: "Artificial Intelligence (AI)", description: "Explore AI concepts and practical generative AI tools." },
  ML: { slug: "machine-learning", title: "Machine Learning (ML)", description: "Build foundations in the machine learning pathway." },
};
