import { GatewayError, PaymentRequiredError, RateLimitError, streamResponse } from "@lovable.dev/ai-gateway";
import { z } from "zod";

const resultSchema = z.object({
  questions: z.array(
    z.object({
      text: z.string(),
      marks: z.union([z.literal(2), z.literal(10)]),
      difficulty: z.enum(["easy", "medium", "hard"]),
    }),
  ),
});

export type ExtractedQuestion = z.infer<typeof resultSchema>["questions"][number];

export type ExtractResult =
  | { ok: true; questions: ExtractedQuestion[] }
  | { ok: false; error: string };

const INSTRUCTIONS = `You read text taken from a PDF that an examiner uploaded. It contains exam questions.
List every exam question you find, each one once, with its wording kept exactly (fix only broken spacing or line breaks, drop the question number and any marks note).
For each question give:
- marks: 2 or 10. Use the marks stated in the text (per question or per section heading such as "Part A - 2 marks"). If nothing is stated, use 2 for short-answer questions (define, list, state, what is) and 10 for long-answer questions (explain in detail, derive, design, compare, discuss, solve a long problem). Map other values to the nearer of 2 and 10.
- difficulty: use the level written in the text if there is one; otherwise judge it: easy = recall of facts and definitions, medium = understanding and applying, hard = analysis, design, derivation or multi-step problem solving.
Ignore headings, instructions to students, page numbers and anything that is not a question. If there are no questions, return an empty list.`;

export async function extractQuestionsFromText(text: string): Promise<ExtractResult> {
  try {
    const stream = await streamResponse({
      model: "openai/gpt-6-astra",
      reasoning: { effort: "low" },
      instructions: INSTRUCTIONS,
      input: [{ role: "user", content: text }],
      text: {
        format: {
          type: "json_schema",
          name: "question_list",
          strict: true,
          schema: {
            type: "object",
            additionalProperties: false,
            required: ["questions"],
            properties: {
              questions: {
                type: "array",
                items: {
                  type: "object",
                  additionalProperties: false,
                  required: ["text", "marks", "difficulty"],
                  properties: {
                    text: { type: "string" },
                    marks: { type: "integer", enum: [2, 10] },
                    difficulty: { type: "string", enum: ["easy", "medium", "hard"] },
                  },
                },
              },
            },
          },
        },
      },
    });

    let output = "";
    for await (const event of stream) {
      if (event.type === "response.output_text.delta") output += event.delta;
    }

    const parsed = resultSchema.safeParse(JSON.parse(output));
    if (!parsed.success) {
      console.error("Question extraction returned an unexpected shape", parsed.error);
      return { ok: false, error: "The questions could not be read from this PDF. Please try again." };
    }
    return {
      ok: true,
      questions: parsed.data.questions
        .map((q) => ({ ...q, text: q.text.trim() }))
        .filter((q) => q.text.length > 0),
    };
  } catch (error) {
    console.error("Question extraction failed", error);
    if (error instanceof PaymentRequiredError) {
      return { ok: false, error: "The AI credits for this workspace have run out. Add credits and try again." };
    }
    if (error instanceof RateLimitError) {
      return { ok: false, error: "Too many PDFs are being read right now. Please wait a minute and try again." };
    }
    if (error instanceof GatewayError || error instanceof SyntaxError) {
      return { ok: false, error: "The questions could not be read from this PDF. Please try again." };
    }
    throw error;
  }
}
