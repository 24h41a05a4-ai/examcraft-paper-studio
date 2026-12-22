import { z } from "zod";

/** What can be printed in one place of the paper's top part. */
export const HEADER_SLOTS = ["none", "college", "exam", "subject", "branch", "subject_branch", "courseCode", "time", "marks"] as const;
export type HeaderSlot = (typeof HEADER_SLOTS)[number];
const slot = z.enum(HEADER_SLOTS);
const headerRowSchema = z.object({ left: slot, center: slot, right: slot });
export type HeaderRow = z.infer<typeof headerRowSchema>;

/** The layout of a question paper, worked out from the examiner's reference picture. */
export const paperTemplateSchema = z.object({
  font: z.enum(["serif", "sans"]),
  headerAlign: z.enum(["left", "center"]),
  collegeNameUppercase: z.boolean(),
  headerDivider: z.enum(["none", "single", "double"]),
  pageBorder: z.enum(["none", "single", "double"]),
  infoFields: z.array(z.string()),
  generalInstructions: z.array(z.string()),
  sectionTitleAlign: z.enum(["left", "center"]),
  twoMarkSectionTitle: z.string(),
  tenMarkSectionTitle: z.string(),
  showSectionMarks: z.boolean(),
  numbering: z.enum(["number_dot", "number_paren", "q_prefix"]),
  marksPosition: z.enum(["right", "hidden"]),
  footerText: z.string(),
  // Choice questions; the defaults keep templates saved before these existed working.
  shortChoice: z.boolean().default(false),
  longChoice: z.boolean().default(false),
  orLabel: z.string().default("(OR)"),
  choiceNumbering: z.enum(["separate", "shared"]).default("separate"),
  unitHeadings: z.boolean().default(false),
  // How many questions the student answers in each section and their marks; 0 when the reference does not show it.
  shortCount: z.number().int().min(0).max(200).default(0),
  shortMarks: z.number().int().min(0).max(100).default(0),
  longCount: z.number().int().min(0).max(100).default(0),
  longMarks: z.number().int().min(0).max(100).default(0),
  // Where each detail sits at the top of the reference paper, line by line; empty for templates saved before this was read.
  headerRows: z.array(headerRowSchema).default([]),
  courseCodeLabel: z.string().default("Course Code:"),
  timeLabel: z.string().default("Time:"),
  marksLabel: z.string().default("Max Marks:"),
});

export type PaperTemplate = z.infer<typeof paperTemplateSchema>;

export function parsePaperTemplate(value: unknown): PaperTemplate | null {
  const parsed = paperTemplateSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

/**
 * The number of questions and marks each the reference paper uses, for filling in the paper form.
 * An either/OR pair counts as one question. Null when the reference shows no questions to count.
 */
export function referenceStructure(
  t: PaperTemplate,
): { shortCount: number; shortMarks: number; longCount: number; longMarks: number } | null {
  if (t.shortCount + t.longCount === 0) return null;
  return {
    shortCount: t.shortCount,
    shortMarks: t.shortMarks || 2,
    longCount: t.longCount,
    longMarks: t.longMarks || 10,
  };
}

const SIDES = ["left", "center", "right"] as const;
const row = (side: "left" | "center" | "right", value: HeaderSlot): HeaderRow => ({ left: "none", center: "none", right: "none", [side]: value });

/**
 * The lines at the top of the paper, in the places the reference paper has them.
 * Every detail the examiner types in is printed exactly once: one the reference does not show is added in its usual place.
 */
export function headerLayout(t: PaperTemplate): HeaderRow[] {
  const seen = new Set<HeaderSlot>();
  const rows: HeaderRow[] = [];
  for (const source of t.headerRows) {
    const next: HeaderRow = { left: "none", center: "none", right: "none" };
    for (const side of SIDES) {
      const value = source[side];
      const parts: HeaderSlot[] = value === "subject_branch" ? ["subject", "branch"] : [value];
      if (value === "none" || parts.some((p) => seen.has(p))) continue;
      parts.forEach((p) => seen.add(p));
      next[side] = value;
    }
    if (SIDES.some((side) => next[side] !== "none")) rows.push(next);
  }

  const side = t.headerRows.length === 0 ? t.headerAlign : "center";
  const title: HeaderRow[] = [];
  if (!seen.has("exam")) title.push(row(side, "exam"));
  if (!seen.has("subject")) title.push(row(side, "subject"));
  if (!seen.has("branch")) title.push(row(side, "branch"));
  const at = rows.findIndex((r) => SIDES.some((s) => r[s] === "time" || r[s] === "marks"));
  rows.splice(at === -1 ? rows.length : at, 0, ...title);
  if (!seen.has("college")) {
    // The college name goes above the examination and subject lines.
    const first = rows.findIndex((r) => SIDES.some((s) => r[s] !== "none" && r[s] !== "courseCode" && r[s] !== "time" && r[s] !== "marks"));
    rows.splice(first === -1 ? 0 : first, 0, row(side, "college"));
  }
  if (!seen.has("courseCode")) rows.unshift(row("left", "courseCode"));
  if (!seen.has("time") || !seen.has("marks")) {
    rows.push({ left: seen.has("time") ? "none" : "time", center: "none", right: seen.has("marks") ? "none" : "marks" });
  }
  return rows;
}

export function questionNumber(style: PaperTemplate["numbering"], n: number): string {
  if (style === "number_paren") return `${n})`;
  if (style === "q_prefix") return `Q${n}.`;
  return `${n}.`;
}

const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];

export function unitHeading(n: number): string {
  return `UNIT-${ROMAN[n - 1] ?? n}`;
}
