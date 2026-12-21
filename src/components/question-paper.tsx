import { cn } from "@/lib/utils";
import { questionNumber, type PaperTemplate } from "@/lib/paper-template";
import type { BankQuestion } from "@/lib/pick-questions";

export interface PaperDetails {
  collegeName: string;
  branch: string;
  examType: string;
  subject: string;
  courseCode: string;
  duration: string;
  totalMarks: number;
}

export interface PaperSectionQuestions {
  marks: number;
  questions: BankQuestion[];
}

const RULES = { none: "", single: "border-paper-ink", double: "border-double border-paper-ink" } as const;

function Section({
  template,
  title,
  marks,
  startAt,
  questions,
}: {
  template: PaperTemplate;
  title: string;
  marks: number;
  startAt: number;
  questions: BankQuestion[];
}) {
  if (questions.length === 0) return null;
  const centered = template.sectionTitleAlign === "center";
  const showMarks = template.marksPosition === "right";
  return (
    <section className="mt-8">
      <div className={cn("flex flex-wrap items-baseline gap-x-4", centered ? "justify-center" : "justify-between")}>
        <h3 className="text-lg font-semibold tracking-wide">{title}</h3>
        {template.showSectionMarks ? (
          <p className="shrink-0 text-sm font-medium">
            ({questions.length} × {marks} = {questions.length * marks} Marks)
          </p>
        ) : null}
      </div>
      <ol className="mt-4 space-y-3">
        {questions.map((q, i) => (
          <li
            key={q.id}
            className={cn(
              "grid gap-2 break-inside-avoid",
              showMarks ? "grid-cols-[2.75rem_minmax(0,1fr)_auto]" : "grid-cols-[2.75rem_minmax(0,1fr)]",
            )}
          >
            <span className="font-medium">{questionNumber(template.numbering, startAt + i)}</span>
            <span className="whitespace-pre-line">{q.question_text}</span>
            {showMarks ? <span className="text-sm">({marks})</span> : null}
          </li>
        ))}
      </ol>
    </section>
  );
}

export function QuestionPaper({
  template,
  details,
  sections,
}: {
  template: PaperTemplate;
  details: PaperDetails;
  sections: PaperSectionQuestions[];
}) {
  const titles = [template.twoMarkSectionTitle, template.tenMarkSectionTitle];
  // Time, marks and subject are typed in by the examiner, so the reference's blanks for them are dropped.
  const extraFields = template.infoFields.filter(
    (label) => !/time|duration|marks|code/i.test(label) && !/^(subject|course|branch|department)( name| title)?$/i.test(label.trim()),
  );
  let next = 1;
  const left = template.headerAlign === "left";
  return (
    <article
      className={cn(
        "mx-auto max-w-[210mm] bg-paper p-6 text-paper-ink shadow-sheet sm:p-10 print:max-w-none print:p-0 print:shadow-none",
        template.font === "serif" ? "font-serif" : "font-sans",
      )}
    >
      <div
        className={cn(
          template.pageBorder === "single" && "border p-5 sm:p-8",
          template.pageBorder === "double" && "border-4 p-5 sm:p-8",
          RULES[template.pageBorder],
        )}
      >
        <p className="mb-3 text-sm font-semibold">Course Code: {details.courseCode}</p>
        <header
          className={cn(
            "pb-4",
            left ? "text-left" : "text-center",
            template.headerDivider === "single" && "border-b",
            template.headerDivider === "double" && "border-b-4",
            RULES[template.headerDivider],
          )}
        >
          <h2
            className={cn(
              "text-2xl leading-tight font-bold tracking-wide sm:text-3xl",
              template.font === "sans" && "font-sans",
              template.collegeNameUppercase && "uppercase",
            )}
          >
            {details.collegeName}
          </h2>
          <p className="mt-2 text-base font-medium">{details.examType}</p>
          <p className="mt-1 text-lg font-semibold">{details.subject}</p>
          <p className="text-base">({details.branch})</p>
        </header>

        <div className="mt-3 flex flex-wrap items-baseline justify-between gap-x-10 gap-y-1 font-medium">
          <p>Time: {details.duration}</p>
          <p>Max Marks: {details.totalMarks}</p>
        </div>

        {extraFields.length > 0 ? (
          <dl className="mt-3 grid grid-cols-1 gap-x-10 gap-y-2 text-sm font-medium sm:grid-cols-2 print:grid-cols-2">
            {extraFields.map((label) => (
              <div key={label} className="flex items-end gap-2">
                <dt className="shrink-0">{label}:</dt>
                <dd className="h-4 flex-1 border-b border-dotted border-paper-ink/60" />
              </div>
            ))}
          </dl>
        ) : null}

        {template.generalInstructions.length > 0 ? (
          <ul className="mt-4 list-disc space-y-1 pl-5 text-sm italic">
            {template.generalInstructions.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        ) : null}

        {sections.map((section, i) => {
          const startAt = next;
          next += section.questions.length;
          return (
            <Section
              key={i}
              template={template}
              title={titles[i] ?? `Part ${i + 1}`}
              marks={section.marks}
              startAt={startAt}
              questions={section.questions}
            />
          );
        })}
        {template.footerText ? <p className="mt-10 text-center text-sm tracking-[0.3em]">{template.footerText}</p> : null}
      </div>
    </article>
  );
}
