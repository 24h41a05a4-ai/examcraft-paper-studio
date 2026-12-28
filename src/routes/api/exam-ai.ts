import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";

import { extractQuestionsFromText } from "@/lib/extract-questions.server";
import { templateFromPicture } from "@/lib/paper-template.server";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

const requestSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("import-questions"),
    text: z.string().min(10).max(40000),
    fileName: z.string().min(1).max(200),
  }),
  z.object({
    action: z.literal("read-template"),
    imageDataUrl: z
      .string()
      .max(3_000_000)
      .regex(/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/),
  }),
]);

function supabaseFetch(key: string): typeof fetch {
  return (input, init) => {
    const headers = new Headers(
      typeof Request !== "undefined" && input instanceof Request ? input.headers : undefined,
    );
    if (init?.headers) new Headers(init.headers).forEach((value, name) => headers.set(name, value));
    if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) {
      headers.delete("Authorization");
    }
    headers.set("apikey", key);
    return fetch(input, { ...init, headers });
  };
}

export const Route = createFileRoute("/api/exam-ai")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: corsHeaders }),
      POST: async ({ request }) => {
        try {
          const authorization = request.headers.get("Authorization");
          if (!authorization?.startsWith("Bearer ")) {
            return json({ error: "Please sign in again before using AI reading." }, 401);
          }
          const token = authorization.slice("Bearer ".length).trim();
          if (!token) return json({ error: "Please sign in again before using AI reading." }, 401);

          const supabaseUrl = process.env["SUPABASE_URL"];
          const supabaseKey = process.env["SUPABASE_PUBLISHABLE_KEY"] ?? process.env["SUPABASE_ANON_KEY"];
          if (!supabaseUrl || !supabaseKey) {
            console.error("Exam AI route is missing its Supabase environment.");
            return json({ error: "The AI service is not configured. Please try again later." }, 500);
          }

          // RLS remains active: this client acts as the examiner who sent the token.
          const supabase = createClient(supabaseUrl, supabaseKey, {
            global: {
              fetch: supabaseFetch(supabaseKey),
              headers: { Authorization: `Bearer ${token}` },
            },
            auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
          });
          const { data: userData, error: userError } = await supabase.auth.getUser(token);
          if (userError || !userData.user) {
            return json({ error: "Your session has expired. Please sign in again." }, 401);
          }
          const userId = userData.user.id;

          const input = requestSchema.parse(await request.json());
          if (input.action === "import-questions") {
            const result = await extractQuestionsFromText(input.text);
            if (!result.ok) return json(result);
            if (result.questions.length === 0) return json({ ok: true, added: 0 });

            const { error } = await supabase.from("questions").insert(
              result.questions.map((question) => ({
                user_id: userId,
                question_text: question.text,
                marks: question.marks,
                difficulty: question.difficulty,
                source_file: input.fileName,
              })),
            );
            if (error) {
              console.error("Saving questions failed", error);
              return json({ ok: false, error: "The questions were read but could not be saved. Please try again." });
            }
            return json({ ok: true, added: result.questions.length });
          }

          const result = await templateFromPicture(input.imageDataUrl);
          if (!result.ok) return json(result);
          const { error } = await supabase.from("profiles").upsert({
            id: userId,
            paper_template: result.template,
            updated_at: new Date().toISOString(),
          });
          if (error) {
            console.error("Saving the template failed", error);
            return json({ ok: false, error: "The layout was read but could not be saved. Please try again." });
          }
          return json({ ok: true, template: result.template });
        } catch (error) {
          if (error instanceof z.ZodError) return json({ error: "The request was not valid." }, 400);
          console.error("Exam AI route failed", error);
          return json({ error: "The AI service could not complete this request. Please try again." }, 500);
        }
      },
    },
  },
});
