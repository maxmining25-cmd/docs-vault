-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- 1. Families Table (Groups users into shared workspaces)
create table families (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz default now()
);

-- 2. Users Profile Table (Saves user info, roles, and family relation)
create table users (
  id uuid primary key references auth.users(id) on delete cascade,
  email text unique not null,
  role text not null default 'member' check (role in ('admin', 'member')),
  family_id uuid references families(id) on delete set null,
  telegram_chat_id text unique,
  created_at timestamptz default now()
);

-- 3. Document Categories (Lookup Table for classification constants)
create table document_categories (
  key text primary key,
  display_name text not null,
  description text,
  color_code text default '#6B7280', -- Hex code for UI representation
  created_at timestamptz default now()
);

-- 4. Virtual Folders Table
create table folders (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  family_id uuid references families(id) on delete cascade not null,
  created_at timestamptz default now(),
  unique(name, family_id)
);

-- 5. Documents Table
create table documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete cascade not null,
  family_id uuid references families(id) on delete cascade not null,
  folder_id uuid references folders(id) on delete set null,
  name text not null,
  gdrive_file_id text not null, -- Google Drive File ID reference
  mime_type text not null,
  source_platform text not null default 'web', -- 'web' or 'telegram'
  telegram_message_id text,
  status text not null default 'pending', -- 'pending', 'processing', 'ready', 'failed'
  ocr_text text,
  category text references document_categories(key) on delete set null,
  metadata jsonb default '{}'::jsonb, -- e.g., { "date": "2026-06-06", "amount": 12.50, "tags": ["taxes", "software"] }
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Enable Row Level Security (RLS)
alter table families enable row level security;
alter table users enable row level security;
alter table document_categories enable row level security;
alter table folders enable row level security;
alter table documents enable row level security;

-- Define RLS Policies
create policy "Users can view their own family details" on families
  for select using (exists (
    select 1 from users where users.id = auth.uid() and users.family_id = families.id
  ));

create policy "Users can view profiles in the same family" on users
  for select using (
    family_id = (select family_id from users where id = auth.uid())
  );

create policy "Admins can modify members in the same family" on users
  for update using (
    exists (
      select 1 from users admin_user
      where admin_user.id = auth.uid() 
      and admin_user.role = 'admin' 
      and admin_user.family_id = users.family_id
    )
  );

create policy "All authenticated users can view categories" on document_categories
  for select using (auth.uid() is not null);

create policy "Users can manage folders in their family" on folders
  for all using (
    family_id = (select family_id from users where id = auth.uid())
  );

create policy "Users can manage documents in their family" on documents
  for all using (
    family_id = (select family_id from users where id = auth.uid())
  );

-- Performance Optimization Indexes
create index idx_users_family_id on users(family_id);
create index idx_folders_family_id on folders(family_id);
create index idx_documents_family_id on documents(family_id);
create index idx_documents_folder_id on documents(folder_id);
create index idx_documents_category on documents(category);
create index idx_documents_status on documents(status);

-- ----------------------------------------------------
-- Initial Constants Seed Rows
-- ----------------------------------------------------
insert into document_categories (key, display_name, description, color_code) values
  ('invoice', 'Invoice', 'Bill or request for payment from vendor', '#EF4444'),
  ('receipt', 'Receipt', 'Proof of payment for retail or services', '#10B981'),
  ('contract', 'Contract', 'Legally binding agreement or document', '#3B82F6'),
  ('id_card', 'Identification', 'Passports, driving licenses, and IDs', '#8B5CF6'),
  ('medical', 'Medical Document', 'Health records, prescription scans, or lab tests', '#EC4899'),
  ('personal', 'Personal', 'General archives, letters, or household scans', '#F59E0B'),
  ('other', 'Other', 'Unsorted or custom category types', '#6B7280')
on conflict (key) do update set 
  display_name = excluded.display_name,
  description = excluded.description,
  color_code = excluded.color_code;

-- ----------------------------------------------------
-- Triggers for Auto-creating Profile Row on Signup
-- ----------------------------------------------------
create or replace function public.handle_new_user()
returns trigger as $$
declare
  default_family_id uuid;
  invited_family_id uuid;
begin
  -- Read invited family ID from signup metadata if provided
  begin
    invited_family_id := (new.raw_user_meta_data->>'family_id')::uuid;
  exception when others then
    invited_family_id := null;
  end;

  if invited_family_id is not null and exists (select 1 from public.families where id = invited_family_id) then
    -- User joins existing family as a member
    insert into public.users (id, email, role, family_id)
    values (new.id, new.email, 'member', invited_family_id);
  else
    -- Auto-create a family workspace and set user as admin
    insert into public.families (name)
    values (concat(new.email, ' Family Workspace'))
    returning id into default_family_id;

    insert into public.users (id, email, role, family_id)
    values (new.id, new.email, 'admin', default_family_id);
  end if;
  return new;
end;
$$ language plpgsql security definer;

create or replace trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
