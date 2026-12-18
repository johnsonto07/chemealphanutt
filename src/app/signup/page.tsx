"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { safeNext } from "@/lib/next";
import PasswordInput from "@/components/PasswordInput";
import { createClient } from "@/lib/supabase/client";
import { USERNAME_PATTERN, USERNAME_RULES } from "@/lib/username";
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
    <form onSubmit={onSubmit} className="flex flex-col gap-4 pt-16">
      <div className="mb-2 flex flex-col items-center gap-1 text-center">
        <h1 className="text-3xl font-bold tracking-tight">presence</h1>
        <p className="text-muted">Create your account</p>
      </div>
      <label className="flex flex-col gap-1">
        <span className="text-sm text-muted">Username</span>
        <input
          className={input}
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          autoCapitalize="none"
          autoCorrect="off"
          autoComplete="username"
          required
        />
        <span className="text-xs text-muted">{USERNAME_RULES}</span>
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-sm text-muted">Email</span>
        <input
          className={input}
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
          required
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-sm text-muted">Password</span>
        <PasswordInput
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="new-password"
          minLength={8}
          required
        />
      </label>
      <button disabled={loading} className={primaryButton}>
        {loading ? "Creating account..." : "Sign up"}
      </button>
      {error && <p className="text-sm text-red-300">{error}</p>}
      {notice && <p className="text-sm">{notice}</p>}
      <p className="text-center text-sm">
        Already have an account?{" "}
        <Link href={`/login${qs}`} className="underline">
          Log in
        </Link>
      </p>
    </form>
  );
}
