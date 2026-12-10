"use client";

import { Button } from "@/components/ui/button";
import { FlaticonIcon } from "@/components/ui/flaticon-icon";
import { Field, Input } from "@/components/ui/input";
import { getAuthDictionary } from "@/lib/i18n";
import { notify } from "@/lib/notify";
import { roleToPath } from "@/lib/roles";
import { createClient } from "@/lib/supabase/client";
import type { SupportedLanguage, UserRole } from "@/types/domain";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import brandAsset from "../../Logo/Asset 16@300x.png";

type Mode = "signin" | "signup" | "forgot-password" | "reset-password";

const USERNAME_PATTERN = /^[a-z0-9._]{3,24}$/;

function PasswordInput({
  value,
  onChange,
  placeholder,
  autoComplete,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  autoComplete: string;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <Input
        required
        minLength={8}
        type={visible ? "text" : "password"}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        autoComplete={autoComplete}
        className="h-12 pr-12"
      />
      <button
        type="button"
        className="tw-focus absolute right-2 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-ink-400 hover:text-primary-600"
        onClick={() => setVisible((current) => !current)}
        aria-label={visible ? "Hide password" : "Show password"}
      >
        <FlaticonIcon name={visible ? "eye-crossed" : "eye"} className="text-lg" />
      </button>
    </div>
  );
}

export function AuthForm({ mode, locale }: { mode: Mode; locale: SupportedLanguage }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const dictionary = getAuthDictionary(locale);

  const [identifier, setIdentifier] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [firstName, setFirstName] = useState("");
  const [surname, setSurname] = useState("");
  const [username, setUsername] = useState("");
  const [loading, setLoading] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const [error, setError] = useState<string | null>(searchParams.get("error"));

  async function goToHome() {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user?.id ?? "")
      .maybeSingle<{ role: UserRole }>();
    router.replace(profile ? roleToPath(profile.role) : "/customer");
    router.refresh();
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const supabase = createClient();

      if (mode === "signin") {
        let loginEmail = identifier.trim();
        if (!loginEmail.includes("@")) {
          const { data: resolved } = await supabase.rpc("resolve_login_email", { p_identifier: loginEmail });
          if (!resolved) throw new Error("We couldn't find an account with that username.");
          loginEmail = String(resolved);
        }

        const { error: signInError } = await supabase.auth.signInWithPassword({ email: loginEmail, password });
        if (signInError) {
          throw new Error(signInError.message === "Invalid login credentials" ? "Wrong email/username or password." : signInError.message);
        }
        notify.success("Welcome back");
        await goToHome();
        return;
      }

      if (mode === "signup") {
        const cleanUsername = username.trim().toLowerCase();
        if (!USERNAME_PATTERN.test(cleanUsername)) {
          throw new Error("Username must be 3–24 characters: letters, numbers, dots or underscores.");
        }
        if (password !== confirmPassword) throw new Error("Passwords do not match.");

        const { data, error: signUpError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback?next=/customer/onboarding/location`,
            // Role is NOT sent: the database makes every new account a customer.
            data: {
              first_name: firstName.trim(),
              surname: surname.trim(),
              full_name: `${firstName.trim()} ${surname.trim()}`.trim(),
              username: cleanUsername,
            },
          },
        });
        if (signUpError) {
          throw new Error(
            /duplicate|unique/i.test(signUpError.message) ? "That username or email is already taken." : signUpError.message,
          );
        }

        if (data.session) {
          notify.success("Account created. Welcome to TapWash!");
          router.replace("/customer/onboarding/location");
          router.refresh();
        } else {
          notify.success("Check your email to confirm your account.");
          router.replace("/login?confirm=1");
        }
        return;
      }

      if (mode === "forgot-password") {
        const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
        });
        if (resetError) throw resetError;
        setResetSent(true);
        return;
      }

      if (mode === "reset-password") {
        if (password !== confirmPassword) throw new Error("Passwords do not match.");
        const { error: updateError } = await supabase.auth.updateUser({ password });
        if (updateError) throw updateError;
        notify.success("Password updated");
        await goToHome();
      }
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "Something went wrong. Please try again.";
      setError(message);
    } finally {
      setLoading(false);
    }
  }

  const heading = {
    signin: dictionary.headingSignIn,
    signup: dictionary.headingSignUp,
    "forgot-password": dictionary.headingForgotPassword,
    "reset-password": "Choose a new password",
  }[mode];
  const subheading = {
    signin: dictionary.signInSubheading,
    signup: dictionary.signUpSubheading,
    "forgot-password": dictionary.forgotSubheading,
    "reset-password": "Use at least 8 characters.",
  }[mode];
  const cta = {
    signin: dictionary.signInCta,
    signup: dictionary.signUpCta,
    "forgot-password": dictionary.forgotCta,
    "reset-password": "Save password",
  }[mode];

  return (
    <main className="relative mx-auto flex min-h-dvh w-full max-w-[440px] flex-col overflow-hidden bg-[radial-gradient(120%_70%_at_50%_0%,#d9edff_0%,#eef7ff_45%,#f6f9fc_100%)] px-6">
      <div className="flex items-center justify-center pb-2 pt-10">
        <Image src={brandAsset} alt="TapWash" priority className="h-auto w-[180px]" />
      </div>

      <div className="flex flex-1 flex-col justify-center py-6">
        <div className="rounded-[1.75rem] border border-white bg-white/90 p-6 shadow-[0_20px_50px_rgba(22,112,196,0.14)] backdrop-blur">
          <h1 className="font-display text-[1.75rem] font-bold leading-tight text-ink-900">{heading}</h1>
          <p className="mt-1 text-sm text-ink-500">{subheading}</p>

          {searchParams.get("confirm") === "1" && mode === "signin" ? (
            <p className="mt-4 rounded-xl bg-success-50 px-3 py-2 text-xs font-semibold text-success-700" role="status">
              Account created. Confirm your email, then sign in.
            </p>
          ) : null}

          {error ? (
            <p className="mt-4 rounded-xl bg-danger-50 px-3 py-2 text-xs font-semibold text-danger-700" role="alert">
              {error}
            </p>
          ) : null}

          {resetSent ? (
            <div className="mt-5 rounded-2xl bg-primary-50 p-4 text-sm text-primary-800" role="status">
              <p className="font-bold">Check your inbox</p>
              <p className="mt-1 text-xs">If an account exists for {email}, a reset link is on its way.</p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-5 space-y-3">
              {mode === "signup" ? (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="First name">
                      <Input required value={firstName} onChange={(e) => setFirstName(e.target.value)} autoComplete="given-name" className="h-12" />
                    </Field>
                    <Field label="Surname">
                      <Input required value={surname} onChange={(e) => setSurname(e.target.value)} autoComplete="family-name" className="h-12" />
                    </Field>
                  </div>
                  <Field label="Username" hint="Use it to sign in instead of your email.">
                    <Input
                      required
                      value={username}
                      onChange={(e) => setUsername(e.target.value.toLowerCase())}
                      autoComplete="username"
                      placeholder="e.g. juan.dc"
                      className="h-12"
                    />
                  </Field>
                </>
              ) : null}

              {mode === "signin" ? (
                <Field label="Email or username">
                  <Input
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    autoComplete="username"
                    className="h-12"
                  />
                </Field>
              ) : null}

              {mode === "signup" || mode === "forgot-password" ? (
                <Field label="Email address">
                  <Input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" className="h-12" />
                </Field>
              ) : null}

              {mode !== "forgot-password" ? (
                <Field label={mode === "reset-password" ? "New password" : "Password"}>
                  <PasswordInput
                    value={password}
                    onChange={setPassword}
                    placeholder="At least 8 characters"
                    autoComplete={mode === "signin" ? "current-password" : "new-password"}
                  />
                </Field>
              ) : null}

              {mode === "signup" || mode === "reset-password" ? (
                <Field label="Confirm password">
                  <PasswordInput value={confirmPassword} onChange={setConfirmPassword} placeholder="Type it again" autoComplete="new-password" />
                </Field>
              ) : null}

              {mode === "signin" ? (
                <div className="flex justify-end">
                  <Link href="/forgot-password" className="tw-focus rounded text-xs font-semibold text-primary-600">
                    Forgot password?
                  </Link>
                </div>
              ) : null}

              <Button type="submit" size="lg" block loading={loading} className="mt-2">
                {loading ? "Please wait…" : cta}
              </Button>
            </form>
          )}
        </div>

        <p className="mt-6 text-center text-sm text-ink-500">
          {mode === "signin" ? (
            <>
              New to TapWash?{" "}
              <Link href="/signup" className="font-semibold text-primary-600">
                Create an account
              </Link>
            </>
          ) : (
            <>
              {mode === "signup" ? "Already have an account? " : "Remembered it? "}
              <Link href="/login" className="font-semibold text-primary-600">
                Sign in
              </Link>
            </>
          )}
        </p>
      </div>

      <p className="pb-6 text-center text-[10px] uppercase tracking-widest text-ink-400">TapWash © {new Date().getFullYear()}</p>
    </main>
  );
}
