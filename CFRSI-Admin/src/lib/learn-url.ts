/** Address of the learner app (CFRSI Learn). Pages that live there are linked with this prefix. */
export const learnUrl = () => (process.env.LEARN_URL || "http://localhost:3000").replace(/\/+$/, "");

/** True for paths that exist in this admin app; anything else (a community thread, a course page) lives in the learner app. */
export const isAdminPath = (href: string) => /^\/(admin|instructor|notifications|projects\/review)(\/|\?|$)/.test(href);
