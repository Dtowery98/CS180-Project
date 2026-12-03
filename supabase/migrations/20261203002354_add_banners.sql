-- Each student's banner image (a public web address).
-- The file itself goes in the avatars bucket next to their photo: avatars/<user id>/banner.png,
-- so the existing "own folder only" storage policies already cover it.
alter table public.profiles add column banner_url text;