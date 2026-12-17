/** API errors carry an HTTP status, a stable code and optional field issues. */

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly issues?: Array<{ path: string; message: string }>,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export const errors = {
  badRequest: (message: string, issues?: Array<{ path: string; message: string }>) =>
    new ApiError(400, "BAD_REQUEST", message, issues),
  unauthorized: (message = "Sign in to continue") => new ApiError(401, "UNAUTHORIZED", message),
  forbidden: (message = "You do not have access to this") => new ApiError(403, "FORBIDDEN", message),
  notFound: (message = "Not found") => new ApiError(404, "NOT_FOUND", message),
  conflict: (message: string) => new ApiError(409, "CONFLICT", message),
  tooMany: () => new ApiError(429, "RATE_LIMITED", "Too many attempts. Please try again later."),
};

type Parseable<T> = {
  safeParse: (value: unknown) =>
    | { success: true; data: T }
    | { success: false; error: { issues: Array<{ path: PropertyKey[]; message: string }> } };
};

/** Validate a body, turning Zod issues into a field-mapped 400. */
export function parseOrThrow<T>(schema: Parseable<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw errors.badRequest(
      "Please check the highlighted fields",
      result.error.issues.map((issue) => ({
        path: issue.path.map(String).join("."),
        message: issue.message,
      })),
    );
  }
  return result.data;
}
