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
