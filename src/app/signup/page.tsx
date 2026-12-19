"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { safeNext } from "@/lib/next";
import PasswordInput from "@/components/PasswordInput";
import { createClient } from "@/lib/supabase/client";
import { USERNAME_PATTERN, USERNAME_RULES } from "@/lib/username";
import AuthShell from "@/components/AuthShell";
import IconField from "@/components/IconField";
import { AtSign, Lock, Mail } from "@/components/icons";
import { input, primaryButton } from "@/components/ui";

export default function SignupPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  // Carries ?next= between login and sign-up, e.g. from an invite link.
  const [qs, setQs] = useState("");
  useEffect(() => setQs(window.location.search), []);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const name = username.trim().toLowerCase();
    if (!USERNAME_PATTERN.test(name)) return setError(`Username must be ${USERNAME_RULES}.`);
    if (password.length < 8) return setError("Password must be at least 8 characters.");

    setLoading(true);
    const supabase = createClient();
    const { data: available, error: checkError } = await supabase.rpc("username_available", {
      p_username: name,
    });
    if (checkError || !available) {
      setLoading(false);
      return setError(checkError ? checkError.message : "That username is taken.");
    }

    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { username: name } },
    });
    setLoading(false);
    if (error) {
      // The profile trigger fails if someone grabbed the username a moment ago.
      return setError(
        error.message === "Database error saving new user"
          ? "That username was just taken. Try another."
          : error.message === "User already registered"
            ? "An account with that email already exists. Try logging in."
            : error.message,
      );
    }
    if (!data.session) {
      return setNotice("Check your email to confirm your account, then log in.");
    }
    const next = safeNext(new URLSearchParams(window.location.search).get("next"));
    router.push(next === "/" ? "/welcome/classes" : `/welcome/classes?next=${encodeURIComponent(next)}`);
    router.refresh();
  }

  return (
    <AuthShell title="Create your account">
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <IconField label="Username" icon={<AtSign />} hint={USERNAME_RULES}>
          <input
            className={input}
            placeholder="Username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            autoCapitalize="none"
            autoCorrect="off"
            autoComplete="username"
            required
          />
        </IconField>
        <IconField label="Email" icon={<Mail />}>
          <input
            className={input}
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            required
          />
        </IconField>
        <IconField label="Password" icon={<Lock />} hint="At least 8 characters.">
          <PasswordInput
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
            minLength={8}
            required
          />
        </IconField>
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
        {notice && <p className="text-sm text-success">{notice}</p>}
        <button disabled={loading} className={`${primaryButton} mt-1`}>
          {loading ? "Creating account..." : "Sign up"}
        </button>
        <p className="mt-2 text-center text-sm text-muted">
          Already have an account?{" "}
          <Link href={`/login${qs}`} className="text-foreground underline underline-offset-4">
            Log in
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}
