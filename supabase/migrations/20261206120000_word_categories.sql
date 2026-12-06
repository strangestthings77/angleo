-- Words get an optional category (free text, per student) so the student can filter the
-- Słówka tab and test one category at a time. null = uncategorised ("Pozostałe").
alter table public.words
  add column category text
  check (category is null or char_length(category) between 1 and 60);
