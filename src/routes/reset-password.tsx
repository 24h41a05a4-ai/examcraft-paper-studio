import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Set a new password — Exam Paper Generator" },
      { name: "description", content: "Choose a new password for your Exam Paper Generator account." },
      { property: "og:title", content: "Set a new password — Exam Paper Generator" },
      { property: "og:description", content: "Choose a new password for your Exam Paper Generator account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  const [ready, setReady] = useState<"checking" | "yes" | "no">("checking");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const fromLink = window.location.hash.includes("type=recovery");
    void supabase.auth.getSession().then(({ data }) => {
      setReady(fromLink || data.session ? "yes" : "no");
    });
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) return void toast.error(error.message);
    toast.success("Your password has been changed.");
    await navigate({ to: "/questions" });
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-md rounded-lg border border-border bg-card p-6 shadow-sheet sm:p-8">
        <h1 className="text-2xl font-semibold">Set a new password</h1>
        {ready === "no" ? (
          <p className="mt-3 text-sm text-muted-foreground">
            This link is no longer valid.{" "}
            <Link to="/auth" className="font-medium text-primary underline-offset-4 hover:underline">
              Ask for a new one
            </Link>
            .
          </p>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="newPassword">New password</Label>
              <Input id="newPassword" type="password" required minLength={6} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
            <Button type="submit" className="w-full" disabled={busy || ready !== "yes"}>
              Save password
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
