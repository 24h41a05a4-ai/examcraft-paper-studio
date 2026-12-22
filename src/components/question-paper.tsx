import { cn } from "@/lib/utils";
import { headerLayout, questionNumber, unitHeading, type HeaderSlot, type PaperTemplate } from "@/lib/paper-template";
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
  kind: "short" | "long";
  marks: number;
  /** Questions offered for each one the student answers: 2 for an either/OR choice. */
  alternatives: number;
  questions: BankQuestion[];
}

const SIDES = ["left", "center", "right"] as const;
const ALIGN = { left: "text-left", center: "text-center", right: "text-right" } as const;
const RULES = { none: "", single: "border-paper-ink", double: "border-double border-paper-ink" } as const;

function Section({
  template,
  section,
  startAt,
}: {
  template: PaperTemplate;
  section: PaperSectionQuestions;
  startAt: number;
}) {
  const { questions, marks } = section;
  if (questions.length === 0) return null;
  const per = Math.max(1, section.alternatives);
  const shared = per > 1 && template.choiceNumbering === "shared";
  const groups: BankQuestion[][] = [];
  for (let i = 0; i < questions.length; i += per) groups.push(questions.slice(i, i + per));

  const centered = template.sectionTitleAlign === "center";
  const showMarks = template.marksPosition === "right";
  const numberColumn = shared ? "4.5rem" : "2.75rem";
  const title = section.kind === "short" ? template.twoMarkSectionTitle : template.tenMarkSectionTitle;

  function label(group: number, alternative: number): string {
    if (!shared) return questionNumber(template.numbering, startAt + group * per + alternative);
    const letter = `(${String.fromCharCode(97 + alternative)})`;
    return alternative === 0 ? `${questionNumber(template.numbering, startAt + group)} ${letter}` : letter;
  }

  return (
    <section className="mt-8">
      <div className={cn("flex flex-wrap items-baseline gap-x-4", centered ? "justify-center" : "justify-between")}>
        <h3 className="text-lg font-semibold tracking-wide">{title}</h3>
        {template.showSectionMarks ? (
          <p className="shrink-0 text-sm font-medium">
            ({groups.length} × {marks} = {groups.length * marks} Marks)
          </p>
        ) : null}
      </div>
      <ol className="mt-4 space-y-3">
        {groups.map((group, g) => (
          <li key={group[0]?.id ?? g} className="break-inside-avoid">
            {template.unitHeadings && section.kind === "long" ? (
              <p className="mt-4 mb-2 text-center font-semibold tracking-wide">{unitHeading(g + 1)}</p>
            ) : null}
            {group.map((q, j) => (
              <div key={q.id}>
                {j > 0 ? <p className="my-2 text-center font-semibold">{template.orLabel}</p> : null}
                <div
                  className="grid gap-2"
                  style={{
                    gridTemplateColumns: showMarks ? `${numberColumn} minmax(0,1fr) auto` : `${numberColumn} minmax(0,1fr)`,
                  }}
                >
                  <span className={cn("font-medium", shared && j > 0 && "text-right")}>{label(g, j)}</span>
                  <span className="whitespace-pre-line">{q.question_text}</span>
                  {showMarks ? <span className="text-sm">({marks})</span> : null}
                </div>
              </div>
            ))}
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Question numbers a section uses up: alternatives sharing one number use a single number. */
function numbersUsed(template: PaperTemplate, section: PaperSectionQuestions): number {
  const per = Math.max(1, section.alternatives);
  return per > 1 && template.choiceNumbering === "shared" ? Math.ceil(section.questions.length / per) : section.questions.length;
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
  // Time, marks and subject are typed in by the examiner, so the reference's blanks for them are dropped.
  const extraFields = template.infoFields.filter(
    (label) => !/time|duration|marks|code/i.test(label) && !/^(subject|course|branch|department)( name| title)?$/i.test(label.trim()),
  );
  let next = 1;

  function slot(value: HeaderSlot) {
    switch (value) {
      case "college":
        return (
          <h2 className={cn("text-2xl leading-tight font-bold tracking-wide sm:text-3xl", template.collegeNameUppercase && "uppercase")}>
            {details.collegeName}
          </h2>
        );
      case "exam":
        return <p className="text-base font-medium">{details.examType}</p>;
      case "subject":
        return <p className="text-lg font-semibold">{details.subject}</p>;
      case "branch":
        return <p className="text-base">({details.branch})</p>;
      case "subject_branch":
        return (
          <p className="text-lg font-semibold">
            {details.subject} <span className="text-base font-normal">({details.branch})</span>
          </p>
        );
      case "courseCode":
        return (
          <p className="text-sm font-semibold">
            {template.courseCodeLabel} {details.courseCode}
          </p>
        );
      case "time":
        return (
          <p className="font-medium">
            {template.timeLabel} {details.duration}
          </p>
        );
      case "marks":
        return (
          <p className="font-medium">
            {template.marksLabel} {details.totalMarks}
          </p>
        );
      default:
        return null;
    }
  }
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
        <header
          className={cn(
            "space-y-1 pb-3",
            template.headerDivider === "single" && "border-b",
            template.headerDivider === "double" && "border-b-4",
            RULES[template.headerDivider],
          )}
        >
          {headerLayout(template).map((row, i) => {
            const cells = SIDES.filter((side) => row[side] !== "none");
            const only = cells.length === 1 ? cells[0] : undefined;
            if (only) {
              return (
                <div key={i} className={ALIGN[only]}>
                  {slot(row[only])}
                </div>
              );
            }
            return (
              <div key={i} className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-baseline gap-x-4">
                {SIDES.map((side) => (
                  <div key={side} className={ALIGN[side]}>
                    {slot(row[side])}
                  </div>
                ))}
              </div>
            );
          })}
        </header>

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
          next += numbersUsed(template, section);
          return <Section key={i} template={template} section={section} startAt={startAt} />;
        })}
        {template.footerText ? <p className="mt-10 text-center text-sm tracking-[0.3em]">{template.footerText}</p> : null}
      </div>
    </article>
  );
}
