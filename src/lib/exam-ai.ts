import { supabase } from "@/integrations/supabase/client";
import type { PaperTemplate } from "./paper-template";

export type ImportQuestionsResult =
  | { ok: true; added: number }
  | { ok: false; error: string };

export type SaveTemplateResult =
  | { ok: true; template: PaperTemplate }
  | { ok: false; error: string };

type ExamAiRequest =
  | { action: "import-questions"; text: string; fileName: string }
  | { action: "read-template"; imageDataUrl: string };

async function invokeExamAi<T>(body: ExamAiRequest): Promise<T> {
  const { data: sessionData } = await supabase.auth.getSession();
  const token = sessionData.session?.access_token;
  if (!token) throw new Error("Please sign in again before using AI reading.");

  const apiBase = (import.meta.env["VITE_API_BASE_URL"] ?? "").replace(/\/+$/, "");
  const response = await fetch(`${apiBase}/api/exam-ai`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const message =
      typeof payload === "object" && payload !== null && "error" in payload
        ? (payload as { error?: unknown }).error
        : undefined;
    throw new Error(
      typeof message === "string" && message
        ? message
        : response.status === 401
          ? "Your session has expired. Please sign in again."
          : "The AI service could not be reached. Please try again.",
    );
  }
  if (payload === null) throw new Error("The AI service returned no answer. Please try again.");
  return payload as T;
}

/** Kept in the same call shape as the former server function, so the upload flow is unchanged. */
export function importQuestionsFromText({
  data,
}: {
  data: { text: string; fileName: string };
}): Promise<ImportQuestionsResult> {
  return invokeExamAi<ImportQuestionsResult>({ action: "import-questions", ...data });
}

export function saveTemplateFromPicture({
  data,
}: {
  data: { imageDataUrl: string };
}): Promise<SaveTemplateResult> {
  return invokeExamAi<SaveTemplateResult>({ action: "read-template", ...data });
}
