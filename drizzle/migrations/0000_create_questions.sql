CREATE TABLE public.questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  question_text text NOT NULL,
  marks integer NOT NULL CHECK (marks IN (2, 10)),
  difficulty text NOT NULL DEFAULT 'medium' CHECK (difficulty IN ('easy', 'medium', 'hard')),
  source_file text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX questions_user_created_idx ON public.questions (user_id, created_at DESC, id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.questions TO authenticated;
GRANT ALL ON public.questions TO service_role;
ALTER TABLE public.questions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Examiners read own questions" ON public.questions FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "Examiners add own questions" ON public.questions FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Examiners edit own questions" ON public.questions FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Examiners delete own questions" ON public.questions FOR DELETE TO authenticated USING (user_id = (select auth.uid()));