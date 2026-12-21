import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { FileUp, Shuffle, Printer } from "lucide-react";

import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

const TITLE = "Exam Paper Generator — question papers from your own question bank";
const DESCRIPTION =
  "Upload a PDF of questions, enter the college, branch, exam type and marks, and get a ready-to-print question paper picked at random by difficulty.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const steps = [
  {
    icon: FileUp,
    title: "Upload your questions",
    text: "Add a PDF of questions. Each one is saved to your private question bank with its marks and difficulty.",
  },
  {
    icon: Shuffle,
    title: "Enter the paper details",
    text: "College name, branch, exam type, marks and how many 2-mark and 10-mark questions you need.",
  },
  {
    icon: Printer,
    title: "Print the paper",
    text: "Questions are picked at random for the difficulty you choose and laid out on a clean paper template.",
  },
];

function Index() {
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => setSignedIn(data.session !== null));
  }, []);

  return (
    <div className="min-h-screen">
      <header className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-5">
        <p className="font-serif text-xl font-semibold tracking-tight">Exam Paper Generator</p>
        <Button asChild variant="outline">
          {signedIn ? <Link to="/questions">My question bank</Link> : <Link to="/auth">Sign in</Link>}
        </Button>
      </header>

      <main className="mx-auto max-w-6xl px-5 pb-20">
        <div className="grid items-center gap-12 py-10 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:py-16">
          <div>
            <p className="text-sm font-medium tracking-[0.2em] text-stamp uppercase">For examiners</p>
            <h1 className="mt-4 text-4xl leading-[1.08] font-semibold tracking-tight text-balance sm:text-6xl">
              A fresh question paper every time, from your own questions.
            </h1>
            <p className="mt-6 max-w-xl text-lg text-muted-foreground">
              Upload your questions as a PDF once. Then set the college, branch, exam type and
              marks, and a new paper is picked at random by difficulty — ready to print.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg">
                {signedIn ? (
                  <Link to="/create-paper">Create a question paper</Link>
                ) : (
                  <Link to="/auth">Get started</Link>
                )}
              </Button>
            </div>
          </div>

          <div aria-hidden="true" className="relative mx-auto w-full max-w-md lg:rotate-2">
            <div className="bg-paper px-8 py-9 font-serif text-paper-ink shadow-sheet">
              <div className="border-b-2 border-double border-paper-ink pb-3 text-center">
                <p className="text-lg font-bold tracking-wide uppercase">Your College Name</p>
                <p className="text-sm">Computer Science and Engineering</p>
                <p className="text-xs tracking-widest uppercase">Mid-term examination</p>
              </div>
              <p className="mt-2 text-right text-xs font-medium">Maximum marks: 50</p>
              <p className="mt-4 border-b border-paper-ink/40 text-sm font-semibold uppercase">Part A</p>
              <ul className="mt-2 space-y-2">
                {[88, 72, 80].map((w) => (
                  <li key={w} className="h-2 rounded-full bg-paper-ink/15" style={{ width: `${w}%` }} />
                ))}
              </ul>
              <p className="mt-5 border-b border-paper-ink/40 text-sm font-semibold uppercase">Part B</p>
              <ul className="mt-2 space-y-2">
                {[95, 90, 60, 93, 45].map((w, i) => (
                  <li key={i} className="h-2 rounded-full bg-paper-ink/15" style={{ width: `${w}%` }} />
                ))}
              </ul>
            </div>
            <span className="absolute -top-3 -right-3 -rotate-12 rounded-sm border-2 border-stamp px-3 py-1 text-xs font-semibold tracking-widest text-stamp uppercase">
              Set A
            </span>
          </div>
        </div>

        <ol className="grid gap-8 border-t border-border pt-10 md:grid-cols-3">
          {steps.map((step, i) => (
            <li key={step.title}>
              <div className="flex items-center gap-3">
                <span className="font-serif text-3xl font-semibold text-stamp">{i + 1}</span>
                <step.icon className="size-5 text-primary" aria-hidden="true" />
              </div>
              <h2 className="mt-3 text-xl font-semibold">{step.title}</h2>
              <p className="mt-2 text-muted-foreground">{step.text}</p>
            </li>
          ))}
        </ol>
      </main>
    </div>
  );
}
