import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { toast } from "sonner";

import { GoogleIcon } from "@/components/google-icon";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { lovable } from "@/integrations/lovable";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign in — Exam Paper Generator" },
      { name: "description", content: "Sign in to your private question bank and create question papers." },
      { property: "og:title", content: "Sign in — Exam Paper Generator" },
      { property: "og:description", content: "Sign in to your private question bank and create question papers." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

type Mode = "signin" | "signup" | "forgot";

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>("signin");
  const [fullName, setFullName] = useState("");
  const [collegeName, setCollegeName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) void navigate({ to: "/questions", replace: true });
    });
  }, [navigate]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) return void toast.error(error.message);
        await navigate({ to: "/questions" });
      } else if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: window.location.origin,
            data: { full_name: fullName.trim(), college_name: collegeName.trim() },
          },
        });
        if (error) return void toast.error(error.message);
        if (data.session) await navigate({ to: "/questions" });
        else setNotice("Check your email and open the confirmation link to finish creating your account.");
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) return void toast.error(error.message);
        setNotice("If an account exists for that email, a link to set a new password is on its way.");
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleProvider(provider: "google" | "lovable") {
    const result = await lovable.auth.signInWithOAuth(provider, { redirect_uri: window.location.origin });
    if (result.error) return void toast.error("Sign-in did not complete. Please try again.");
    if (result.redirected) return;
    await navigate({ to: "/questions" });
  }

  const heading =
    mode === "signin" ? "Sign in" : mode === "signup" ? "Create your account" : "Reset your password";

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        <Link to="/" className="block text-center font-serif text-xl font-semibold">
          Exam Paper Generator
        </Link>
        <div className="mt-6 rounded-lg border border-border bg-card p-6 shadow-sheet sm:p-8">
          <h1 className="text-2xl font-semibold">{heading}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {mode === "forgot"
              ? "Enter your email and we will send you a link."
              : "Your question bank is private to your account."}
          </p>

          {notice ? (
            <p role="status" className="mt-5 rounded-md bg-accent p-3 text-sm text-accent-foreground">
              {notice}
            </p>
          ) : null}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {mode === "signup" ? (
              <>
                <div className="space-y-1.5">
                  <Label htmlFor="fullName">Your name</Label>
                  <Input id="fullName" required maxLength={100} autoComplete="name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="college">College name</Label>
                  <Input id="college" required maxLength={150} autoComplete="organization" value={collegeName} onChange={(e) => setCollegeName(e.target.value)} />
                </div>
              </>
            ) : null}
            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            {mode !== "forgot" ? (
              <div className="space-y-1.5">
                <div className="flex items-baseline justify-between">
                  <Label htmlFor="password">Password</Label>
                  {mode === "signin" ? (
                    <button type="button" className="text-sm text-primary underline-offset-4 hover:underline" onClick={() => { setMode("forgot"); setNotice(null); }}>
                      Forgot password?
                    </button>
                  ) : null}
                </div>
                <Input id="password" type="password" required minLength={6} autoComplete={mode === "signup" ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} />
              </div>
            ) : null}
            <Button type="submit" className="w-full" disabled={busy}>
              {mode === "signin" ? "Sign in" : mode === "signup" ? "Create account" : "Send reset link"}
            </Button>
          </form>

          {mode !== "forgot" ? (
            <>
              <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground">
                <span className="h-px flex-1 bg-border" />
                or
                <span className="h-px flex-1 bg-border" />
              </div>
              <div className="space-y-2">
                <Button
                  type="button"
                  variant="outline"
                  className="w-full gap-2.5 border-[#747775] bg-[#FFFFFF] px-3 text-[#1F1F1F] hover:bg-[#F2F2F2] hover:text-[#1F1F1F]"
                  onClick={() => void handleProvider("google")}
                >
                  <GoogleIcon />
                  Continue with Google
                </Button>
                <Button type="button" variant="outline" className="w-full gap-2.5" onClick={() => void handleProvider("lovable")}>
                  <LovableMark className="size-[18px]" />
                  Continue with Lovable
                </Button>
              </div>
            </>
          ) : null}

          <p className="mt-6 text-center text-sm text-muted-foreground">
            {mode === "signin" ? "New here? " : "Already have an account? "}
            <button
              type="button"
              className="font-medium text-primary underline-offset-4 hover:underline"
              onClick={() => { setMode(mode === "signin" ? "signup" : "signin"); setNotice(null); }}
            >
              {mode === "signin" ? "Create an account" : "Sign in"}
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}
