import { AuthForm } from "@/components/auth-form";
import { normalizeLocale } from "@/lib/i18n";
import { cookies } from "next/headers";
import { Suspense } from "react";

export default async function ForgotPasswordPage() {
  const cookieStore = await cookies();
  const locale = normalizeLocale(cookieStore.get("tapwash.locale")?.value);

  return (
    <Suspense>
      <AuthForm mode="forgot-password" locale={locale} />
    </Suspense>
  );
}
