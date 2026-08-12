"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { apiFetch, ApiError } from "./utils";

// ---------------------------------------------------------------------------
// Data fetching with a global invalidation bus (instant UI updates)
// ---------------------------------------------------------------------------

const INVALIDATE_EVENT = "ketabino:invalidate";

export function invalidate(prefix: string) {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(INVALIDATE_EVENT, { detail: prefix }));
  }
}

export function useData<T>(key: string, fetcher: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;
  const keyRef = useRef(key);
  keyRef.current = key;

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await fetcherRef.current();
      setData(result);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "خطایی رخ داد. لطفاً دوباره تلاش کنید.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const handler = (e: Event) => {
      const prefix = (e as CustomEvent<string>).detail;
      if (prefix === "*" || keyRef.current.startsWith(prefix) || prefix.startsWith(keyRef.current.split("?")[0])) {
        load();
      }
    };
    window.addEventListener(INVALIDATE_EVENT, handler);
    return () => window.removeEventListener(INVALIDATE_EVENT, handler);
  }, [load]);

  return { data, loading, error, refresh: load };
}

// ---------------------------------------------------------------------------
// Toast bus
// ---------------------------------------------------------------------------

export type ToastKind = "success" | "error" | "info";

export type ToastItem = {
  id: number;
  kind: ToastKind;
  title: string;
  message?: string;
};

let toastCounter = 0;

export function toast(kind: ToastKind, title: string, message?: string) {
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent<ToastItem>("ketabino:toast", {
        detail: { id: ++toastCounter, kind, title, message },
      })
    );
  }
}

export const toastSuccess = (title: string, message?: string) => toast("success", title, message);
export const toastError = (title: string, message?: string) => toast("error", title, message);
export const toastInfo = (title: string, message?: string) => toast("info", title, message);
