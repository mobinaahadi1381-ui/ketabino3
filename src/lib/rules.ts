import { db } from "@/db";
import { systemSettings } from "@/db/schema";

// ---------------------------------------------------------------------------
// Library circulation rules — read live from the database
// ---------------------------------------------------------------------------

export type SystemConfig = {
  loanDays: number;
  dailyFine: number;
  maxActiveLoans: number;
  maxReservations: number;
  renewDays: number;
  renewLimit: number;
};

let cache: { value: SystemConfig; at: number } | null = null;

export async function getSystemConfig(): Promise<SystemConfig> {
  if (cache && Date.now() - cache.at < 30_000) return cache.value;
  const rows = await db.select().from(systemSettings);
  const get = (key: string, fallback: number) => {
    const r = rows.find((x) => x.key === key);
    const n = Number(r?.value);
    return Number.isFinite(n) && n > 0 ? n : fallback;
  };
  const value: SystemConfig = {
    loanDays: get("loan_days", 14),
    dailyFine: get("daily_fine", 5000),
    maxActiveLoans: get("max_active_loans", 3),
    maxReservations: get("max_reservations", 3),
    renewDays: get("renew_days", 7),
    renewLimit: get("renew_limit", 2),
  };
  cache = { value, at: Date.now() };
  return value;
}
