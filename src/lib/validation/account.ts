import { z } from "zod";
import { passwordSchema } from "@/lib/validation/auth";

export const deleteAccountSchema = z
  .object({
    password: z.string().min(1, "Password is required.").max(128),
    confirmation: z.literal("DELETE", { errorMap: () => ({ message: "Type DELETE to confirm." }) }),
  })
  .strict();

export { passwordSchema };
