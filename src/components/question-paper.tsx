import type { BankQuestion } from "@/lib/pick-questions";

export interface PaperDetails {
  collegeName: string;
  branch: string;
  examType: string;
  totalMarks: number;
}

function Section({
  title,
  marks,
  startAt,
  questions,
}: {
  title: string;
  marks: number;
  startAt: number;
  questions: BankQuestion[];
}) {
  if (questions.length === 0) return null;
  return (
    <section className="mt-8">
      <div className="flex items-baseline justify-between gap-4 border-b border-paper-ink/40 pb-1">
        <h3 className="text-lg font-semibold tracking-wide uppercase">{title}</h3>
        <p className="shrink-0 text-sm font-medium">
          {questions.length} × {marks} = {questions.length * marks} marks
        </p>
      </div>
      <p className="mt-1 text-sm italic">Answer all questions. Each question carries {marks} marks.</p>
      <ol className="mt-4 space-y-3">
        {questions.map((q, i) => (
          <li key={q.id} className="grid grid-cols-[2.25rem_minmax(0,1fr)_auto] gap-2 break-inside-avoid">
            <span className="font-medium">{startAt + i}.</span>
            <span className="whitespace-pre-line">{q.question_text}</span>
            <span className="text-sm">({marks})</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function QuestionPaper({
  details,
  twoMark,
  tenMark,
}: {
  details: PaperDetails;
  twoMark: BankQuestion[];
  tenMark: BankQuestion[];
}) {
  return (
    <article className="mx-auto max-w-[210mm] bg-paper px-8 py-10 font-serif text-paper-ink shadow-sheet sm:px-14 sm:py-14 print:max-w-none print:p-0 print:shadow-none">
      <header className="border-b-2 border-double border-paper-ink pb-4 text-center">
        <h2 className="text-2xl leading-tight font-bold tracking-wide uppercase sm:text-3xl">
          {details.collegeName}
        </h2>
        <p className="mt-2 text-lg font-medium">{details.branch}</p>
        <p className="mt-1 text-base tracking-widest uppercase">{details.examType}</p>
      </header>
      <div className="mt-3 flex items-baseline justify-between gap-4 text-sm font-medium">
        <p>Questions: {twoMark.length + tenMark.length}</p>
        <p>Maximum marks: {details.totalMarks}</p>
      </div>
      <Section title="Part A" marks={2} startAt={1} questions={twoMark} />
      <Section title="Part B" marks={10} startAt={twoMark.length + 1} questions={tenMark} />
      <p className="mt-10 text-center text-sm tracking-[0.4em]">* * *</p>
    </article>
  );
}
