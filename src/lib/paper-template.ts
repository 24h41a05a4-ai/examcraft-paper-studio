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
});

export type PaperTemplate = z.infer<typeof paperTemplateSchema>;

export function parsePaperTemplate(value: unknown): PaperTemplate | null {
  const parsed = paperTemplateSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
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
