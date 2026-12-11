import { redirect } from "next/navigation";
import { getSession } from "@/features/auth/service";
import { LoginForm } from "@/features/auth/components/login-form";

export default async function LoginPage() {
  const session = await getSession();
  if (session) {
    redirect("/");
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-4">
      <LoginForm />
    </main>
  );
}
