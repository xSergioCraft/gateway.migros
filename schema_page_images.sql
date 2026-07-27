-- Run this in Supabase SQL Editor (same project as everything else).
-- Adds support for an optional image per application page (intro, each
-- question page, and the final confirmation page). Safe to run even if
-- job_postings already has data - it just adds a new column defaulting to
-- an empty object.

alter table job_postings add column if not exists page_images jsonb not null default '{}';
