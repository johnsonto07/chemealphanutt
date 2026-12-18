"use client";

import Link from "next/link";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { input, primaryButton } from "@/components/ui";

export default function ForgotForm({ expired }: { expired: boolean }) {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const supabase = createClient();
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/auth/confirm`,
    });
    setLoading(false);
    if (error) return setError(error.message);
    setSent(true);
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4 pt-16">
      <h1 className="text-center text-2xl font-bold">Reset password</h1>
      {expired && (
        <p className="text-sm text-red-600">
          That link expired or was already used. Request a new one.
        </p>
      )}
      {sent ? (
        <p>If an account uses that email, a reset link is on its way. Check your inbox.</p>
      ) : (
        <>
          <label className="flex flex-col gap-1">
            <span className="text-sm opacity-70">Email</span>
            <input
              className={input}
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
            />
          </label>
          <button disabled={loading} className={primaryButton}>
            {loading ? "Sending..." : "Send reset link"}
          </button>
          {error && <p className="text-sm text-red-600">{error}</p>}
        </>
      )}
      <Link href="/login" className="text-center text-sm underline">
        Back to log in
      </Link>
    </form>
  );
}
