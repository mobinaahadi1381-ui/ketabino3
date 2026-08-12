import { db } from "@/db";
import { users, profiles, userSettings, notifications } from "@/db/schema";
import { eq } from "drizzle-orm";
import {
  createSessionToken,
  getSessionFromReq,
  hashPassword,
  isValidEmail,
  isValidPassword,
  jsonErr,
  jsonOk,
  SESSION_COOKIE,
  verifyPassword,
} from "@/lib/auth";

export const dynamic = "force-dynamic";

function userPayload(u: { id: string; email: string; role: "user" | "admin" }) {
  return {
    id: u.id,
    email: u.email,
    role: u.role,
  };
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ action: string }> }
) {
  const { action } = await params;

  try {
    // ------------------------------------------------ register
    if (action === "register") {
      const body = await req.json().catch(() => null);
      const firstName = String(body?.firstName ?? "").trim();
      const lastName = String(body?.lastName ?? "").trim();
      const email = String(body?.email ?? "").trim().toLowerCase();
      const password = String(body?.password ?? "");

      if (firstName.length < 2) return jsonErr("نام را به درستی وارد کنید.");
      if (lastName.length < 2) return jsonErr("نام خانوادگی را به درستی وارد کنید.");
      if (!isValidEmail(email)) return jsonErr("نشانی ایمیل معتبر نیست.");
      if (!isValidPassword(password))
        return jsonErr("رمز عبور باید حداقل ۸ کاراکتر و شامل حرف و عدد باشد.");

      const existing = await db.select().from(users).where(eq(users.email, email)).limit(1);
      if (existing.length) return jsonErr("این ایمیل قبلاً ثبت شده است. وارد حساب خود شوید.");

      const [user] = await db
        .insert(users)
        .values({ email, passwordHash: hashPassword(password), role: "user" })
        .returning({ id: users.id, email: users.email, role: users.role });

      await db.insert(profiles).values({
        userId: user.id,
        firstName,
        lastName,
      });
      await db.insert(userSettings).values({ userId: user.id });
      await db.insert(notifications).values({
        userId: user.id,
        type: "welcome",
        title: "به کتابینو خوش آمدید",
        message: `حساب کاربری ${firstName} با موفقیت ساخته شد. از امکانات کتابخانه هوشمند لذت ببرید.`,
      });

      const token = await createSessionToken({ uid: user.id, role: user.role, email: user.email });
      const res = jsonOk({ user: userPayload(user), message: "حساب کاربری شما با موفقیت ساخته شد." });
      res.headers.set(
        "Set-Cookie",
        `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${60 * 60 * 24 * 7}`
      );
      return res;
    }

    // ------------------------------------------------ login
    if (action === "login") {
      const body = await req.json().catch(() => null);
      const email = String(body?.email ?? "").trim().toLowerCase();
      const password = String(body?.password ?? "");

      if (!isValidEmail(email) || !password) return jsonErr("ایمیل و رمز عبور را وارد کنید.");

      const rows = await db.select().from(users).where(eq(users.email, email)).limit(1);
      const user = rows[0];
      if (!user || !verifyPassword(password, user.passwordHash))
        return jsonErr("ایمیل یا رمز عبور نادرست است.", 401);

      if (user.status === "suspended")
        return jsonErr("حساب کاربری شما غیرفعال شده است. با کتابخانه تماس بگیرید.", 403);

      await db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, user.id));

      const token = await createSessionToken({ uid: user.id, role: user.role, email: user.email });
      const res = jsonOk({ user: userPayload(user), message: "ورود با موفقیت انجام شد." });
      res.headers.set(
        "Set-Cookie",
        `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${60 * 60 * 24 * 7}`
      );
      return res;
    }

    // ------------------------------------------------ logout
    if (action === "logout") {
      const res = jsonOk({ ok: true });
      res.headers.set(
        "Set-Cookie",
        `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`
      );
      return res;
    }

    // ------------------------------------------------ forgot (request code)
    if (action === "forgot") {
      const body = await req.json().catch(() => null);
      const email = String(body?.email ?? "").trim().toLowerCase();
      if (!isValidEmail(email)) return jsonErr("نشانی ایمیل معتبر نیست.");

      const rows = await db.select().from(users).where(eq(users.email, email)).limit(1);
      if (!rows.length)
        return jsonErr("حسابی با این ایمیل یافت نشد.", 404);

      const code = String(Math.floor(100000 + Math.random() * 900000));
      await db
        .update(users)
        .set({ resetCode: code, resetCodeExpires: new Date(Date.now() + 15 * 60 * 1000) })
        .where(eq(users.id, rows[0].id));

      // Demo mode: the code is returned so the user can proceed without an email server.
      return jsonOk({
        code,
        message: "کد بازیابی ساخته شد. (در نسخه نمایشی، کد مستقیماً نمایش داده می‌شود)",
      });
    }

    // ------------------------------------------------ reset password
    if (action === "reset") {
      const body = await req.json().catch(() => null);
      const email = String(body?.email ?? "").trim().toLowerCase();
      const code = String(body?.code ?? "").trim();
      const newPassword = String(body?.password ?? "");

      if (!isValidPassword(newPassword))
        return jsonErr("رمز عبور جدید باید حداقل ۸ کاراکتر و شامل حرف و عدد باشد.");

      const rows = await db.select().from(users).where(eq(users.email, email)).limit(1);
      const user = rows[0];
      if (!user) return jsonErr("حسابی با این ایمیل یافت نشد.", 404);
      if (!user.resetCode || user.resetCode !== code) return jsonErr("کد بازیابی نادرست است.");
      if (!user.resetCodeExpires || user.resetCodeExpires < new Date())
        return jsonErr("کد بازیابی منقضی شده است. دوباره درخواست دهید.");

      await db
        .update(users)
        .set({ passwordHash: hashPassword(newPassword), resetCode: null, resetCodeExpires: null })
        .where(eq(users.id, user.id));

      return jsonOk({ message: "رمز عبور با موفقیت تغییر کرد. اکنون می‌توانید وارد شوید." });
    }

    return jsonErr("عملیات نامعتبر است.", 404);
  } catch (e) {
    console.error("auth error:", e);
    return jsonErr("ارتباط با سامانه برقرار نشد. لطفاً دوباره تلاش کنید.", 500);
  }
}

// Re-export for potential GET usage (session check)
export async function GET() {
  const session = await getSessionFromReq(new Request("http://localhost"));
  return jsonOk({ session });
}
