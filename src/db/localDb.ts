import Dexie, { type Table } from 'dexie';
import type {
  Employee,
  Team,
  Project,
  AttendanceRecord,
  PettyCashFloat,
  PettyCashTransaction,
  ToolIssue,
  Tool,
  PpeIssue,
  PpeCatalogItem,
  AdvanceRequest,
  JobCard,
  QueuedWrite,
} from '../types/domain';

/**
 * Local-first store. Every screen reads from here, never directly from Supabase.
 * Reads are near-instant regardless of connectivity; writes land here first,
 * then get pushed to Supabase by the sync engine (see sync.ts).
 */
class LocalDb extends Dexie {
  employees!: Table<Employee, string>;
  teams!: Table<Team, string>;
  projects!: Table<Project, string>;
  attendance!: Table<AttendanceRecord, string>;
  pettyCashFloats!: Table<PettyCashFloat, string>;
  pettyCashTx!: Table<PettyCashTransaction, string>;
  toolIssues!: Table<ToolIssue, string>;
  tools!: Table<Tool, string>;
  ppeIssues!: Table<PpeIssue, string>;
  ppeCatalog!: Table<PpeCatalogItem, string>;
  advanceRequests!: Table<AdvanceRequest, string>;
  jobCards!: Table<JobCard, string>;
  writeQueue!: Table<QueuedWrite, string>;

  constructor() {
    super('telecom-ops');
    this.version(1).stores({
      employees: 'id, name, role, active',
      teams: 'id, name, lead_employee_id',
      projects: 'id, name, status',
      attendance: 'id, employee_id, project_id, clock_in, synced_at',
      pettyCashTx: 'id, float_id, status, synced_at',
      toolIssues: 'id, tool_id, employee_id, returned_at',
      ppeIssues: 'id, employee_id, ppe_item_id, expiry_date',
      advanceRequests: 'id, employee_id, status, synced_at',
      // local_id is the queue's own key; unsynced rows are found via synced_at == null
      writeQueue: 'local_id, table, created_at',
    });

    // v2: added pettyCashFloats (Petty Cash module). Dexie migrates existing
    // local data automatically — no data loss for anyone already running v1.
    this.version(2).stores({
      pettyCashFloats: 'id, team_id, project_id, status',
    });

    // v3: added jobCards (Job Card module).
    this.version(3).stores({
      jobCards: 'id, job_card_no, customer_name, created_by, created_at',
    });

    // v4: added tools (asset register) and ppeCatalog (Tools & PPE module).
    this.version(4).stores({
      tools: 'id, asset_tag, status',
      ppeCatalog: 'id, item_name',
    });
  }
}

export const db = new LocalDb();
