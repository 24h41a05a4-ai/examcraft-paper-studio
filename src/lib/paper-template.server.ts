import { GatewayError, PaymentRequiredError, RateLimitError, streamResponse } from "@lovable.dev/ai-gateway";

import { HEADER_SLOTS, paperTemplateSchema, type PaperTemplate } from "./paper-template";

export type TemplateResult = { ok: true; template: PaperTemplate } | { ok: false; error: string };

const FAILED = "The layout could not be read from this picture. Please try another picture.";

const INSTRUCTIONS = `You look at a picture of a printed exam question paper and describe its LAYOUT so a new paper can be laid out the same way. Describe only the layout, never copy the college name, subject or questions from the picture.
- font: "serif" for Times-like type, "sans" otherwise.
- headerAlign: how the college name and exam title block is aligned.
- collegeNameUppercase: true if the institution name is in capital letters.
- headerDivider: the rule under the header block: none, single or double.
- pageBorder: a border drawn around the whole page: none, single or double.
- infoFields: labels of the fill-in details shown near the header, in order, without values, e.g. "Subject", "Subject code", "Semester", "Date", "Time", "Roll No". Leave out college name, branch/department, exam name and maximum marks; they are added separately. At most 8, each at most 30 characters.
- generalInstructions: the general notes to students exactly as printed (e.g. "Answer all questions"). At most 5; empty if none.
- sectionTitleAlign: alignment of section headings such as "PART A".
- twoMarkSectionTitle and tenMarkSectionTitle: heading names for the short-answer and the long-answer section in the style of the picture (e.g. "PART - A" and "PART - B", or "SECTION A" and "SECTION B"). If the picture has no sections, use "Part A" and "Part B".
- showSectionMarks: true if section headings show a marks calculation such as "(10 x 2 = 20 Marks)".
- numbering: how questions are numbered: number_dot ("1."), number_paren ("1)") or q_prefix ("Q1.").
- marksPosition: "right" if each question shows its marks at the right edge, otherwise "hidden".
- shortChoice and longChoice: true if the questions of the short-answer / long-answer section come as either-or alternatives, where the student answers one of two questions separated by a line such as "OR" or "(OR)". False if every question stands alone.
- orLabel: that separator exactly as printed, e.g. "OR" or "(OR)". Use "(OR)" if the picture has no choice questions.
- choiceNumbering: "separate" if the two alternatives carry different question numbers (2 OR 3), "shared" if they share one number with letters (2 a OR 2 b). Use "separate" if there are no choice questions.
- unitHeadings: true if the long-answer questions are grouped under headings such as "UNIT-I", "UNIT-II".
- shortCount and longCount: how many questions the student has to answer in the short-answer / long-answer section. An either-or pair counts as ONE, so five pairs of two alternatives is 5, not 10. Sub-parts of one question, such as 1 a) to 1 j), each count as one question when each carries its own marks. Use 0 if the section is missing or cannot be counted.
- shortMarks and longMarks: the marks each of those questions carries, as a whole number. Use 0 if it cannot be told.
- headerRows: the printed lines at the top of the paper, from the very first line down to the line just above the notes or the first section, one entry per printed line, in the order printed. For each line say what sits at its left edge, in its center and at its right edge, each as one of: "college" (institution name), "exam" (examination title line, e.g. "II B.Tech I Semester Regular Examinations, November - 2025"), "subject" (subject name alone), "branch" (branch or department alone, e.g. "(CSE, IT)" or "Common to CSE & IT"), "subject_branch" (subject name and branch together on the same line), "courseCode" (subject or course code, e.g. "Code No: 23CS3T01" or "Course Code: ..."), "time" (time or duration), "marks" (maximum marks), or "none". Use each value at most once in the whole list. Skip lines that hold none of these (roll number boxes, regulation tags, logos). Example: a paper whose first line has "Code No: 1234" at the left, then a centered exam title, a centered subject with the branch in brackets, and a last line with "Time: 3 hours" at the left and "Max. Marks: 70" at the right gives [{left:"courseCode",center:"none",right:"none"},{left:"none",center:"exam",right:"none"},{left:"none",center:"subject_branch",right:"none"},{left:"time",center:"none",right:"marks"}].
- courseCodeLabel, timeLabel, marksLabel: the label printed before the course code, the time and the maximum marks, exactly as printed with its punctuation but without the value, e.g. "Code No:", "Time:", "Max. Marks:". Use "Course Code:", "Time:" and "Max Marks:" for one that is not printed.
- footerText: closing text at the end such as "*****" or "ALL THE BEST"; empty if none.
If the picture is not a question paper, still return your best plain layout.`;

const align = { type: "string", enum: ["left", "center"] } as const;
const rule = { type: "string", enum: ["none", "single", "double"] } as const;
const slot = { type: "string", enum: [...HEADER_SLOTS] };

export async function templateFromPicture(imageDataUrl: string): Promise<TemplateResult> {
  try {
    const stream = await streamResponse({
      model: "openai/gpt-6-astra",
      reasoning: { effort: "low" },
      instructions: INSTRUCTIONS,
      input: [
        {
          role: "user",
          content: [
            { type: "input_text", text: "Describe the layout of this question paper." },
            { type: "input_image", image_url: imageDataUrl, detail: "high" },
          ],
        },
      ],
      text: {
        format: {
          type: "json_schema",
          name: "paper_layout",
          strict: true,
          schema: {
            type: "object",
            additionalProperties: false,
            required: [
              "font",
              "headerAlign",
              "collegeNameUppercase",
              "headerDivider",
              "pageBorder",
              "infoFields",
              "generalInstructions",
              "sectionTitleAlign",
              "twoMarkSectionTitle",
              "tenMarkSectionTitle",
              "showSectionMarks",
              "numbering",
              "marksPosition",
              "footerText",
              "shortChoice",
              "longChoice",
              "orLabel",
              "choiceNumbering",
              "unitHeadings",
              "shortCount",
              "shortMarks",
              "longCount",
              "longMarks",
              "headerRows",
              "courseCodeLabel",
              "timeLabel",
              "marksLabel",
            ],
            properties: {
              font: { type: "string", enum: ["serif", "sans"] },
              headerAlign: align,
              collegeNameUppercase: { type: "boolean" },
              headerDivider: rule,
              pageBorder: rule,
              infoFields: { type: "array", items: { type: "string" } },
              generalInstructions: { type: "array", items: { type: "string" } },
              sectionTitleAlign: align,
              twoMarkSectionTitle: { type: "string" },
              tenMarkSectionTitle: { type: "string" },
              showSectionMarks: { type: "boolean" },
              numbering: { type: "string", enum: ["number_dot", "number_paren", "q_prefix"] },
              marksPosition: { type: "string", enum: ["right", "hidden"] },
              footerText: { type: "string" },
              shortChoice: { type: "boolean" },
              longChoice: { type: "boolean" },
              orLabel: { type: "string" },
              choiceNumbering: { type: "string", enum: ["separate", "shared"] },
              unitHeadings: { type: "boolean" },
              shortCount: { type: "integer" },
              shortMarks: { type: "integer" },
              longCount: { type: "integer" },
              longMarks: { type: "integer" },
              headerRows: {
                type: "array",
                items: {
                  type: "object",
                  additionalProperties: false,
                  required: ["left", "center", "right"],
                  properties: { left: slot, center: slot, right: slot },
                },
              },
              courseCodeLabel: { type: "string" },
              timeLabel: { type: "string" },
              marksLabel: { type: "string" },
            },
          },
        },
      },
    });

    let output = "";
    for await (const event of stream) {
      if (event.type === "response.output_text.delta") output += event.delta;
    }

    const raw: unknown = JSON.parse(output);
    if (typeof raw === "object" && raw !== null) {
      const fields = raw as Record<string, unknown>;
      for (const [key, max] of [["shortCount", 200], ["shortMarks", 100], ["longCount", 100], ["longMarks", 100]] as const) {
        const n = Number(fields[key]);
        fields[key] = Number.isFinite(n) ? Math.min(max, Math.max(0, Math.round(n))) : 0;
      }
    }
    const parsed = paperTemplateSchema.safeParse(raw);
    if (!parsed.success) {
      console.error("Template reading returned an unexpected shape", parsed.error);
      return { ok: false, error: FAILED };
    }
    const t = parsed.data;
    return {
      ok: true,
      template: {
        ...t,
        infoFields: t.infoFields.map((f) => f.trim().slice(0, 30)).filter(Boolean).slice(0, 8),
        generalInstructions: t.generalInstructions.map((f) => f.trim().slice(0, 300)).filter(Boolean).slice(0, 5),
        twoMarkSectionTitle: t.twoMarkSectionTitle.trim().slice(0, 60) || "Part A",
        tenMarkSectionTitle: t.tenMarkSectionTitle.trim().slice(0, 60) || "Part B",
        footerText: t.footerText.trim().slice(0, 60),
        orLabel: t.orLabel.trim().slice(0, 20) || "(OR)",
        headerRows: t.headerRows.slice(0, 12),
        courseCodeLabel: t.courseCodeLabel.trim().slice(0, 30) || "Course Code:",
        timeLabel: t.timeLabel.trim().slice(0, 30) || "Time:",
        marksLabel: t.marksLabel.trim().slice(0, 30) || "Max Marks:",
      },
    };
  } catch (error) {
    console.error("Template reading failed", error);
    if (error instanceof PaymentRequiredError) {
      return { ok: false, error: "The AI credits for this workspace have run out. Add credits and try again." };
    }
    if (error instanceof RateLimitError) {
      return { ok: false, error: "Too many pictures are being read right now. Please wait a minute and try again." };
    }
    if (error instanceof GatewayError || error instanceof SyntaxError) return { ok: false, error: FAILED };
    throw error;
  }
}
