import { apiError } from "@/lib/http";

/** Thrown by service functions; route handlers translate it into the standard error response. */
export class ServiceError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "ServiceError";
  }
}

export function toErrorResponse(e: unknown) {
  if (e instanceof ServiceError) return apiError(e.status, e.code, e.message);
  console.error("Unhandled error in route:", e instanceof Error ? e.message : "unknown");
  return apiError(500, "INTERNAL_ERROR", "Something went wrong. Please try again.");
}
