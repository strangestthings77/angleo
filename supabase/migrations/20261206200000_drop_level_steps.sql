-- Levels are gone: progress is now the share of the student's words they've mastered, computed
-- in the app from words.learning_status (lib/mastery.ts). The step log and its function from
-- 20261206180000 go; profiles.lessons_completed and set_student_lessons() stay (older data,
-- no longer read by the app).

drop function if exists public.earn_level_step(text, integer);
drop table if exists public.level_steps;

comment on column public.profiles.lessons_completed is
  'Unused since 2026-12 — progress is mastered words (lib/mastery.ts). Kept for its old values.';
