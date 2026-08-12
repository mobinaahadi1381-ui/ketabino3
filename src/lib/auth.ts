import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";

export const SESSION_COOKIE = "ketabino_session";

const secret = new TextEncoder().encode(
  process.env.AUTH_SECRET ?? "ketabino-dev-secret-key-1404"
);

export type SessionUser = {
  uid: string;
  role: "user" | "admin";
  email: string;
};

export async function createSessionToken(user: SessionUser): Promise<string> {
  return await new SignJWT({ role: user.role, email: user.email })
    .setSubject(user.uid)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(secret);
}

export async function verifyToken(token: string): Promise<SessionUser | null> {
  try {
    const { payload } = await jwtVerify(token, secret);
    if (!payload.sub) return null;
    return {
      uid: payload.sub,
      role: (payload.role as "user" | "admin") ?? "user",
      email: (payload.email as string) ?? "",
    };
  } catch {
    return null;
  }
}

/** Get the current session from cookies (server components / server actions). */
export async function getSession(): Promise<SessionUser | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return verifyToken(token);
}

/** Get the current session from a route-handler request. */
export async function getSessionFromReq(req: Request): Promise<SessionUser | null> {
  const token = req.headers
    .get("cookie")
    ?.split("; ")
    .find((c) => c.startsWith(`${SESSION_COOKIE}=`))
    ?.split("=")[1];
  if (!token) return null;
  return verifyToken(token);
}

/** Require an authenticated user in a route handler. Returns session or null. */
export async function requireUser(req: Request): Promise<SessionUser | null> {
  return getSessionFromReq(req);
}

/** Require an admin in a route handler. Returns session or null. */
export async function requireAdmin(req: Request): Promise<SessionUser | null> {
  const session = await getSessionFromReq(req);
  if (!session || session.role !== "admin") return null;
  return session;
}

/** Server-side guard for admin pages. */
export async function requireAdminPage(): Promise<SessionUser> {
  const session = await getSession();
  if (!session || session.role !== "admin") redirect("/auth?tab=login");
  return session;
}

export function hashPassword(plain: string): string {
  return bcrypt.hashSync(plain, 10);
}

export function verifyPassword(plain: string, hash: string): boolean {
  try {
    return bcrypt.compareSync(plain, hash);
  } catch {
    return false;
  }
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

export function isValidPassword(password: string): boolean {
  return password.length >= 8 && /[a-zA-Z]/.test(password) && /\d/.test(password);
}

export function jsonOk<T>(data: T, status = 200): Response {
  return Response.json(data, { status });
}

export function jsonErr(message: string, status = 400): Response {
  return Response.json({ error: message }, { status });
}
