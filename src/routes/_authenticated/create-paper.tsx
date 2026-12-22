import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useRef, useState, type FormEvent } from "react";
import { ImageUp, Loader2, Printer, Shuffle } from "lucide-react";
import { toast } from "sonner";

import { QuestionPaper, type PaperDetails, type PaperSectionQuestions } from "@/components/question-paper";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  DIFFICULTY_LABELS,
  paperMarks,
  parseSplit,
  pickQuestions,
  type DifficultyChoice,
} from "@/lib/pick-questions";
import { referenceStructure, type PaperTemplate } from "@/lib/paper-template";
import { pdfPagesToJpegDataUrl } from "@/lib/pdf-text";
import { pictureToJpegDataUrl } from "@/lib/picture";
import { profileQueryOptions, questionsQueryOptions } from "@/lib/queries";
import { saveTemplateFromPicture } from "@/lib/questions.functions";

export const Route = createFileRoute("/_authenticated/create-paper")({
  head: () => ({
    meta: [
      { title: "Create a question paper — Exam Paper Generator" },
      { name: "description", content: "Enter the paper details and get a question paper picked at random from your question bank." },
      { property: "og:title", content: "Create a question paper — Exam Paper Generator" },
      { property: "og:description", content: "Enter the paper details and get a question paper picked at random from your question bank." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(questionsQueryOptions),
      context.queryClient.ensureQueryData(profileQueryOptions),
    ]);
  },
  errorComponent: () => (
    <p className="text-destructive">This page could not be loaded. Please reload the page.</p>
  ),
  notFoundComponent: () => <p>Page not found.</p>,
  component: CreatePaperPage,
});

const isPdf = (file: File) => file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
const DIFFICULTY_CHOICES: DifficultyChoice[] = ["mixed", "easy", "medium", "hard"];

interface Paper {
  details: PaperDetails;
  sections: PaperSectionQuestions[];
}

function CreatePaperPage() {
  const { data: questions } = useSuspenseQuery(questionsQueryOptions);
  const { data: profile } = useSuspenseQuery(profileQueryOptions);

  const [collegeName, setCollegeName] = useState(profile.college_name);
  const [branch, setBranch] = useState("");
  const [examTitle, setExamTitle] = useState("");
  const [subject, setSubject] = useState("");
  const [courseCode, setCourseCode] = useState("");
  const [duration, setDuration] = useState("3 hours");
  const fromReference = profile.paper_template ? referenceStructure(profile.paper_template) : null;
  const start = fromReference ?? { shortCount: 10, shortMarks: 2, longCount: 3, longMarks: 10 };
  const [totalMarks, setTotalMarks] = useState(String(start.shortCount * start.shortMarks + start.longCount * start.longMarks));
  const [shortMarks, setShortMarks] = useState(String(start.shortMarks));
  const [longMarks, setLongMarks] = useState(String(start.longMarks));
  const [twoCount, setTwoCount] = useState(String(start.shortCount));
  const [tenCount, setTenCount] = useState(String(start.longCount));
  // The OR choice follows the reference paper; a reference read before choices were looked for gets it on long questions.
  const [shortChoice, setShortChoice] = useState(profile.paper_template?.shortChoice ?? false);
  const [longChoice, setLongChoice] = useState(profile.paper_template?.longChoice || !fromReference);
  const [split, setSplit] = useState("");
  const [difficulty, setDifficulty] = useState<DifficultyChoice>("mixed");
  const [error, setError] = useState<string | null>(null);
  const [paper, setPaper] = useState<Paper | null>(null);

  const queryClient = useQueryClient();
  const saveTemplate = useServerFn(saveTemplateFromPicture);
  const pictureInput = useRef<HTMLInputElement>(null);
  const template = profile.paper_template;

  /** Fills in the number of questions and marks the way the reference paper has them. */
  function followReference(t: PaperTemplate) {
    setShortChoice(t.shortChoice);
    setLongChoice(t.longChoice);
    const s = referenceStructure(t);
    if (!s) return;
    setShortMarks(String(s.shortMarks));
    setLongMarks(String(s.longMarks));
    setTwoCount(String(s.shortCount));
    setTenCount(String(s.longCount));
    setTotalMarks(String(s.shortCount * s.shortMarks + s.longCount * s.longMarks));
  }

  const uploadPicture = useMutation({
    mutationFn: async (file: File) => {
      const imageDataUrl = isPdf(file) ? await pdfPagesToJpegDataUrl(file) : await pictureToJpegDataUrl(file);
      const result = await saveTemplate({ data: { imageDataUrl } });
      if (!result.ok) throw new Error(result.error);
      return result.template;
    },
    onSuccess: async (saved) => {
      followReference(saved);
      setPaper(null);
      await queryClient.invalidateQueries({ queryKey: profileQueryOptions.queryKey });
      toast.success("Your paper now follows the reference exam paper: same layout, sections, choices and number of questions.");
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "The file could not be read."),
    onSettled: () => {
      if (pictureInput.current) pictureInput.current.value = "";
    },
  });

  function handlePicture(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/") && !isPdf(file)) {
      return void toast.error("Please choose a picture (JPG or PNG) or a PDF.");
    }
    if (file.size > 20 * 1024 * 1024) return void toast.error("This file is larger than 20 MB.");
    uploadPicture.mutate(file);
  }

  const two = Math.max(0, Math.floor(Number(twoCount) || 0));
  const ten = Math.max(0, Math.floor(Number(tenCount) || 0));
  const total = Math.floor(Number(totalMarks) || 0);
  const marksA = Math.min(100, Math.max(1, Math.floor(Number(shortMarks) || 0)));
  const marksB = Math.min(100, Math.max(1, Math.floor(Number(longMarks) || 0)));
  const splitRead = parseSplit(split, marksB);
  const longParts = splitRead.ok ? splitRead.parts : [];
  const noParts: number[] = [];
  const wanted = [
    { kind: "short" as const, marks: marksA, count: two, alternatives: shortChoice ? 2 : 1, parts: noParts },
    { kind: "long" as const, marks: marksB, count: ten, alternatives: longChoice ? 2 : 1, parts: longParts },
  ];
  // Ready-made ways to split a long question, such as 7+3 and 5+5 for 10 marks.
  const big = Math.round(marksB * 0.7);
  const splitIdeas = [
    ...(big < marksB && big !== marksB / 2 ? [`${big}+${marksB - big}`] : []),
    ...(marksB % 2 === 0 ? [`${marksB / 2}+${marksB / 2}`] : []),
  ];
  const partsNeeded = new Map<number, number>();
  for (const m of longParts) partsNeeded.set(m, (partsNeeded.get(m) ?? 0) + ten * (longChoice ? 2 : 1));
  const sum = paperMarks(wanted);

  function generate() {
    setError(null);
    if (!template) {
      return setError("Upload a picture or PDF of an exam paper first. The template is made from it.");
    }
    if (two + ten === 0) return setError("Enter how many questions each section needs.");
    if (!splitRead.ok) return setError(splitRead.error);
    if (sum !== total) {
      return setError(
        `${two} questions of ${marksA} marks and ${ten} questions of ${marksB} marks add up to ${sum} marks, but the total marks are ${total}. Change the total or the number of questions.`,
      );
    }
    const result = pickQuestions(questions, { sections: wanted, difficulty });
    if (!result.ok) {
      setPaper(null);
      return setError(result.error);
    }
    setPaper({
      details: {
        collegeName: collegeName.trim(),
        branch: branch.trim(),
        examType: examTitle.trim(),
        subject: subject.trim(),
        courseCode: courseCode.trim(),
        duration: duration.trim(),
        totalMarks: total,
      },
      sections: result.sections
        .flatMap((picked, i) => {
          const section = wanted[i];
          return section && picked.length > 0
            ? [{ kind: section.kind, marks: section.marks, alternatives: section.alternatives, parts: section.parts, questions: picked }]
            : [];
        }),
    });
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    generate();
  }

  return (
    <div>
      <div className="print:hidden">
        <h1 className="text-3xl font-semibold">Create a question paper</h1>
        <p className="mt-1 text-muted-foreground">
          Questions are picked at random from the {questions.length} in your{" "}
          <Link to="/questions" className="font-medium text-primary underline-offset-4 hover:underline">
            question bank
          </Link>
          .
        </p>

        <form onSubmit={handleSubmit} className="mt-6 grid gap-4 rounded-lg border border-border bg-card p-6 sm:grid-cols-2 lg:grid-cols-6">
          <div className="rounded-md border border-dashed border-input p-4 sm:col-span-2 lg:col-span-6">
            <label htmlFor="picture" className="font-serif text-lg font-semibold">
              Reference exam paper for the template
            </label>
            <p className="mt-1 text-sm text-muted-foreground">
              Upload a picture or a PDF of an exam paper (the first two pages of a PDF are used). The new paper keeps its structure — header,
              sections, numbering, OR choices, and the number of questions and marks — with your own questions.
            </p>
            <input
              ref={pictureInput}
              id="picture"
              type="file"
              accept="image/*,application/pdf,.pdf"
              className="sr-only"
              disabled={uploadPicture.isPending}
              onChange={(e) => handlePicture(e.target.files?.[0])}
            />
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <Button type="button" variant="secondary" disabled={uploadPicture.isPending} onClick={() => pictureInput.current?.click()}>
                {uploadPicture.isPending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <ImageUp aria-hidden="true" />}
                {template ? "Replace reference" : "Choose picture or PDF"}
              </Button>
              <p role="status" className="text-sm text-muted-foreground">
                {uploadPicture.isPending
                  ? "Reading the layout…"
                  : template
                    ? fromReference
                      ? `Template ready — your reference has ${fromReference.shortCount} questions of ${fromReference.shortMarks} marks and ${fromReference.longCount} of ${fromReference.longMarks} marks${template.longChoice || template.shortChoice ? ", with OR choices" : ""}.`
                      : "Template ready — made from your reference exam paper."
                    : "No reference exam paper yet."}
              </p>
            </div>
          </div>
          <div className="space-y-1.5 lg:col-span-3">
            <Label htmlFor="college">College name</Label>
            <Input id="college" required maxLength={150} value={collegeName} onChange={(e) => setCollegeName(e.target.value)} />
          </div>
          <div className="space-y-1.5 lg:col-span-3">
            <Label htmlFor="examTitle">Examination</Label>
            <Input id="examTitle" required maxLength={200} placeholder="II B.Tech I Semester Regular/Supplementary Examinations (BR23), November - 2025" value={examTitle} onChange={(e) => setExamTitle(e.target.value)} />
          </div>
          <div className="space-y-1.5 lg:col-span-3">
            <Label htmlFor="subject">Subject</Label>
            <Input id="subject" required maxLength={200} placeholder="Object Oriented Programming Through Java" value={subject} onChange={(e) => setSubject(e.target.value)} />
          </div>
          <div className="space-y-1.5 lg:col-span-3">
            <Label htmlFor="courseCode">Course code</Label>
            <Input id="courseCode" required maxLength={40} placeholder="23CS3T01" value={courseCode} onChange={(e) => setCourseCode(e.target.value)} />
          </div>
          <div className="space-y-1.5 lg:col-span-3">
            <Label htmlFor="branch">Branch</Label>
            <Input id="branch" required maxLength={150} placeholder="CSE, IT, AI & DS, AI & ML" value={branch} onChange={(e) => setBranch(e.target.value)} />
          </div>
          <div className="space-y-1.5 lg:col-span-3">
            <Label htmlFor="duration">Time</Label>
            <Input id="duration" required maxLength={40} placeholder="3 hours" value={duration} onChange={(e) => setDuration(e.target.value)} />
          </div>
          <div className="space-y-1.5 lg:col-span-3">
            <Label htmlFor="difficulty">Difficulty</Label>
            <Select
              value={difficulty}
              onValueChange={(v) => {
                const choice = DIFFICULTY_CHOICES.find((d) => d === v);
                if (choice) setDifficulty(choice);
              }}
            >
              <SelectTrigger id="difficulty" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {DIFFICULTY_CHOICES.map((d) => (
                  <SelectItem key={d} value={d}>
                    {d === "mixed" ? "Mixed (all levels)" : DIFFICULTY_LABELS[d]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5 lg:col-span-3">
            <Label htmlFor="total">Max marks</Label>
            <Input id="total" type="number" inputMode="numeric" required min={1} max={1000} value={totalMarks} onChange={(e) => setTotalMarks(e.target.value)} />
          </div>
          <fieldset className="grid grid-cols-2 gap-3 rounded-md border border-border p-4 lg:col-span-3">
            <legend className="px-1 text-sm font-medium">Short questions</legend>
            <div className="space-y-1.5">
              <Label htmlFor="shortMarks">Marks each</Label>
              <Input id="shortMarks" type="number" inputMode="numeric" required min={1} max={100} value={shortMarks} onChange={(e) => setShortMarks(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="two">Number of {marksA}-mark questions</Label>
              <Input id="two" type="number" inputMode="numeric" required min={0} max={200} value={twoCount} onChange={(e) => setTwoCount(e.target.value)} />
            </div>
            <label className="col-span-2 flex items-center gap-2 text-sm font-medium">
              <Checkbox checked={shortChoice} onCheckedChange={(v) => setShortChoice(v === true)} />
              Give an OR choice for each question
            </label>
            {shortChoice ? (
              <p className="col-span-2 text-sm text-muted-foreground">
                Each of the {two} questions comes with an OR question: {two * 2} are printed and the student answers {two}.
              </p>
            ) : null}
          </fieldset>
          <fieldset className="grid grid-cols-2 gap-3 rounded-md border border-border p-4 lg:col-span-3">
            <legend className="px-1 text-sm font-medium">Long questions</legend>
            <div className="space-y-1.5">
              <Label htmlFor="longMarks">Marks each</Label>
              <Input id="longMarks" type="number" inputMode="numeric" required min={1} max={100} value={longMarks} onChange={(e) => setLongMarks(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ten">Number of {marksB}-mark questions</Label>
              <Input id="ten" type="number" inputMode="numeric" required min={0} max={100} value={tenCount} onChange={(e) => setTenCount(e.target.value)} />
            </div>
            <div className="col-span-2 space-y-1.5">
              <Label htmlFor="split">Split each {marksB}-mark question into parts (optional)</Label>
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  id="split"
                  className="w-40"
                  maxLength={30}
                  placeholder={splitIdeas[0] ?? "No split"}
                  aria-invalid={!splitRead.ok}
                  aria-describedby="split-help"
                  value={split}
                  onChange={(e) => setSplit(e.target.value)}
                />
                {splitIdeas.map((idea) => (
                  <Button key={idea} type="button" size="sm" variant={split.replace(/\s/g, "") === idea ? "default" : "outline"} onClick={() => setSplit(idea)}>
                    {idea}
                  </Button>
                ))}
                <Button type="button" size="sm" variant={split.trim() ? "outline" : "default"} onClick={() => setSplit("")}>
                  No split
                </Button>
              </div>
              <p id="split-help" className={splitRead.ok ? "text-sm text-muted-foreground" : "text-sm text-destructive"}>
                {!splitRead.ok
                  ? splitRead.error
                  : longParts.length > 1
                    ? `Each question prints as parts of ${longParts.join(" and ")} marks. Your question bank needs ${[...partsNeeded].map(([m, n]) => `${n} questions of ${m} marks`).join(" and ")}.`
                    : `Type any split that adds up to ${marksB}, with + between the parts. Leave empty for one whole question.`}
              </p>
            </div>
            <label className="col-span-2 flex items-center gap-2 text-sm font-medium">
              <Checkbox checked={longChoice} onCheckedChange={(v) => setLongChoice(v === true)} />
              Give an OR choice for each question
            </label>
            {longChoice ? (
              <p className="col-span-2 text-sm text-muted-foreground">
                Each of the {ten} questions comes with an OR question: {ten * 2} are printed and the student answers {ten}.
              </p>
            ) : null}
          </fieldset>

          <div className="flex flex-wrap items-center gap-3 sm:col-span-2 lg:col-span-6">
            <Button type="submit">
              <Shuffle aria-hidden="true" />
              {paper ? "Pick again" : "Generate question paper"}
            </Button>
            {paper ? (
              <Button type="button" variant="outline" onClick={() => window.print()}>
                <Printer aria-hidden="true" />
                Print or save as PDF
              </Button>
            ) : null}
            <p className="text-sm text-muted-foreground">Questions add up to {sum} marks.</p>
          </div>
          {error ? (
            <p role="alert" className="rounded-md border border-destructive/40 p-3 text-sm text-destructive sm:col-span-2 lg:col-span-6">
              {error}
            </p>
          ) : null}
        </form>
      </div>

      {paper && template ? (
        <div className="mt-8 print:mt-0">
          <QuestionPaper template={template} details={paper.details} sections={paper.sections} />
        </div>
      ) : null}
    </div>
  );
}
