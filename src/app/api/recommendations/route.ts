import { getSessionFromReq, jsonErr, jsonOk } from "@/lib/auth";
import { buildRecommendations, popularRecommendations } from "@/lib/recommendations";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const session = await getSessionFromReq(req);
    const url = new URL(req.url);
    const limit = Math.min(20, Math.max(4, Number(url.searchParams.get("limit")) || 12));

    if (session) {
      const items = await buildRecommendations(session.uid, limit);
      return jsonOk({ items, personalized: true });
    }

    const items = await popularRecommendations(limit);
    return jsonOk({ items, personalized: false });
  } catch (e) {
    console.error("recommendations error:", e);
    return jsonErr("ارتباط با سامانه برقرار نشد. لطفاً دوباره تلاش کنید.", 500);
  }
}
