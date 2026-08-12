"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { LogIn, UserPlus, KeyRound, ShieldCheck, Info } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/utils";
import { useAuth } from "@/components/providers";
import { Logo } from "@/components/site-header";
import { Button, Field, Input } from "@/components/ui";
import { toastError, toastSuccess } from "@/lib/api-client";
import { cn } from "@/lib/utils";

export default function AuthPage() {
  return (
    <Suspense>
      <AuthInner />
    </Suspense>
  );
}

type Tab = "login" | "register" | "forgot";

function AuthInner() {
  const params = useSearchParams();
  const router = useRouter();
  const { refresh } = useAuth();
  const tab = (params.get("tab") as Tab) || "login";
  const [busy, setBusy] = useState(false);

  // login state
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  // register state
  const [regFirstName, setRegFirstName] = useState("");
  const [regLastName, setRegLastName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regConfirm, setRegConfirm] = useState("");
  // forgot state
  const [forgotEmail, setForgotEmail] = useState("");
  const [resetCode, setResetCode] = useState("");
  const [demoCode, setDemoCode] = useState("");
  const [newPassword, setNewPassword] = useState("");

  function setTab(t: Tab) {
    router.replace(`/auth?tab=${t}`);
  }

  async function doLogin(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await apiFetch<{ message: string }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email: loginEmail, password: loginPassword }),
      });
      await refresh();
      toastSuccess(res.message);
      router.replace("/dashboard");
      router.refresh();
    } catch (e) {
      toastError("ورود ناموفق", e instanceof ApiError ? e.message : "خطایی رخ داد");
    } finally {
      setBusy(false);
    }
  }

  async function doRegister(e: React.FormEvent) {
    e.preventDefault();
    if (regPassword !== regConfirm) {
      toastError("خطا", "رمز عبور و تکرار آن یکسان نیستند.");
      return;
    }
    setBusy(true);
    try {
      const res = await apiFetch<{ message: string }>("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({
          firstName: regFirstName,
          lastName: regLastName,
          email: regEmail,
          password: regPassword,
        }),
      });
      await refresh();
      toastSuccess("ثبت‌نام موفق", res.message);
      router.replace("/dashboard");
      router.refresh();
    } catch (e) {
      toastError("ثبت‌نام ناموفق", e instanceof ApiError ? e.message : "خطایی رخ داد");
    } finally {
      setBusy(false);
    }
  }

  async function requestCode(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await apiFetch<{ code: string; message: string }>("/api/auth/forgot", {
        method: "POST",
        body: JSON.stringify({ email: forgotEmail }),
      });
      setDemoCode(res.code);
      toastSuccess("کد بازیابی ساخته شد", res.message);
    } catch (e) {
      toastError("خطا", e instanceof ApiError ? e.message : "خطایی رخ داد");
    } finally {
      setBusy(false);
    }
  }

  async function doReset(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await apiFetch<{ message: string }>("/api/auth/reset", {
        method: "POST",
        body: JSON.stringify({ email: forgotEmail, code: resetCode, password: newPassword }),
      });
      toastSuccess("بازیابی موفق", res.message);
      setTab("login");
    } catch (e) {
      toastError("بازیابی ناموفق", e instanceof ApiError ? e.message : "خطایی رخ داد");
    } finally {
      setBusy(false);
    }
  }

  const tabs: Array<{ key: Tab; label: string; icon: typeof LogIn }> = [
    { key: "login", label: "ورود", icon: LogIn },
    { key: "register", label: "ایجاد حساب", icon: UserPlus },
    { key: "forgot", label: "بازیابی رمز عبور", icon: KeyRound },
  ];

  return (
    <div className="mx-auto flex max-w-md flex-col px-4 py-14 sm:px-6">
      <div className="flex flex-col items-center">
        <Link href="/" aria-label="کتابینو">
          <Logo size="lg" />
        </Link>
        <h1 className="mt-6 text-2xl font-extrabold text-slate-900 dark:text-white">
          {tab === "login" ? "ورود به کتابینو" : tab === "register" ? "ایجاد حساب کاربری" : "بازیابی رمز عبور"}
        </h1>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
          {tab === "login"
            ? "با حساب کاربری خود وارد کتابخانه هوشمند شوید"
            : tab === "register"
              ? "در کمتر از یک دقیقه عضو کتابخانه شوید"
              : "رمز عبور خود را با کد بازیابی تغییر دهید"}
        </p>
      </div>

      <div className="mt-8 grid grid-cols-3 gap-1 rounded-2xl bg-slate-100 p-1 dark:bg-slate-800" role="tablist" aria-label="بخش‌های احراز هویت">
        {tabs.map((t) => (
          <button
            key={t.key}
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => setTab(t.key)}
            className={cn(
              "flex items-center justify-center gap-1.5 rounded-xl px-2 py-2.5 text-xs font-bold transition-colors sm:text-sm",
              tab === t.key
                ? "bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-white"
                : "text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
            )}
          >
            <t.icon className="h-4 w-4" aria-hidden />
            {t.label}
          </button>
        ))}
      </div>

      <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        {tab === "login" && (
          <form onSubmit={doLogin} className="space-y-4">
            <Field label="نشانی ایمیل">
              <Input type="email" dir="ltr" required value={loginEmail} onChange={(e) => setLoginEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" />
            </Field>
            <Field label="رمز عبور">
              <Input type="password" dir="ltr" required value={loginPassword} onChange={(e) => setLoginPassword(e.target.value)} placeholder="••••••••" autoComplete="current-password" />
            </Field>
            <div className="flex items-center justify-between">
              <button type="button" onClick={() => setTab("forgot")} className="text-xs text-slate-500 transition-colors hover:text-slate-900 dark:hover:text-white">
                رمز عبور را فراموش کرده‌اید؟
              </button>
            </div>
            <Button type="submit" className="w-full" loading={busy} icon={LogIn}>
              ورود به حساب
            </Button>
          </form>
        )}

        {tab === "register" && (
          <form onSubmit={doRegister} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <Field label="نام">
                <Input required value={regFirstName} onChange={(e) => setRegFirstName(e.target.value)} placeholder="مثلاً سارا" />
              </Field>
              <Field label="نام خانوادگی">
                <Input required value={regLastName} onChange={(e) => setRegLastName(e.target.value)} placeholder="مثلاً محمدی" />
              </Field>
            </div>
            <Field label="نشانی ایمیل">
              <Input type="email" dir="ltr" required value={regEmail} onChange={(e) => setRegEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" />
            </Field>
            <Field label="رمز عبور" hint="حداقل ۸ کاراکتر شامل حرف و عدد">
              <Input type="password" dir="ltr" required value={regPassword} onChange={(e) => setRegPassword(e.target.value)} placeholder="••••••••" autoComplete="new-password" />
            </Field>
            <Field label="تکرار رمز عبور">
              <Input type="password" dir="ltr" required value={regConfirm} onChange={(e) => setRegConfirm(e.target.value)} placeholder="••••••••" autoComplete="new-password" />
            </Field>
            <Button type="submit" className="w-full" loading={busy} icon={UserPlus}>
              ایجاد حساب کاربری
            </Button>
          </form>
        )}

        {tab === "forgot" && (
          <form onSubmit={demoCode ? doReset : requestCode} className="space-y-4">
            <Field label="نشانی ایمیل حساب">
              <Input type="email" dir="ltr" required value={forgotEmail} onChange={(e) => setForgotEmail(e.target.value)} placeholder="you@example.com" />
            </Field>
            {demoCode && (
              <>
                <div className="flex items-start gap-2.5 rounded-xl border border-sky-200 bg-sky-50 p-3.5 text-xs leading-6 text-sky-800 dark:border-sky-900 dark:bg-sky-950/40 dark:text-sky-200">
                  <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                  در نسخه نمایشی، کد بازیابی بدون ارسال ایمیل نمایش داده می‌شود: <b dir="ltr">{demoCode}</b>
                </div>
                <Field label="کد بازیابی">
                  <Input dir="ltr" required value={resetCode} onChange={(e) => setResetCode(e.target.value)} placeholder="کد ۶ رقمی" />
                </Field>
                <Field label="رمز عبور جدید" hint="حداقل ۸ کاراکتر شامل حرف و عدد">
                  <Input type="password" dir="ltr" required value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="••••••••" />
                </Field>
              </>
            )}
            <Button type="submit" className="w-full" loading={busy} icon={KeyRound}>
              {demoCode ? "تغییر رمز عبور" : "دریافت کد بازیابی"}
            </Button>
          </form>
        )}
      </div>

      <div className="mt-6 flex items-start gap-2.5 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs leading-6 text-slate-500 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden />
        <p>
          حساب‌های نمونه برای ارائه:
          <br />
          مدیر سامانه: <b dir="ltr">admin@ketabino.ir</b> — رمز: <b dir="ltr">Admin@1234</b>
          <br />
          کاربر نمونه: <b dir="ltr">demo@ketabino.ir</b> — رمز: <b dir="ltr">Demo@1234</b>
        </p>
      </div>
    </div>
  );
}
