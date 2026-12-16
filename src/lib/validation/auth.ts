Get-Content src/lib/validation/auth.ts
import { z } from "zod";

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .email("Enter a valid email address.");

// At least 10 characters with at least one letter and one digit. Length matters more than symbols.
export const passwordSchema = z
  .string()
  .min(10, "Password must be at least 10 characters.")
  .max(128, "Password must be at most 128 characters.")
  .refine((v) => /[A-Za-z]/.test(v) && /\d/.test(v), "Password must include a letter and a number.");

export const registerSchema = z
  .object({
    name: z.string().trim().min(1, "Name is required.").max(80),
    email: emailSchema,
    password: passwordSchema,
<<<<<<< HEAD
  });
 
=======
  })
  .strict();

>>>>>>> origin/main
export const loginSchema = z
  .object({
    email: emailSchema,
    password: z.string().min(1, "Password is required.").max(128),
<<<<<<< HEAD
  });
=======
  })
  .strict();
>>>>>>> origin/main

export const requestPasswordResetSchema = z.object({ email: emailSchema }).strict();

export const resetPasswordSchema = z
  .object({
    token: z.string().min(20).max(200),
    password: passwordSchema,
  })
  .strict();

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1).max(128),
    newPassword: passwordSchema,
  })
  .strict()
  .refine((d) => d.currentPassword !== d.newPassword, {
    message: "New password must be different from the current password.",
    path: ["newPassword"],
  });
