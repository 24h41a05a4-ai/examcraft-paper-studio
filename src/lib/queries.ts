import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";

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
      .select("full_name, college_name")
      .maybeSingle();
    if (error) throw error;
    return data ?? { full_name: "", college_name: "" };
  },
});
