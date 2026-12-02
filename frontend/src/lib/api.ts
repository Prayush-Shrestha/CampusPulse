import type { ApiEnvelope, PaginationMeta } from './types';

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:5000/api/v1';

export class ApiError extends Error {
  readonly status: number;
  readonly details: unknown[];

  constructor(message: string, status = 0, details: unknown[] = []) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

interface RequestOptions extends RequestInit {
  skipRefresh?: boolean;
}

interface ApiResult<T> {
  data: T;
  meta?: PaginationMeta;
  message: string;
}

let refreshPromise: Promise<boolean> | null = null;

const refreshSession = async (): Promise<boolean> => {
  if (!refreshPromise) {
    refreshPromise = fetch(`${API_BASE_URL}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
    })
      .then((response) => response.ok)
      .catch(() => false)
      .finally(() => {
        refreshPromise = null;
      });
  }

  return refreshPromise;
};

const parseResponse = async <T>(response: Response): Promise<ApiResult<T>> => {
  const contentType = response.headers.get('content-type') ?? '';
  const payload = contentType.includes('application/json')
    ? ((await response.json()) as ApiEnvelope<T>)
    : null;

  if (!response.ok) {
    throw new ApiError(
      payload?.message ?? `Request failed with status ${response.status}`,
      response.status,
      payload ? (payload as { errors?: unknown[] }).errors ?? [] : [],
    );
  }

  if (!payload) {
    throw new ApiError('The server returned an unexpected response.', response.status);
  }

  return {
    data: payload.data,
    meta: payload.meta,
    message: payload.message,
  };
};

const execute = async <T>(
  path: string,
  options: RequestOptions = {},
): Promise<ApiResult<T>> => {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    credentials: 'include',
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
  });

  if (
    response.status === 401 &&
    !options.skipRefresh &&
    !path.startsWith('/auth/login')
  ) {
    const refreshed = await refreshSession();
    if (refreshed) {
      const retry = await fetch(`${API_BASE_URL}${path}`, {
        ...options,
        credentials: 'include',
        headers: {
          ...(options.body ? { 'Content-Type': 'application/json' } : {}),
          ...options.headers,
        },
      });
      return parseResponse<T>(retry);
    }
  }

  return parseResponse<T>(response);
};

export const api = {
  get: <T>(path: string, options?: RequestOptions) =>
    execute<T>(path, { ...options, method: 'GET' }),

  post: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    execute<T>(path, {
      ...options,
      method: 'POST',
      body: body === undefined ? undefined : JSON.stringify(body),
    }),

  patch: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    execute<T>(path, {
      ...options,
      method: 'PATCH',
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    }),

  delete: <T>(path: string, options?: RequestOptions) =>
    execute<T>(path, { ...options, method: 'DELETE' }),

  upload: async <T>(path: string, file: File): Promise<ApiResult<T>> => {
    const body = new FormData();
    body.append('file', file);

    const request = () =>
      fetch(`${API_BASE_URL}${path}`, {
        method: 'POST',
        credentials: 'include',
        body,
      });

    let response = await request();

    if (response.status === 401 && (await refreshSession())) {
      response = await request();
    }

    return parseResponse<T>(response);
  },

  download: async (path: string): Promise<Blob> => {
    const request = () =>
      fetch(`${API_BASE_URL}${path}`, {
        credentials: 'include',
        method: 'GET',
      });

    let response = await request();

    if (response.status === 401 && (await refreshSession())) {
      response = await request();
    }

    if (!response.ok) {
      throw new ApiError('The report could not be downloaded.', response.status);
    }

    return response.blob();
  },
};

export const buildQuery = (
  values: Record<string, string | number | boolean | undefined | null>,
): string => {
  const params = new URLSearchParams();

  for (const [key, value] of Object.entries(values)) {
    if (value !== undefined && value !== null && value !== '') {
      params.set(key, String(value));
    }
  }

  const query = params.toString();
  return query ? `?${query}` : '';
};
