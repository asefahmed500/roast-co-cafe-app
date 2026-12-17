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
