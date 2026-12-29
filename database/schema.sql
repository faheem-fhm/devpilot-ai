-- DevPilot AI — Supabase PostgreSQL Schema & Row Level Security (RLS)
-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- 1. Users profile table (linked to Supabase Auth)
create table if not exists public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text,
  avatar_url text,
  created_at timestamptz not null default now()
);

-- 2. Projects
create table if not exists public.projects (
  id uuid primary key default uuid_generate_v4(),
  owner_id uuid not null references public.users(id) on delete cascade,
  slug text not null unique,
  name text not null,
  description text default '',
  stack text default 'Python / FastAPI',
  workspace_status text not null default 'ready',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Project files metadata
create table if not exists public.project_files (
  id uuid primary key default uuid_generate_v4(),
  project_id uuid not null references public.projects(id) on delete cascade,
  file_path text not null,
  storage_key text,
  size_bytes integer not null default 0,
  content_hash text,
  version integer not null default 1,
  updated_at timestamptz not null default now(),
  unique(project_id, file_path)
);

-- 4. Conversations
create table if not exists public.conversations (
  id uuid primary key default uuid_generate_v4(),
  project_id uuid not null references public.projects(id) on delete cascade,
  title text not null default 'Main Session',
  created_at timestamptz not null default now()
);

-- 5. Messages
create table if not exists public.messages (
  id uuid primary key default uuid_generate_v4(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  role text not null check (role in ('user', 'assistant', 'system')),
  content text not null,
  tool_summary jsonb default '[]'::jsonb,
  created_at timestamptz not null default now()
);

-- 6. Agent tasks
create table if not exists public.agent_tasks (
  id uuid primary key default uuid_generate_v4(),
  project_id uuid not null references public.projects(id) on delete cascade,
  prompt text not null,
  status text not null default 'queued',
  plan jsonb,
  retry_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 7. Tool audit logs
create table if not exists public.tool_logs (
  id uuid primary key default uuid_generate_v4(),
  task_id uuid not null references public.agent_tasks(id) on delete cascade,
  tool_name text not null,
  sanitized_args jsonb default '{}'::jsonb,
  result_summary text,
  duration_ms integer,
  outcome text not null,
  created_at timestamptz not null default now()
);

-- 8. Checkpoints
create table if not exists public.checkpoints (
  id uuid primary key default uuid_generate_v4(),
  project_id uuid not null references public.projects(id) on delete cascade,
  commit_hash text not null,
  message text not null,
  created_at timestamptz not null default now()
);

-- Enable Row Level Security on all tables
alter table public.users enable row level security;
alter table public.projects enable row level security;
alter table public.project_files enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.agent_tasks enable row level security;
alter table public.tool_logs enable row level security;
alter table public.checkpoints enable row level security;

-- Ownership Policies
create policy "Users view own profile" on public.users
  for select using (auth.uid() = id);

create policy "Users manage own projects" on public.projects
  for all using (auth.uid() = owner_id);

create policy "Users access own project files" on public.project_files
  for all using (
    exists (select 1 from public.projects p where p.id = project_id and p.owner_id = auth.uid())
  );

create policy "Users access own conversations" on public.conversations
  for all using (
    exists (select 1 from public.projects p where p.id = project_id and p.owner_id = auth.uid())
  );

create policy "Users access own messages" on public.messages
  for all using (
    exists (
      select 1 from public.conversations c
      join public.projects p on p.id = c.project_id
      where c.id = conversation_id and p.owner_id = auth.uid()
    )
  );

create policy "Users access own agent tasks" on public.agent_tasks
  for all using (
    exists (select 1 from public.projects p where p.id = project_id and p.owner_id = auth.uid())
  );

create policy "Users access own tool logs" on public.tool_logs
  for all using (
    exists (
      select 1 from public.agent_tasks t
      join public.projects p on p.id = t.project_id
      where t.id = task_id and p.owner_id = auth.uid()
    )
  );

create policy "Users access own checkpoints" on public.checkpoints
  for all using (
    exists (select 1 from public.projects p where p.id = project_id and p.owner_id = auth.uid())
  );
