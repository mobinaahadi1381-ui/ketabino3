import { db } from "@/db";
import { users, userSettings, profiles, notifications } from "@/db/schema";
import { eq } from "drizzle-orm";
import {
  getSessionFromReq,
  hashPassword,
  isValidPassword,
  jsonErr,
  jsonOk,
  verifyPassword,
} from "@/lib/auth";

export const dynamic = "force-dynamic";

const NOTIFY_KEYS = [
  "notifyDueSoon",
  "notifyOverdue",
  "notifyReservation",
  "notifyBookAvailable",
  "notifyRecommendations",
] as const;

export async function PATCH(req: Request) {
  const session = await getSessionFromReq(req);
  if (!session) return jsonErr("ابتدا وارد حساب کاربری شوید.", 401);

  const body = await req.json().catch(() => null);
  if (!body) return jsonErr("درخواست نامعتبر است.");

  try {
    // -------- Password change
    if (body.newPassword) {
      const currentPassword = String(body.currentPassword ?? "");
      const newPassword = String(body.newPassword);
      const [user] = await db.select().from(users).where(eq(users.id, session.uid)).limit(1);
      if (!user || !verifyPassword(currentPassword, user.passwordHash))
        return jsonErr("رمز عبور فعلی نادرست است.");
      if (!isValidPassword(newPassword))
        return jsonErr("رمز عبور جدید باید حداقل ۸ کاراکتر و شامل حرف و عدد باشد.");
      await db
        .update(users)
        .set({ passwordHash: hashPassword(newPassword) })
        .where(eq(users.id, session.uid));
      await db.insert(notifications).values({
        userId: session.uid,
        type: "account",
        title: "رمز عبور تغییر کرد",
        message: "رمز عبور حساب شما با موفقیت به‌روزرسانی شد.",
      });
      return jsonOk({ message: "رمز عبور با موفقیت تغییر کرد." });
    }

    // -------- Profile fields (name, phone, avatar, bio)
    const profileFields: Record<string, unknown> = {};
    if (typeof body.firstName === "string") profileFields.firstName = String(body.firstName).trim();
    if (typeof body.lastName === "string") profileFields.lastName = String(body.lastName).trim();
    if (typeof body.phone === "string") profileFields.phone = String(body.phone).trim();
    if (typeof body.avatarUrl === "string") profileFields.avatarUrl = String(body.avatarUrl).trim();
    if (typeof body.bio === "string") profileFields.bio = String(body.bio).trim();

    if (Object.keys(profileFields).length) {
      const firstName = profileFields.firstName as string | undefined;
      const lastName = profileFields.lastName as string | undefined;
      if ((firstName !== undefined && firstName.length < 2) || (lastName !== undefined && lastName.length < 2)) {
        return jsonErr("نام و نام خانوادگی باید حداقل ۲ حرف باشند.");
      }
      await db
        .update(profiles)
        .set({ ...profileFields, updatedAt: new Date() })
        .where(eq(profiles.userId, session.uid));
    }

    // -------- Settings fields (theme + notification toggles)
    const settingsFields: Record<string, unknown> = {};
    if (body.theme === "light" || body.theme === "dark" || body.theme === "system") {
      settingsFields.theme = body.theme;
    }
    for (const key of NOTIFY_KEYS) {
      if (typeof body[key] === "boolean") settingsFields[key] = body[key];
    }

    if (Object.keys(settingsFields).length) {
      await db
        .update(userSettings)
        .set({ ...settingsFields, updatedAt: new Date() })
        .where(eq(userSettings.userId, session.uid));
    }

    return jsonOk({ message: "تنظیمات با موفقیت ذخیره شد." });
  } catch (e) {
    console.error("settings error:", e);
    return jsonErr("ارتباط با سامانه برقرار نشد. لطفاً دوباره تلاش کنید.", 500);
  }
}
