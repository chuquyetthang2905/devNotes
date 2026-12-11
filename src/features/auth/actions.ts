"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { loginSchema, registerSchema, type LoginInput, type RegisterInput } from "./schema";
import { authService, requireSession } from "./service";

async function getClientIp(): Promise<string> {
  const headerStore = await headers();
  const forwarded = headerStore.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = headerStore.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "unknown";
}

export async function loginAction(input: LoginInput): Promise<ActionResult<{ username: string }>> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) {
    const firstError = parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ.";
    return fail(firstError);
  }

  const clientIp = await getClientIp();
  const result = await authService.login(parsed.data.username, parsed.data.password, clientIp);
  if (!result.ok) {
    return fail(result.error);
  }

  return ok({ username: result.username });
}

export async function registerAction(
  input: RegisterInput,
): Promise<ActionResult<{ username: string }>> {
  const parsed = registerSchema.safeParse(input);
  if (!parsed.success) {
    const firstError = parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ.";
    return fail(firstError);
  }

  const clientIp = await getClientIp();
  const result = await authService.register(parsed.data.username, parsed.data.password, clientIp);
  if (!result.ok) {
    return fail(result.error);
  }

  return ok({ username: result.username });
}

export async function logoutAction(): Promise<void> {
  await requireSession();
  await authService.logout();
  redirect("/login");
}
