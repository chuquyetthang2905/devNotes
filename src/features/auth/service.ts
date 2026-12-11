import { createHash, randomBytes, randomUUID } from "node:crypto";
import argon2 from "argon2";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { env } from "@/lib/env";
import { authRepository } from "./repository";
import {
  checkLoginRateLimit,
  clearLoginRateLimit,
  recordFailedLoginAttempt,
} from "./rate-limit";

export const SESSION_COOKIE_NAME = "devnotes_session";
const SESSION_DURATION_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const SESSION_RENEW_THRESHOLD_MS = 15 * 24 * 60 * 60 * 1000; // 15 days

export interface AuthSession {
  sessionId: string;
  userId: string;
  username: string;
}

export class UnauthorizedError extends Error {
  constructor(message = "Unauthorized") {
    super(message);
    this.name = "UnauthorizedError";
  }
}

export function hashSessionToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function generateSessionToken(): string {
  return randomBytes(32).toString("base64url");
}

function getCookieOptions(expiresAt: number) {
  return {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    expires: new Date(expiresAt),
  };
}

export async function getSession(): Promise<AuthSession | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) {
    return null;
  }

  const sessionId = hashSessionToken(rawToken);
  const found = authRepository.findSessionWithUser(sessionId);
  if (!found) {
    return null;
  }

  const now = Date.now();
  if (found.session.expiresAt <= now) {
    authRepository.deleteSession(sessionId);
    return null;
  }

  // Auto-renew if less than 15 days remaining
  if (found.session.expiresAt - now < SESSION_RENEW_THRESHOLD_MS) {
    const newExpiresAt = now + SESSION_DURATION_MS;
    authRepository.updateSessionExpiry(sessionId, newExpiresAt);
    try {
      cookieStore.set(SESSION_COOKIE_NAME, rawToken, getCookieOptions(newExpiresAt));
    } catch {
      // Cookie mutation is not allowed inside Server Components; DB expiry is already extended
      // and cookie will be refreshed on next Server Action / Route Handler.
    }
  }

  return {
    sessionId: found.session.id,
    userId: found.user.id,
    username: found.user.username,
  };
}

export async function requireSession(): Promise<AuthSession> {
  const session = await getSession();
  if (!session) {
    throw new UnauthorizedError("Phiên đăng nhập đã hết hạn hoặc không hợp lệ.");
  }
  return session;
}

export async function requirePageSession(): Promise<AuthSession> {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }
  return session;
}

export const authService = {
  async login(
    username: string,
    password: string,
    clientIp: string,
  ): Promise<{ ok: true; username: string } | { ok: false; error: string }> {
    const rateCheck = checkLoginRateLimit(clientIp);
    if (!rateCheck.allowed) {
      const minutes = Math.max(1, Math.ceil(rateCheck.retryAfterSec / 60));
      return {
        ok: false,
        error: `Bạn đã nhập sai quá nhiều lần. Vui lòng thử lại sau ${minutes} phút.`,
      };
    }

    const user = authRepository.findUserByUsername(username);
    if (!user) {
      recordFailedLoginAttempt(clientIp);
      return { ok: false, error: "Tên đăng nhập hoặc mật khẩu không đúng." };
    }

    let valid = false;
    try {
      valid = await argon2.verify(user.passwordHash, password);
    } catch {
      valid = false;
    }

    if (!valid) {
      recordFailedLoginAttempt(clientIp);
      return { ok: false, error: "Tên đăng nhập hoặc mật khẩu không đúng." };
    }

    clearLoginRateLimit(clientIp);

    const now = Date.now();
    authRepository.deleteExpiredSessions(now);

    const rawToken = generateSessionToken();
    const sessionId = hashSessionToken(rawToken);
    const expiresAt = now + SESSION_DURATION_MS;

    authRepository.createSession({
      id: sessionId,
      userId: user.id,
      expiresAt,
      createdAt: now,
    });

    const cookieStore = await cookies();
    cookieStore.set(SESSION_COOKIE_NAME, rawToken, getCookieOptions(expiresAt));

    return { ok: true, username: user.username };
  },

  async register(
    username: string,
    password: string,
    clientIp: string,
  ): Promise<{ ok: true; username: string } | { ok: false; error: string }> {
    const rateKey = `register:${clientIp}`;
    const rateCheck = checkLoginRateLimit(rateKey);
    if (!rateCheck.allowed) {
      const minutes = Math.max(1, Math.ceil(rateCheck.retryAfterSec / 60));
      return {
        ok: false,
        error: `Bạn thao tác quá nhiều lần. Vui lòng thử lại sau ${minutes} phút.`,
      };
    }

    const existing = authRepository.findUserByUsername(username);
    if (existing) {
      recordFailedLoginAttempt(rateKey);
      return { ok: false, error: "Tên đăng nhập này đã được sử dụng." };
    }

    const passwordHash = await argon2.hash(password, {
      type: argon2.argon2id,
      memoryCost: 65536,
      timeCost: 3,
      parallelism: 1,
    });

    const now = Date.now();
    const user = authRepository.createUser({
      id: randomUUID(),
      username,
      passwordHash,
      createdAt: now,
    });

    const rawToken = generateSessionToken();
    const sessionId = hashSessionToken(rawToken);
    const expiresAt = now + SESSION_DURATION_MS;

    authRepository.createSession({
      id: sessionId,
      userId: user.id,
      expiresAt,
      createdAt: now,
    });

    const cookieStore = await cookies();
    cookieStore.set(SESSION_COOKIE_NAME, rawToken, getCookieOptions(expiresAt));

    return { ok: true, username: user.username };
  },

  async logout(): Promise<void> {
    const cookieStore = await cookies();
    const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (rawToken) {
      const sessionId = hashSessionToken(rawToken);
      authRepository.deleteSession(sessionId);
    }
    cookieStore.delete(SESSION_COOKIE_NAME);
  },
};
