-- Fieldline schema — run in the Supabase SQL editor or via `supabase db push`.
-- Mirrors src/types/domain.ts. RLS policies assume auth.uid() maps 1:1 to an
-- employees.id via a `user_id` column — adjust to your auth setup if different.

create extension if not exists "uuid-ossp";

create type role as enum ('admin', 'supervisor', 'field');
create type project_status as enum ('planned', 'active', 'complete');
create type clock_method as enum ('gps', 'manual');
create type tx_status as enum ('pending', 'approved', 'rejected');
create type condition_grade as enum ('good', 'fair', 'poor');
create type ppe_condition as enum ('good', 'worn', 'expired');

create table employees (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users(id),
  name text not null,
  phone text,
  role role not null default 'field',
  hire_date date not null default current_date,
  active boolean not null default true
);

create table teams (
  id uuid primary key default uuid_generate_v4(),
  name text not null,
  lead_employee_id uuid references employees(id)
);

create table team_members (
  team_id uuid references teams(id) on delete cascade,
  employee_id uuid references employees(id) on delete cascade,
  primary key (team_id, employee_id)
);

create table projects (
  id uuid primary key default uuid_generate_v4(),
  name text not null,
  client text,
  site_lat double precision not null,
  site_lng double precision not null,
  geofence_radius_m int not null default 150,
  status project_status not null default 'planned'
);

create table deployments (
  id uuid primary key default uuid_generate_v4(),
  team_id uuid references teams(id),
  project_id uuid references projects(id),
  start_date date not null,
  end_date date
);

create table attendance_records (
  id uuid primary key default uuid_generate_v4(),
  employee_id uuid references employees(id),
  project_id uuid references projects(id),
  clock_in timestamptz not null,
  clock_out timestamptz,
  gps_lat double precision,
  gps_lng double precision,
  method clock_method not null,
  manual_reason text,
  photo_url text,
  synced_at timestamptz default now(),
  created_at timestamptz default now()
);

create table petty_cash_floats (
  id uuid primary key default uuid_generate_v4(),
  team_id uuid references teams(id),
  project_id uuid references projects(id),
  opened_amount numeric(12,2) not null,
  status text not null default 'open'
);

create table petty_cash_transactions (
  id uuid primary key default uuid_generate_v4(),
  float_id uuid references petty_cash_floats(id),
  amount numeric(12,2) not null,
  category text,
  receipt_url text,
  submitted_by uuid references employees(id),
  approved_by uuid references employees(id),
  status tx_status not null default 'pending',
  synced_at timestamptz default now(),
  created_at timestamptz default now()
);

create table invoices (
  id uuid primary key default uuid_generate_v4(),
  project_id uuid references projects(id),
  client text,
  status text not null default 'draft',
  issued_at date,
  due_at date
);

create table invoice_line_items (
  id uuid primary key default uuid_generate_v4(),
  invoice_id uuid references invoices(id) on delete cascade,
  description text not null,
  qty numeric(10,2) not null default 1,
  unit_price numeric(12,2) not null
);

create table materials_issues (
  id uuid primary key default uuid_generate_v4(),
  project_id uuid references projects(id),
  material_name text not null,
  qty numeric(10,2) not null,
  unit text,
  issued_to uuid references employees(id),
  issued_at timestamptz default now()
);

create table tools (
  id uuid primary key default uuid_generate_v4(),
  asset_tag text unique not null,
  name text not null,
  condition condition_grade not null default 'good',
  status text not null default 'available'
);

create table tool_issues (
  id uuid primary key default uuid_generate_v4(),
  tool_id uuid references tools(id),
  employee_id uuid references employees(id),
  issued_at timestamptz default now(),
  expected_return date,
  returned_at timestamptz,
  condition_out condition_grade not null,
  condition_in condition_grade
);

create table ppe_catalog (
  id uuid primary key default uuid_generate_v4(),
  item_name text not null,
  required_for_role role[] not null default '{}'
);

create table ppe_issues (
  id uuid primary key default uuid_generate_v4(),
  employee_id uuid references employees(id),
  ppe_item_id uuid references ppe_catalog(id),
  issued_at timestamptz default now(),
  expiry_date date,
  condition ppe_condition not null default 'good'
);

create table overtime_rules (
  id uuid primary key default uuid_generate_v4(),
  name text not null,
  rate_multiplier numeric(4,2) not null default 1.5,
  threshold_hours numeric(5,2) not null default 8
);

create table payroll_periods (
  id uuid primary key default uuid_generate_v4(),
  start_date date not null,
  end_date date not null,
  status text not null default 'open',
  exported_at timestamptz
);

create table advance_requests (
  id uuid primary key default uuid_generate_v4(),
  employee_id uuid references employees(id),
  amount numeric(12,2) not null,
  signature_data_url text,
  approved_by uuid references employees(id),
  status tx_status not null default 'pending',
  payroll_period_id uuid references payroll_periods(id),
  synced_at timestamptz default now(),
  created_at timestamptz default now()
);

create table job_cards (
  id uuid primary key default uuid_generate_v4(),
  job_card_no text unique not null,

  customer_name text not null,
  phone_number text,
  site_name_location text,

  equipment_name text,
  equipment_serial_no text,
  engine_make text,
  engine_serial_no text,
  alternator_make text,
  alternator_serial_no text,
  controller_make_model text,
  battery_make text,
  battery_install_date date,

  fault_reported_by text,
  fault_description text,
  observation text,
  works_done text,
  resolution text,
  parts_used text,
  remarks text,

  fault_resolved boolean,
  spares_confirmed boolean not null default false,
  customer_signee_name text,
  signature_data_url text,

  created_by uuid references employees(id),
  created_at timestamptz default now(),
  synced_at timestamptz default now()
);

alter table job_cards enable row level security;

create policy "admins full access - job cards"
  on job_cards for all
  using (current_employee_role() = 'admin');

create policy "create own job cards"
  on job_cards for insert
  with check (
    created_by in (select id from employees where user_id = auth.uid())
  );

create policy "read own or all as admin - job cards"
  on job_cards for select
  using (
    current_employee_role() = 'admin'
    or created_by in (select id from employees where user_id = auth.uid())
  );

create policy "update own job cards"
  on job_cards for update
  using (
    current_employee_role() = 'admin'
    or created_by in (select id from employees where user_id = auth.uid())
  );

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
-- Pattern: office admins see/do everything; supervisors see their own team's
-- data; field employees see only their own records. Adjust per table as the
-- app's exact access rules get refined.

alter table employees enable row level security;
alter table attendance_records enable row level security;
alter table petty_cash_transactions enable row level security;
alter table advance_requests enable row level security;

create or replace function current_employee_role() returns role as $$
  select role from employees where user_id = auth.uid()
$$ language sql stable security definer;

create policy "admins full access - employees"
  on employees for all
  using (current_employee_role() = 'admin');

create policy "self read - employees"
  on employees for select
  using (user_id = auth.uid());

-- Lets a newly signed-up user create their own employee row (defaults to
-- 'field' role — promote the first user to 'admin' manually, see README).
create policy "self insert - employees"
  on employees for insert
  with check (user_id = auth.uid());

create policy "admins and supervisors write attendance"
  on attendance_records for insert
  with check (current_employee_role() in ('admin', 'supervisor'));

create policy "read own or team attendance"
  on attendance_records for select
  using (
    current_employee_role() = 'admin'
    or employee_id in (select id from employees where user_id = auth.uid())
  );

-- Repeat similar read/write policies for petty_cash_transactions and
-- advance_requests once the approval-role rules are finalized (see the
-- open question about offline approval policy in the project spec).

create policy "admins full access - petty cash"
  on petty_cash_transactions for all
  using (current_employee_role() = 'admin');

create policy "submit own petty cash - insert"
  on petty_cash_transactions for insert
  with check (
    submitted_by in (select id from employees where user_id = auth.uid())
  );

create policy "read own submitted or all as admin - petty cash"
  on petty_cash_transactions for select
  using (
    current_employee_role() = 'admin'
    or submitted_by in (select id from employees where user_id = auth.uid())
  );

create policy "admins full access - advances"
  on advance_requests for all
  using (current_employee_role() = 'admin');

create policy "request own advance - insert"
  on advance_requests for insert
  with check (
    employee_id in (select id from employees where user_id = auth.uid())
  );

create policy "read own or all as admin - advances"
  on advance_requests for select
  using (
    current_employee_role() = 'admin'
    or employee_id in (select id from employees where user_id = auth.uid())
  );
