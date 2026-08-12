import { getSystemConfig } from "@/lib/rules";
import { jsonErr, jsonOk } from "@/lib/auth";

export const dynamic = "force-dynamic";

/**
 * Public library rules — values are read live from the system_settings table.
 */
export async function GET() {
  try {
    const config = await getSystemConfig();
    return jsonOk({
      config: {
        loanDays: config.loanDays,
        dailyFine: config.dailyFine,
        maxActiveLoans: config.maxActiveLoans,
        maxReservations: config.maxReservations,
        renewDays: config.renewDays,
        renewLimit: config.renewLimit,
      },
    });
  } catch (e) {
    console.error("rules error:", e);
    return jsonErr("ارتباط با سامانه برقرار نشد. لطفاً دوباره تلاش کنید.", 500);
  }
}
