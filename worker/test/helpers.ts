/** Small fetch helper shared by the Workers-runtime integration tests. */
export type ApiResult<T> = { status: number; data: T; headers: Headers };

export async function api<T>(
  path: string,
  init: RequestInit & { token?: string; posKey?: string } = {},
): Promise<ApiResult<T>> {
  const headers = new Headers(init.headers);
  if (init.token) headers.set("Authorization", `Bearer ${init.token}`);
  if (init.posKey) headers.set("X-POS-Key", init.posKey);
  if (init.body !== undefined) headers.set("Content-Type", "application/json");

  const { SELF } = await import("cloudflare:test");
  const response = await SELF.fetch(`https://api.test${path}`, { ...init, headers });
  const text = await response.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  return { status: response.status, data: data as T, headers: response.headers };
}

export async function signIn(email: string, password: string): Promise<string> {
  const result = await api<{ token: string }>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
  if (result.status !== 200) throw new Error(`Login failed for ${email}: ${JSON.stringify(result.data)}`);
  return result.data.token;
}

export const ACCOUNTS = {
  customer: { email: "maya@roastco.app", password: "Password123!" },
  staff: { email: "staff@roastco.app", password: "Password123!" },
  admin: { email: "admin@roastco.app", password: "Password123!" },
};

export const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

type ApiOptions = { headers?: Record<string, string> };

/**
 * A tiny fetch-context look-alike (status()/json()) over the SELF helper, so
 * specs can read like Playwright API tests while running inside workerd.
 */
export function apiClient() {
  const tokenOf = (options: ApiOptions = {}): string | undefined => {
    const header = options.headers?.Authorization ?? "";
    return header.startsWith("Bearer ") ? header.slice(7) : undefined;
  };
  const wrap = <T>(result: { status: number; data: T }) => ({
    status: () => result.status,
    json: async () => result.data,
  });

  return {
    get: async <T = unknown>(path: string, options: ApiOptions = {}) =>
      wrap(await api<T>(path, { token: tokenOf(options) })),
    post: async <T = unknown>(path: string, data?: unknown, options: ApiOptions = {}) =>
      wrap(
        await api<T>(path, {
          method: "POST",
          body: data === undefined ? undefined : JSON.stringify(data),
          token: tokenOf(options),
        }),
      ),
    patch: async <T = unknown>(path: string, data?: unknown, options: ApiOptions = {}) =>
      wrap(
        await api<T>(path, {
          method: "PATCH",
          body: data === undefined ? undefined : JSON.stringify(data),
          token: tokenOf(options),
        }),
      ),
  };
}

/** A fresh customer per test, so order limits never throttle a rerun. */
export async function registerCustomer(client: ReturnType<typeof apiClient>): Promise<string> {
  const response = await client.post<{ token: string }>("/api/auth/register", {
    name: "QA Runner",
    email: `qa-${Date.now()}-${Math.floor(Math.random() * 10_000)}@example.com`,
    password: "Password123!",
  });
  if (response.status() !== 201) throw new Error("Could not register a test customer");
  return (await response.json()).token;
}

export async function loginApi(
  client: ReturnType<typeof apiClient>,
  account: { email: string; password: string },
): Promise<string> {
  const response = await client.post<{ token: string }>("/api/auth/login", account);
  if (response.status() !== 200) throw new Error(`Login failed for ${account.email}`);
  return (await response.json()).token;
}
