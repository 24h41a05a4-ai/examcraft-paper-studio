import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { profileQueryOptions } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/account")({
  head: () => ({
    meta: [
      { title: "My details — Exam Paper Generator" },
      { name: "description", content: "Your name and college, used to fill in new question papers." },
      { property: "og:title", content: "My details — Exam Paper Generator" },
      { property: "og:description", content: "Your name and college, used to fill in new question papers." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(profileQueryOptions),
  errorComponent: () => <p className="text-destructive">Your details could not be loaded. Please reload the page.</p>,
  notFoundComponent: () => <p>Page not found.</p>,
  component: AccountPage,
});

function AccountPage() {
  const { userEmail } = Route.useRouteContext();
  const queryClient = useQueryClient();
  const { data: profile } = useSuspenseQuery(profileQueryOptions);
  const [fullName, setFullName] = useState(profile.full_name);
  const [collegeName, setCollegeName] = useState(profile.college_name);

  const save = useMutation({
    mutationFn: async () => {
      const { data } = await supabase.auth.getUser();
      if (!data.user) throw new Error("Not signed in");
      const { error } = await supabase.from("profiles").upsert({
        id: data.user.id,
        full_name: fullName.trim(),
        college_name: collegeName.trim(),
        updated_at: new Date().toISOString(),
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: profileQueryOptions.queryKey });
      toast.success("Your details are saved.");
    },
    onError: () => toast.error("Your details could not be saved. Please try again."),
  });

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    save.mutate();
  }

  return (
    <div className="max-w-lg">
      <h1 className="text-3xl font-semibold">My details</h1>
      <p className="mt-1 text-muted-foreground">Signed in as {userEmail}. Your college is filled in on new papers.</p>
      <form onSubmit={handleSubmit} className="mt-6 space-y-4 rounded-lg border border-border bg-card p-6">
        <div className="space-y-1.5">
          <Label htmlFor="fullName">Your name</Label>
          <Input id="fullName" maxLength={100} value={fullName} onChange={(e) => setFullName(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="college">College name</Label>
          <Input id="college" maxLength={150} value={collegeName} onChange={(e) => setCollegeName(e.target.value)} />
        </div>
        <Button type="submit" disabled={save.isPending}>
          Save
        </Button>
      </form>
    </div>
  );
}
