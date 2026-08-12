import { db } from "@/db";
import { users, profiles, userSettings } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getSessionFromReq, jsonOk } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const session = await getSessionFromReq(req);
  if (!session) return jsonOk({ user: null });

  const [user] = await db.select().from(users).where(eq(users.id, session.uid)).limit(1);
  if (!user || user.status === "suspended") return jsonOk({ user: null });

  const [profile] = await db.select().from(profiles).where(eq(profiles.userId, user.id)).limit(1);
  const [settings] = await db.select().from(userSettings).where(eq(userSettings.userId, user.id)).limit(1);

  return jsonOk({
    user: {
      id: user.id,
      email: user.email,
      role: user.role,
      firstName: profile?.firstName ?? "",
      lastName: profile?.lastName ?? "",
      phone: profile?.phone ?? null,
      avatarUrl: profile?.avatarUrl ?? null,
      bio: profile?.bio ?? null,
      settings: {
        theme: settings?.theme ?? "system",
        notifyDueSoon: settings?.notifyDueSoon ?? true,
        notifyOverdue: settings?.notifyOverdue ?? true,
        notifyReservation: settings?.notifyReservation ?? true,
        notifyBookAvailable: settings?.notifyBookAvailable ?? true,
        notifyRecommendations: settings?.notifyRecommendations ?? true,
      },
    },
  });
}
