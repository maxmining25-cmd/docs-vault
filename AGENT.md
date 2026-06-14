# Agent Prompt Template: DocVault (Personal & Family Document Management System)

> [!IMPORTANT]
> **To the Agent:** Review all Objective instructions, Tech Stack context, and Stop Conditions before executing any step.
> Confirm file paths, directories, and database tables match the project environment before writing or modifying files.

---

## 1. Project Objective
Create a premium, personal and family-shared web application (DocVault) that serves as a secure, centralized storage and organization system for scanned documents, receipts, and photos.
* **Core Capabilities:** 
  1. **Family Multi-Account Sharing:** Support for multiple user accounts grouped under family units. Admin users can view, invite, and manage family account permissions.
  2. **Telegram Ingestion:** Receive document files and photos sent to a private Telegram Bot and automatically ingest them.
  3. **Google Drive Storage:** Save all uploaded files securely in a dedicated Google Drive folder instead of local storage.
  4. **Folder View & 50-File Pagination:** Organize files in virtual folder directories. Apply a 50-file display limit per page, using pagination controls to manage larger volumes.
  5. **AI Classification & OCR:** Extract text from document scans using OCR, run it through an LLM to automatically categorize the documents (e.g., Invoices, Contracts, Identification, Medical, Receipts), and tag them.
  6. **Dynamic Previewing & Full-Text Search:** Render visual previews for PDF, PNG, and JPEG documents inside the web UI, complete with rotation and zoom controls.

---

## 2. Tech Stack & Environment
* **Frontend & Routing:** Next.js 15 App Router, TypeScript, Tailwind CSS v4, Lucide Icons, Framer Motion.
* **Database & Auth:** Supabase (Postgres) with Row Level Security (RLS) and Supabase Auth.
* **External Integrations:**
  - Google APIs Client (`googleapis`): For Google Drive storage.
  - Telegram Bot API: For webhook-based photo and document ingestion.
  - OCR & AI Classification: Gemini API (via `@google/genai`) for unified OCR + classification.
* **Hosting:** Vercel.

---

## 3. Architectural & Design Specifications

### UI/UX Design System
- **Modern Dashboard Aesthetics:** Elegant dark/light glassmorphic layout, using HSL-tailored css tokens, glowing accents, and smooth transitions.
- **Admin Settings Console:** Dedicated interface for admins to manage family invites, edit roles, and view membership lists.
- **Paginated Folder View:** Render virtual folder buckets with clean grid designs. Enforce a clean 50-item threshold with pagination indicators (Next/Previous/Page numbers) to avoid loading overhead.
- **Interactive Previews:** A sidebar or modal preview pane supporting PDF visualization, image manipulation (zoom, rotate, brightness adjustments for scans), and copyable extracted text.

### Core Business Logic
- **Family Sharing Authorization:**
  - Non-Admin members can only manage and view their own documents, or documents marked as "shared" under their `family_id`.
  - Admins have read/write access to all documents associated with their `family_id`, and can update user roles within their family group.
- **Pagination & Query Limits:** API endpoints and Supabase RPC queries must enforce a hard constraint limit of 50 documents per query, supplying metadata offset/cursor ranges for frontend navigation.
- **Upload & Storage Pipeline:**
  1. Telegram Bot receives photo/file -> triggers serverless API route webhook.
  2. Next.js server downloads file from Telegram API -> uploads it directly to Google Drive.
  3. Google Drive returns a `fileId` -> App saves document record in Supabase with `status = 'processing'`.

---

## 4. Database Schema (DDL) & Seeds

```sql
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
      select 1 from users 
      where users.id = auth.uid() 
      and users.role = 'admin' 
      and users.family_id = users.family_id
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
begin
  -- Auto-create a family workspace if this is the first user signing up
  -- or assign to a pending invitation (simplified fallback: create new family)
  insert into public.families (name)
  values (concat(new.email, ' Family Workspace'))
  returning id into default_family_id;

  insert into public.users (id, email, role, family_id)
  values (new.id, new.email, 'admin', default_family_id);
  return new;
end;
$$ language plpgsql security definer;

create or replace trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
```

---

## 5. Autonomy Rules & Safety Guidelines
1. **Incremental Modification:** Always run a local compiler or linter check (e.g. `npx tsc --noEmit` or `npm run build`) after code edits to catch syntax early.
2. **Exclusion Scope:** Do not write or edit any files outside of the project root directory.
3. **No Key Leaks:** Never hardcode sensitive credentials (e.g., `SUPABASE_SERVICE_ROLE_KEY`, `TELEGRAM_BOT_TOKEN`, `GOOGLE_DRIVE_CREDENTIALS`) into client-side code bundles.
4. **Destructive Safety Guards:** Stop and seek explicit confirmation from the user before executing destructive commands (e.g., `DROP` or `DELETE` database tables).

---

## 6. Project Clarifications & Open Decisions

### Family Enrollment Workflow
* **Current Assumption:** Admin users can manage and modify a family accounts list.
* **Proposed Implementation:** 
  - Admin users can generate an invitation link/code.
  - New family members entering that link/code during signup are automatically assigned the `member` role under that specific `family_id`.

### Google Drive Storage Organization
* **Current Assumption:** All uploaded documents go to Google Drive.
* **Proposed Implementation:** 
  - A single Google Drive service account/admin OAuth folder acts as the root repository.
  - Files are organized inside subfolders dynamically named by `family_id` to prevent cross-family document mixing and maintain clear structure.

### Virtual Folders vs. Physical Storage
* **Current Assumption:** Virtual folders inside the PostgreSQL database (tracked in the `folders` and `documents` tables) hold the files.
* **Proposed Implementation:** Folders are represented virtually in the DB. Renaming or moving files in the web interface updates the `folder_id` in Supabase without requiring slow Google Drive API folder restructuring.
