import { z } from "zod";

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

export function questionNumber(style: PaperTemplate["numbering"], n: number): string {
  if (style === "number_paren") return `${n})`;
  if (style === "q_prefix") return `Q${n}.`;
  return `${n}.`;
}

const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];

export function unitHeading(n: number): string {
  return `UNIT-${ROMAN[n - 1] ?? n}`;
}
