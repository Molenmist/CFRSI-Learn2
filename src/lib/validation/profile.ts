import { z } from "zod";

export const usernameSchema = z
  .string()
  .trim()
  .min(3, "Username must be at least 3 characters.")
  .max(30, "Username must be at most 30 characters.")
  .regex(/^[a-z0-9_]+$/, "Use lowercase letters, numbers, and underscores only.")
  .refine((v) => !/^\d+$/.test(v), "Username cannot be only numbers.");

export const profileSchema = z
  .object({
    name: z.string().trim().min(1, "Display name is required.").max(80),
    username: usernameSchema.optional().nullable(),
    bio: z.string().trim().max(500).optional().nullable(),
    skills: z
      .array(z.string().trim().min(1).max(40))
      .max(20, "You can add up to 20 skills.")
      .default([]),
    profileVisibility: z.enum(["PUBLIC", "PRIVATE"]),
  })
  .strict();

export const preferencesSchema = z
  .object({
    theme: z.enum(["LIGHT", "DARK", "SYSTEM"]),
  })
  .strict();

export const enrollmentSchema = z.object({ courseSlug: z.string().min(1).max(120) }).strict();

export const lessonProgressSchema = z
  .object({
    lessonId: z.string().min(1).max(64),
    completed: z.boolean(),
  })
  .strict();
