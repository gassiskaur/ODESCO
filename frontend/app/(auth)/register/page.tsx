"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/auth-context";
import { Button } from "@/components/common/Button";
import { AuthShell, FormField } from "@/components/auth/AuthShell";
import { ApiError } from "@/lib/api-client";

export default function RegisterPage() {
  const { register } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await register(email, password, name || undefined);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not create your account. Try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthShell
      title="Create your account"
      subtitle="Start a research workspace in under a minute."
      footer={<>Already registered? <Link href="/login" className="font-semibold text-ink underline decoration-blush-deep decoration-2 underline-offset-4 hover:decoration-ink">Sign in</Link></>}
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        <FormField label="Name (optional)" type="text" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
        <FormField label="Email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <FormField label="Password (8+ characters)" type="password" required minLength={8} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        {error && <p role="alert" className="rounded-2xl bg-blush/30 px-4 py-3 text-sm font-medium">{error}</p>}
        <Button type="submit" disabled={submitting} className="w-full">
          {submitting ? "Creating account…" : "Create account"}
        </Button>
      </form>
    </AuthShell>
  );
}
