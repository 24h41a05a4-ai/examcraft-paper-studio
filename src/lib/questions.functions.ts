import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { extractQuestionsFromText } from "./extract-questions.server";
import { templateFromPicture } from "./paper-template.server";

export const importQuestionsFromText = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        text: z.string().min(10).max(40000),
        fileName: z.string().min(1).max(200),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const result = await extractQuestionsFromText(data.text);
    if (!result.ok) return { ok: false as const, error: result.error };
    if (result.questions.length === 0) return { ok: true as const, added: 0 };

    const { error } = await context.supabase.from("questions").insert(
      result.questions.map((q) => ({
        user_id: context.userId,
        question_text: q.text,
        marks: q.marks,
        difficulty: q.difficulty,
        source_file: data.fileName,
      })),
    );
    if (error) {
      console.error("Saving questions failed", error);
      return { ok: false as const, error: "The questions were read but could not be saved. Please try again." };
    }
    return { ok: true as const, added: result.questions.length };
  });

export const saveTemplateFromPicture = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        imageDataUrl: z
          .string()
          .max(3_000_000)
          .regex(/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const result = await templateFromPicture(data.imageDataUrl);
    if (!result.ok) return { ok: false as const, error: result.error };

    const { error } = await context.supabase.from("profiles").upsert({
      id: context.userId,
      paper_template: result.template,
      updated_at: new Date().toISOString(),
    });
    if (error) {
      console.error("Saving the template failed", error);
      return { ok: false as const, error: "The layout was read but could not be saved. Please try again." };
    }
    return { ok: true as const, template: result.template };
  });
