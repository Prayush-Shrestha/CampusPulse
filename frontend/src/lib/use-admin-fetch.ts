'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { api, ApiError } from './api';
import type { PaginationMeta } from './types';

interface FetchState<T> {
  data: T | null;
  meta: PaginationMeta | null;
  loading: boolean;
  error: string | null;
  refresh: () => void;
}

export function useAdminFetch<T>(path: string | null): FetchState<T> {
  const [data, setData] = useState<T | null>(null);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [loading, setLoading] = useState(Boolean(path));
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const requestId = useRef(0);

  const refresh = useCallback(() => setVersion((value) => value + 1), []);

  useEffect(() => {
    if (!path) {
      setData(null);
      setMeta(null);
      setLoading(false);
      setError(null);
      return;
    }

    const currentRequest = requestId.current + 1;
    requestId.current = currentRequest;
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    api
      .get<T>(path, { signal: controller.signal })
      .then((result) => {
        if (requestId.current !== currentRequest) return;
        setData(result.data);
        setMeta(result.meta ?? null);
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted || requestId.current !== currentRequest) return;
        setError(cause instanceof ApiError ? cause.message : 'Unable to load data.');
      })
      .finally(() => {
        if (requestId.current === currentRequest) setLoading(false);
      });

    return () => controller.abort();
  }, [path, version]);

  return { data, meta, loading, error, refresh };
}
