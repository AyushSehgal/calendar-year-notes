-- Values and confidence are no longer special: every entry is just a note.
-- Keep what was there by putting it back into the text the way it was typed,
-- e.g. "Rice" + 10M + 8 becomes "Rice (10M) 8/10", then drop the columns.
-- Dropping a column also drops the column-level update grant on it.
update public.items
set text = left(
  text
  || coalesce(' (' || value || ')', '')
  || coalesce(' ' || score || '/10', ''),
  500)
where value is not null or score is not null;

alter table public.items
  drop column value,
  drop column score;
