ALTER TABLE public.questions DROP CONSTRAINT questions_marks_check;
ALTER TABLE public.questions ADD CONSTRAINT questions_marks_range CHECK (marks BETWEEN 1 AND 100);
CREATE INDEX questions_user_marks_idx ON public.questions (user_id, marks, difficulty);