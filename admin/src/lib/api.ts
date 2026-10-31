// The admin's HTTP client: bearer tokens, one refresh-and-retry on a 401,
// and the API's error messages surfaced as ApiError.

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000';

/** Where the media relay serves live camera video (HLS). */
export const MEDIA_URL = process.env.NEXT_PUBLIC_MEDIA_URL ?? 'http://localhost:8888';

const REFRESH_KEY = 'hcs.admin.refreshToken';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

interface Session {
  accessToken: string;
  refreshToken: string;
}

type Listener = (signedIn: boolean) => void;

/**
 * Tokens live in memory; the refresh token also in sessionStorage, so a
 * reload keeps the admin signed in but closing the tab does not.
 */
class TokenKeeper {
  private access: string | null = null;
  private refreshing: Promise<boolean> | null = null;
  private listeners = new Set<Listener>();

  get accessToken(): string | null {
    return this.access;
  }

  get storedRefreshToken(): string | null {
    try {
      return sessionStorage.getItem(REFRESH_KEY);
    } catch {
      return null;
    }
  }

  take(session: Session): void {
    this.access = session.accessToken;
    try {
      sessionStorage.setItem(REFRESH_KEY, session.refreshToken);
    } catch {
      // Private mode: the session lasts as long as the page.
    }
    this.emit(true);
  }

  clear(): void {
    this.access = null;
    try {
      sessionStorage.removeItem(REFRESH_KEY);
    } catch {
      // Nothing stored.
    }
    this.emit(false);
  }

  /** Swaps the refresh token for new ones; concurrent callers share one call. */
  refresh(): Promise<boolean> {
    this.refreshing ??= this.doRefresh().finally(() => {
      this.refreshing = null;
    });
    return this.refreshing;
  }

  onChange(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private async doRefresh(): Promise<boolean> {
    const refreshToken = this.storedRefreshToken;
    if (!refreshToken) return false;
    const response = await fetch(`${API_URL}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });
    if (!response.ok) {
      this.clear();
      return false;
    }
    const body = await response.json();
    if (body.user?.role !== 'admin') {
      this.clear();
      return false;
    }
    this.take(body);
    return true;
  }

  private emit(signedIn: boolean): void {
    this.listeners.forEach((listener) => listener(signedIn));
  }
}

export const tokens = new TokenKeeper();

/**
 * Calls the API; [body] is sent as JSON, or as multipart when it is
 * FormData. Resolves to the parsed response.
 */
export async function api<T>(
  path: string,
  options: { method?: string; body?: unknown; retried?: boolean } = {},
): Promise<T> {
  const form = options.body instanceof FormData;
  const headers: Record<string, string> = {};
  if (options.body !== undefined && !form) headers['Content-Type'] = 'application/json';
  if (tokens.accessToken) headers.Authorization = `Bearer ${tokens.accessToken}`;

  const response = await fetch(`${API_URL}${path}`, {
    method: options.method ?? 'GET',
    headers,
    body:
      options.body === undefined
        ? undefined
        : form
          ? (options.body as FormData)
          : JSON.stringify(options.body),
  });

  if (response.status === 401 && !options.retried && (await tokens.refresh())) {
    return api<T>(path, { ...options, retried: true });
  }
  if (!response.ok) throw new ApiError(response.status, await messageOf(response));
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

async function messageOf(response: Response): Promise<string> {
  try {
    const body = await response.json();
    const message = Array.isArray(body.message) ? body.message.join('; ') : body.message;
    return message || response.statusText;
  } catch {
    return response.statusText || `Request failed (${response.status})`;
  }
}

export async function signIn(email: string, password: string): Promise<void> {
  const response = await fetch(`${API_URL}/auth/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  if (!response.ok) {
    throw new ApiError(
      response.status,
      response.status === 401
        ? 'That email and password do not match an admin account.'
        : await messageOf(response),
    );
  }
  tokens.take(await response.json());
}

export async function signOut(): Promise<void> {
  const refreshToken = tokens.storedRefreshToken;
  tokens.clear();
  if (refreshToken) {
    await fetch(`${API_URL}/auth/logout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    }).catch(() => undefined);
  }
}
