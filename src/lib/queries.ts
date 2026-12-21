import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { parsePaperTemplate } from "./paper-template";

export const QUESTION_LIMIT = 1000;

export const questionsQueryOptions = queryOptions({
  queryKey: ["questions"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("questions")
      .select("id, question_text, marks, difficulty, source_file, created_at")
      .order("created_at", { ascending: false })
      .order("id")
      .limit(QUESTION_LIMIT);
    if (error) throw error;
    return data;
  },
});

export const profileQueryOptions = queryOptions({
  queryKey: ["profile"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("profiles")
      .select("full_name, college_name, paper_template")
      .maybeSingle();
    if (error) throw error;
    return {
      full_name: data?.full_name ?? "",
      college_name: data?.college_name ?? "",
      paper_template: parsePaperTemplate(data?.paper_template),
    };
  },
});
