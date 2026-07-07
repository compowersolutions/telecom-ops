// Core domain types — mirror the Supabase/Postgres schema in supabase/schema.sql

export type Role = 'admin' | 'supervisor' | 'field';

export interface Employee {
  id: string;
  user_id?: string;
  name: string;
  phone: string;
  role: Role;
  hire_date: string;
  active: boolean;
}

export interface Team {
  id: string;
  name: string;
  lead_employee_id: string;
}

export interface TeamMember {
  team_id: string;
  employee_id: string;
}

export interface Project {
  id: string;
  name: string;
  client: string;
  site_lat: number;
  site_lng: number;
  geofence_radius_m: number;
  status: 'planned' | 'active' | 'complete';
}

export interface Deployment {
  id: string;
  team_id: string;
  project_id: string;
  start_date: string;
  end_date: string | null;
}

export type ClockMethod = 'gps' | 'manual';

export interface AttendanceRecord {
  id: string;
  employee_id: string;
  project_id: string;
  clock_in: string;
  clock_out: string | null;
  gps_lat: number | null;
  gps_lng: number | null;
  method: ClockMethod;
  manual_reason: string | null;
  photo_url: string | null;
  synced_at: string | null; // null = still queued locally
}

export interface PettyCashFloat {
  id: string;
  team_id: string;
  project_id: string;
  opened_amount: number;
  status: 'open' | 'closed';
}

export interface PettyCashTransaction {
  id: string;
  float_id: string;
  amount: number;
  category: string;
  receipt_url: string | null;
  submitted_by: string;
  approved_by: string | null;
  status: 'pending' | 'approved' | 'rejected';
  synced_at: string | null;
}

export interface Tool {
  id: string;
  asset_tag: string;
  name: string;
  condition: 'good' | 'fair' | 'poor';
  status: 'available' | 'issued' | 'retired';
}

export interface ToolIssue {
  id: string;
  tool_id: string;
  employee_id: string;
  issued_at: string;
  expected_return: string | null;
  returned_at: string | null;
  condition_out: string;
  condition_in: string | null;
}

export interface PpeCatalogItem {
  id: string;
  item_name: string;
  required_for_role: Role[];
}

export interface PpeIssue {
  id: string;
  employee_id: string;
  ppe_item_id: string;
  issued_at: string;
  expiry_date: string | null;
  condition: 'good' | 'worn' | 'expired';
}

export interface PpeComplianceStatus {
  employee_id: string;
  missing_items: string[];
  expired_items: string[];
  compliant: boolean;
}

export interface AdvanceRequest {
  id: string;
  employee_id: string;
  amount: number;
  signature_data_url: string | null;
  approved_by: string | null;
  status: 'pending' | 'approved' | 'rejected';
  payroll_period_id: string | null;
  synced_at: string | null;
}

export interface JobCard {
  id: string;
  job_card_no: string;

  // Tab 1 — Job info
  customer_name: string;
  phone_number: string;
  site_name_location: string;

  // Tab 2 — Equipment details
  equipment_name: string;
  equipment_serial_no: string;
  engine_make: string;
  engine_serial_no: string;
  alternator_make: string;
  alternator_serial_no: string;
  controller_make_model: string;
  battery_make: string;
  battery_install_date: string | null;

  // Tab 3 — Fault / work report
  fault_reported_by: string;
  fault_description: string;
  observation: string;
  works_done: string;
  resolution: string;
  parts_used: string;
  remarks: string;

  // Tab 4 — Customer acceptance
  fault_resolved: boolean | null;
  spares_confirmed: boolean;
  customer_signee_name: string;
  signature_data_url: string | null;

  created_by: string;
  created_at: string;
  synced_at: string | null;
}
export interface QueuedWrite<T = unknown> {
  local_id: string;
  table: string;
  op: 'insert' | 'update';
  payload: T;
  created_at: string;
  attempts: number;
}
