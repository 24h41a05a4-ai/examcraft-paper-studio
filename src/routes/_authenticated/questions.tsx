import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useRef, useState } from "react";
import { FileUp, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { readPdfText } from "@/lib/pdf-text";
import { DIFFICULTIES, DIFFICULTY_LABELS, isDifficulty, splitText } from "@/lib/pick-questions";
import { QUESTION_LIMIT, questionsQueryOptions } from "@/lib/queries";
import { importQuestionsFromText } from "@/lib/questions.functions";

export const Route = createFileRoute("/_authenticated/questions")({
  head: () => ({
    meta: [
      { title: "Question bank — Exam Paper Generator" },
      { name: "description", content: "Upload PDFs of questions and manage your private question bank." },
      { property: "og:title", content: "Question bank — Exam Paper Generator" },
      { property: "og:description", content: "Upload PDFs of questions and manage your private question bank." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(questionsQueryOptions),
  errorComponent: () => (
    <p className="text-destructive">Your questions could not be loaded. Please reload the page.</p>
  ),
  notFoundComponent: () => <p>Page not found.</p>,
  component: QuestionsPage,
});

function MarksInput({ marks, onSave }: { marks: number; onSave: (marks: number) => void }) {
  const [value, setValue] = useState(String(marks));
  function commit() {
    const next = Math.floor(Number(value));
    if (!Number.isFinite(next) || next < 1 || next > 100) return setValue(String(marks));
    setValue(String(next));
    if (next !== marks) onSave(next);
  }
  return (
    <label className="flex items-center gap-1.5 text-sm text-muted-foreground">
      <Input
        type="number"
        inputMode="numeric"
        min={1}
        max={100}
        aria-label="Marks"
        className="w-16"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
        }}
      />
      marks
    </label>
  );
}

const MAX_PDF_BYTES = 20 * 1024 * 1024;

function QuestionsPage() {
  const queryClient = useQueryClient();
  const { data: questions } = useSuspenseQuery(questionsQueryOptions);
  const importFn = useServerFn(importQuestionsFromText);
  const fileInput = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<string | null>(null);

  const refresh = () => queryClient.invalidateQueries({ queryKey: questionsQueryOptions.queryKey });

  const upload = useMutation({
    mutationFn: async (file: File) => {
      setProgress("Reading the PDF…");
      const text = await readPdfText(file);
      if (text.length < 10) {
        throw new Error(
          "No text was found in this PDF. Scanned or photographed pages can't be read — please upload a PDF with typed text.",
        );
      }
      const parts = splitText(text, 12000);
      let added = 0;
      for (const [i, part] of parts.entries()) {
        setProgress(`Finding questions… part ${i + 1} of ${parts.length}`);
        const result = await importFn({ data: { text: part, fileName: file.name.slice(0, 200) } });
        if (!result.ok) {
          if (added > 0) await refresh();
          throw new Error(result.error);
        }
        added += result.added;
      }
      return added;
    },
    onSuccess: async (added) => {
      await refresh();
      if (added === 0) toast.error("No questions were found in this PDF.");
      else toast.success(`${added} questions added to your question bank.`);
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "The PDF could not be read."),
    onSettled: () => {
      setProgress(null);
      if (fileInput.current) fileInput.current.value = "";
    },
  });

  const update = useMutation({
    mutationFn: async (input: { id: string; marks?: number; difficulty?: string }) => {
      const { id, ...changes } = input;
      const { error } = await supabase.from("questions").update(changes).eq("id", id);
      if (error) throw error;
    },
    onSuccess: refresh,
    onError: () => toast.error("The change could not be saved. Please try again."),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("questions").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: refresh,
    onError: () => toast.error("The question could not be deleted. Please try again."),
  });

  function handleFile(file: File | undefined) {
    if (!file) return;
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      return void toast.error("Please choose a PDF file.");
    }
    if (file.size > MAX_PDF_BYTES) return void toast.error("This PDF is larger than 20 MB.");
    upload.mutate(file);
  }

  const marksValues = [...new Set(questions.map((q) => q.marks))].sort((a, b) => a - b);
  const count = (marks: number, difficulty: string) =>
    questions.filter((q) => q.marks === marks && q.difficulty === difficulty).length;

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold">Question bank</h1>
          <p className="mt-1 text-muted-foreground">
            Upload a PDF of questions. Each question is saved with its marks and difficulty, which you can correct.
          </p>
        </div>
        {questions.length > 0 ? (
          <Button asChild>
            <Link to="/create-paper">Create a question paper</Link>
          </Button>
        ) : null}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="rounded-lg border border-dashed border-input bg-card p-6">
          <label htmlFor="pdf" className="font-serif text-lg font-semibold">
            Upload questions (PDF)
          </label>
          <p className="mt-1 text-sm text-muted-foreground">
            Typed PDFs up to 20 MB. Marks written in the PDF are used; otherwise short questions count as 2 marks and long ones as 10. You can change the marks of any question below.
          </p>
          <input
            ref={fileInput}
            id="pdf"
            type="file"
            accept="application/pdf,.pdf"
            className="sr-only"
            disabled={upload.isPending}
            onChange={(e) => handleFile(e.target.files?.[0])}
          />
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button type="button" variant="secondary" disabled={upload.isPending} onClick={() => fileInput.current?.click()}>
              {upload.isPending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <FileUp aria-hidden="true" />}
              Choose PDF
            </Button>
            <p role="status" className="text-sm text-muted-foreground">
              {progress}
            </p>
          </div>
        </div>

        <div className="h-fit overflow-x-auto rounded-lg border border-border bg-card">
        <table className="w-full text-sm">
          <caption className="sr-only">Questions in your bank by marks and difficulty</caption>
          <thead>
            <tr className="border-b border-border text-left text-muted-foreground">
              <th className="px-4 py-2 font-medium">In your bank</th>
              {marksValues.map((m) => (
                <th key={m} className="px-3 py-2 text-right font-medium">
                  {m} marks
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {DIFFICULTIES.map((d) => (
              <tr key={d} className="border-b border-border last:border-0">
                <th scope="row" className="px-4 py-2 text-left font-medium">{DIFFICULTY_LABELS[d]}</th>
                {marksValues.map((m) => (
                  <td key={m} className="px-3 py-2 text-right tabular-nums">
                    {count(m, d)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      </div>

      <h2 className="mt-10 text-xl font-semibold">Questions ({questions.length})</h2>
      {questions.length >= QUESTION_LIMIT ? (
        <p className="mt-1 text-sm text-muted-foreground">Showing your newest {QUESTION_LIMIT} questions.</p>
      ) : null}
      {questions.length === 0 ? (
        <p className="mt-3 rounded-lg border border-border bg-card p-6 text-muted-foreground">
          Your question bank is empty. Upload a PDF above to add your first questions.
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-border rounded-lg border border-border bg-card">
          {questions.map((q) => (
            <li key={q.id} className="grid gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start">
              <div className="min-w-0">
                <p className="whitespace-pre-line">{q.question_text}</p>
                {q.source_file ? <p className="mt-1 truncate text-xs text-muted-foreground">From {q.source_file}</p> : null}
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <MarksInput marks={q.marks} onSave={(marks) => update.mutate({ id: q.id, marks })} />
                <Select
                  value={q.difficulty}
                  onValueChange={(v) => {
                    if (isDifficulty(v)) update.mutate({ id: q.id, difficulty: v });
                  }}
                >
                  <SelectTrigger className="w-28" aria-label="Difficulty">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {DIFFICULTIES.map((d) => (
                      <SelectItem key={d} value={d}>
                        {DIFFICULTY_LABELS[d]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button variant="ghost" size="icon" aria-label="Delete question" onClick={() => remove.mutate(q.id)}>
                  <Trash2 aria-hidden="true" />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
