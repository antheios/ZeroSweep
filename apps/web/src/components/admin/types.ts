/**
 * Response shapes of the /platform/* API, as the services return them
 * (apps/api/src/modules/platform-ops and platform-control). Only fields the
 * admin screens read are declared; extra fields are ignored.
 */

// ---- shared ---------------------------------------------------------------

export interface HealthCheckEntry { status: string; detail?: string }
export type HealthChecks = Record<string, HealthCheckEntry>;

export const KILL_SWITCHES = ["SCAN_STARTS", "AI_WORKFLOWS", "INTEGRATION_SYNC", "REPORT_JOBS"] as const;
export type KillSwitchName = (typeof KILL_SWITCHES)[number];

export interface KillSwitchState { enabled: boolean; reason?: string; setById?: string; setAt?: string }
export interface RateLimits { freeScanPerHour: number; apiPerMinute: number; adminPerMinute: number }
export interface ControlState {
  maintenanceMode: boolean;
  signupsEnabled: boolean;
  maintenanceMessage?: string;
  killSwitches: Partial<Record<KillSwitchName, KillSwitchState>>;
  rateLimits?: RateLimits;
}

// ---- GET /platform/dashboard ----------------------------------------------

export interface WindowStat { cur: number; prev: number; deltaPct: number | null }
export interface RecentUser {
  id: string; name: string; email: string; organization: string | null; role: string | null;
  status: string; isPlatformAdmin: boolean; createdAt: string; lastLoginAt: string | null;
}
/** Money is in minor units (cents) and is never added across currencies. */
export interface RevenueCurrency {
  currency: string; paid30: number; paidPrev30: number; paidTotal: number; outstanding: number; invoices: number;
  byModel: Array<{ model: string; paid30: number }>;
}
/** Users, organizations, subscriptions and revenue. Absent on an API that predates it, and null when it could not be read. */
export interface DashboardBusiness {
  users: { byStatus: Record<string, number>; active30d: number; verified: number; platformAdmins: number };
  organizations: { byLifecycle: Record<string, number>; solo: number; teams: number; demo: number };
  subscriptions: { byStatus: Record<string, number>; byModel: Array<{ model: string; active: number }> };
  revenue: { currencies: RevenueCurrency[]; invoices: number; unpriced: number };
}
export interface DashboardData {
  generatedAt: string;
  counts: { organizations: number; users: number; workspaces: number; targets: number; scans: number; findings: number };
  windows: { users: WindowStat; scans: WindowStat; findings: WindowStat; organizations: WindowStat };
  business?: DashboardBusiness | null;
  /**
   * The days the series and the windows cover (added later: an API that predates it sends none, and the page then takes the
   * last 14 days with 7 against 7). `windowDays` is how long each "new in …" window is; `custom` is false for the default.
   */
  /** What the series and the "new in" windows cover. `from`/`to` are days ("2026-12-05", the default) or ISO instants (a picked span); `step` is what one point is (a day when absent); `windowMs` is how long a window is (windowDays days when absent). */
  range?: { from: string; to: string; days: number; step?: "day" | "hour"; windowDays: number; windowMs?: number; custom: boolean };
  /** The series, one entry per point of `range` (named for the default 14 days): `days` holds the start of each, a day or an instant. */
  series14d: {
    days: string[]; scans: number[]; findings: number[];
    // added later: an API that predates them leaves them out, and the chart then offers fewer series
    users?: number[]; organizations?: number[]; workspaces?: number[]; targets?: number[];
  };
  findingsBySeverity: Array<{ severity: string; count: number }>;
  scansByStatus: Record<string, number>;
  recentUsers: RecentUser[];
  health: { status: string; checks: HealthChecks };
}

// ---- GET /platform/overview, /slos, /deployments ---------------------------

export interface QueueRow {
  name: string; waiting: number; active: number; completed: number; failed: number; delayed: number;
  paused: boolean; oldestWaitingAgeMs: number | null;
  /**
   * false when the API could not read this queue (its counts are then
   * placeholders, not zeros that were measured). Absent on API versions that
   * predate the flag; absent means "treat as readable".
   */
  available?: boolean;
}
export interface WorkerRow {
  id: string; workerId: string; hostname: string; version: string; workerType: string;
  capabilities: string[]; activeJobs: number; status: "ONLINE" | "STALE" | "OFFLINE";
  heartbeatAgeMs: number; lastHeartbeat: string;
}
export interface ConfigViolation { group?: string; rule?: string; message?: string }
export interface DeploymentRecord {
  id: string; version: string; commit: string; build?: string | null; migrationVersion?: string | null;
  environment: string; status: string; notes?: string | null; startedAt: string; completedAt?: string | null;
}
export interface PlatformOverview {
  status: string;
  checks: HealthChecks;
  release: {
    version: string; commit: string; environment: string;
    recordedDeployment: { version: string; commit: string; status: string; migrationVersion: string | null; startedAt: string } | null;
  };
  control: ControlState;
  productionConfig: { mode: string; violations: ConfigViolation[]; legacyViolations: string[]; ok: boolean };
  queues: QueueRow[];
  workers: WorkerRow[];
  storage: { endpoint: string; status: string; note: string };
  ai: { status: string; serviceUrl: string };
  backups: { latest: { id: string; kind: string; status: string; startedAt: string; encrypted: boolean } | null };
  generatedAt: string;
}
/** Exactly the statuses the API's evaluateSli can return — there is no "at risk" tier. */
export type SloStatus = "OK" | "BREACHED" | "INSUFFICIENT_DATA";
export interface SloItem {
  name: string; kind: string; target: number; windowDays: number;
  result: {
    status: SloStatus | string; ratio: number | null; successes: number; total: number;
    windowDays: number;
    /** Fraction of the allowed failures still unspent; negative once breached; null when unmeasured. */
    errorBudgetRemaining: number | null;
  };
}

// ---- backups ---------------------------------------------------------------

export interface BackupRow {
  id: string; kind: string; status: string; sizeBytes: string | null; durationMs: number | null;
  checksumSha256: string | null; encrypted: boolean; startedAt: string; completedAt: string | null;
  retentionExpiresAt: string | null; errorSummary: string | null;
}
export type RestoreChecks = Partial<Record<
  "databaseConsistent" | "objectReferencesValid" | "reportAccessValid" | "findingHistoryPresent" | "tenantIsolationIntact",
  boolean
>>;
export interface RestoreRow {
  id: string; backupId: string; status: string; targetDatabase: string; isRestoreTest: boolean;
  startedAt: string; completedAt: string | null; errorSummary: string | null; validation: RestoreChecks | null;
}
export interface FailedJob {
  id: string; kind: string; attemptsMade: number; failedReason: string;
  /** Whether the API will accept an operator retry for this job kind. Absent on older API versions. */
  retryable?: boolean;
}

// ---- product control plane --------------------------------------------------

export interface OrgRow {
  id: string; name: string; slug: string; status: string; lifecycleStatus: string; legalHold: boolean;
  isDemo: boolean; region: string | null; createdAt: string; plan: { code: string | null; status: string } | null;
}
export interface OrgDetail extends OrgRow {
  workspaceCount: number; memberCount: number;
  trial: { status: string; expiresAt: string } | null;
  onboarding: { status: string; currentStep: string } | null;
}
export interface UserOrgRef {
  id: string; name: string | null; role: string; status: string;
}
export interface UserRow {
  id: string; name: string; email: string; status: string; isActive: boolean;
  isPlatformAdmin: boolean; emailVerified: boolean;
  createdAt: string; lastLoginAt: string | null; deletedAt: string | null;
  organizations: UserOrgRef[];
}
export interface UserDetail extends UserRow {
  termsAcceptedAt: string | null; termsVersion: string | null; activeSessions: number;
}
export interface PlanEntitlementRow {
  featureKey: string; enabled: boolean; limit: number | null; configuration?: Record<string, unknown> | null;
}
export interface PlanVersionRow {
  id: string; version: number; createdAt?: string; quotas: Record<string, number | null> | null;
  /** Only present when the API returns a version's entitlements with the plan list (older API versions do not). */
  entitlements?: PlanEntitlementRow[];
}
export interface PlanRow {
  id: string; code: string; name: string; description?: string | null; productMode: string; status: string;
  createdAt?: string; latestVersion: PlanVersionRow | null;
}
export interface SubscriptionRow {
  id: string; organizationId: string; status: string; planVersionId: string;
  startedAt?: string; currentPeriodStart?: string | null; currentPeriodEnd: string | null;
  trialEndsAt?: string | null; cancelAtPeriodEnd?: boolean; cancelledAt?: string | null;
  externalBillingReference?: string | null;
  planVersion?: { version?: number; plan?: { code: string; name?: string } } | null;
}
export interface TrialRow {
  id: string; organizationId: string; planVersionId?: string; status: string;
  startedAt?: string; expiresAt: string; conversionStatus?: string;
}
export interface LicenseRow {
  id: string; licenseId: string; organization?: string; edition: string; issuer?: string; status: string;
  organizationId: string | null; installedAt: string; validFrom?: string; expiresAt: string | null;
  entitlements?: Array<{ featureKey: string; enabled?: boolean }> | null;
}
export interface UsageRow { organizationId: string; metric: string; quantity: number; periodStart?: string; granularity?: string }
export interface FeatureRow {
  key: string; displayName: string; description: string; productDependency: string | null;
  technicalDependency: string; meteringStrategy: string; enforcementStrategy: string;
}
export interface BillingStatus { status: string; provider?: string | null; reason?: string }
export interface ReleaseInfo {
  version: string; productMode: string; billing: BillingStatus; licensingEnabled: boolean;
}
export interface SupportSession {
  id: string; organizationId: string; operatorId: string; reason: string; scope: { areas?: string[] } | null;
  status: string; tenantApproved: boolean; approvedById: string | null;
  startedAt: string | null; expiresAt: string; endedAt: string | null; createdAt: string;
}
export interface AuditRow {
  id: string; actorId: string | null; organizationId: string | null; action: string;
  resourceType: string; resourceId: string | null; metadata: Record<string, unknown> | null; createdAt: string;
}

/** GET /platform/revenue. Money is in minor units (cents) and is never added across currencies. */
export interface RevenueInvoiceLine {
  id: string; organizationId: string; organization: string; status: string; amountCents: number; provider: string;
  createdAt: string; periodEnd: string | null; ageDays: number;
}
export interface RevenueCurrencyReport {
  currency: string;
  monthly: number[];
  paid30: number; paidPrev30: number; paid12m: number; paidTotal: number; outstanding: number; invoices: number; paidInvoices12m: number;
  byModel: Array<{ model: string; paid30: number; paid12m: number }>;
  topOrganizations: Array<{ organizationId: string; name: string; paid12m: number; invoices: number; lastPaidAt: string }>;
  outstandingList: RevenueInvoiceLine[];
  recent: RevenueInvoiceLine[];
}
export interface RevenueReport {
  generatedAt: string;
  months: string[];
  currencies: RevenueCurrencyReport[];
  invoices: { total: number; unpriced: number; paid: number; outstanding: number; voided: number; truncated: boolean };
  subscriptions: {
    plans: Array<{ code: string; name: string; productMode: string; active: number; trialing: number; pastDue: number; ended: number }>;
    next14: { trialsEnding: number; renewals: number; endings: number };
    last30: { started: number; cancelled: number };
    pastDue: Array<{ organizationId: string; name: string; plan: string; currentPeriodEnd: string }>;
  };
}
