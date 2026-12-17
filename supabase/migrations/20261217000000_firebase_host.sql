-- Projects can run on Firebase Hosting, as Leetle does.
alter table public.projects drop constraint projects_host_check;
alter table public.projects add constraint projects_host_check
  check (host in ('vercel', 'cloudflare', 'supabase', 'aws', 'firebase', 'local'));
