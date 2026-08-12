"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { CheckCircle2, AlertCircle, Info, X, BookOpen } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/utils";
import { toast as toastPush, type ToastItem } from "@/lib/api-client";
import { cn } from "@/lib/utils";

// ---------------------------------------------------------------------------
// Auth context
// ---------------------------------------------------------------------------

export type AuthUser = {
  id: string;
  email: string;
  role: "user" | "admin";
  firstName: string;
  lastName: string;
  phone: string | null;
  avatarUrl: string | null;
  bio: string | null;
  settings: {
    theme: string;
    notifyDueSoon: boolean;
    notifyOverdue: boolean;
    notifyReservation: boolean;
    notifyBookAvailable: boolean;
    notifyRecommendations: boolean;
  };
};

type AuthContextValue = {
  user: AuthUser | null;
  loading: boolean;
  refresh: () => Promise<void>;
  logout: () => Promise<void>;
  setUser: (u: AuthUser | null) => void;
};

const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: true,
  refresh: async () => {},
  logout: async () => {},
  setUser: () => {},
});

export function useAuth() {
  return useContext(AuthContext);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const data = await apiFetch<{ user: AuthUser | null }>("/api/user/me");
      setUser(data.user);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const logout = useCallback(async () => {
    try {
      await apiFetch("/api/auth/logout", { method: "POST" });
    } catch {
      // ignore
    }
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, refresh, logout, setUser }}>
      {children}
    </AuthContext.Provider>
  );
}

// ---------------------------------------------------------------------------
// Theme context
// ---------------------------------------------------------------------------

type Theme = "light" | "dark" | "system";
type ThemeContextValue = {
  theme: Theme;
  resolved: "light" | "dark";
  setTheme: (t: Theme) => void;
};

const ThemeContext = createContext<ThemeContextValue>({
  theme: "system",
  resolved: "light",
  setTheme: () => {},
});

export function useTheme() {
  return useContext(ThemeContext);
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [theme, setThemeState] = useState<Theme>("system");
  const [resolved, setResolved] = useState<"light" | "dark">("light");
  const initialized = useRef(false);

  // initialize from localStorage once
  useEffect(() => {
    const stored = window.localStorage.getItem("ketabino-theme") as Theme | null;
    if (stored === "light" || stored === "dark" || stored === "system") {
      setThemeState(stored);
    }
    initialized.current = true;
  }, []);

  // prefer user DB setting once available
  useEffect(() => {
    if (user?.settings?.theme) {
      const t = user.settings.theme as Theme;
      setThemeState(t);
      window.localStorage.setItem("ketabino-theme", t);
    }
  }, [user]);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const isDark = theme === "dark" || (theme === "system" && mq.matches);
      setResolved(isDark ? "dark" : "light");
      document.documentElement.classList.toggle("dark", isDark);
      document.documentElement.style.colorScheme = isDark ? "dark" : "light";
    };
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [theme]);

  const setTheme = useCallback(
    (t: Theme) => {
      setThemeState(t);
      window.localStorage.setItem("ketabino-theme", t);
      // persist to DB when logged in (fire & forget)
      if (user) {
        apiFetch("/api/user/settings", {
          method: "PATCH",
          body: JSON.stringify({ theme: t }),
        }).catch(() => {});
      }
    },
    [user]
  );

  return <ThemeContext.Provider value={{ theme, resolved, setTheme }}>{children}</ThemeContext.Provider>;
}

// ---------------------------------------------------------------------------
// Toast host
// ---------------------------------------------------------------------------

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  useEffect(() => {
    const handler = (e: Event) => {
      const item = (e as CustomEvent<ToastItem>).detail;
      setItems((prev) => [...prev, item]);
      window.setTimeout(() => {
        setItems((prev) => prev.filter((t) => t.id !== item.id));
      }, 4500);
    };
    window.addEventListener("ketabino:toast", handler);
    return () => window.removeEventListener("ketabino:toast", handler);
  }, []);

  return (
    <>
      {children}
      <div
        aria-live="polite"
        className="fixed bottom-6 left-1/2 z-[100] flex w-full max-w-sm -translate-x-1/2 flex-col gap-2 px-4 sm:left-6 sm:translate-x-0 sm:px-0"
      >
        {items.map((t) => (
          <div
            key={t.id}
            role="status"
            className={cn(
              "flex items-start gap-3 rounded-xl border p-4 shadow-lg backdrop-blur transition-all",
              "bg-white/95 dark:bg-slate-900/95",
              t.kind === "success" && "border-emerald-200 dark:border-emerald-800",
              t.kind === "error" && "border-red-200 dark:border-red-800",
              t.kind === "info" && "border-sky-200 dark:border-sky-800"
            )}
          >
            {t.kind === "success" && <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden />}
            {t.kind === "error" && <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600 dark:text-red-400" aria-hidden />}
            {t.kind === "info" && <Info className="mt-0.5 h-5 w-5 shrink-0 text-sky-600 dark:text-sky-400" aria-hidden />}
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{t.title}</p>
              {t.message && <p className="mt-0.5 text-xs leading-5 text-slate-600 dark:text-slate-400">{t.message}</p>}
            </div>
            <button
              onClick={() => setItems((prev) => prev.filter((x) => x.id !== t.id))}
              className="rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
              aria-label="بستن اعلان"
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
          </div>
        ))}
      </div>
    </>
  );
}

export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <AuthProvider>
      <ThemeProvider>
        <ToastProvider>{children}</ToastProvider>
      </ThemeProvider>
    </AuthProvider>
  );
}

// Small export used by empty states
export { toastPush as _toast, BookOpen as _BookOpenIcon };
