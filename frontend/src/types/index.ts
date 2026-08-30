// Shared TypeScript types for OLO AI Call Center Platform

// ─── Lead ───────────────────────────────────────────────────────
export type LeadStatus =
  | 'PENDING'
  | 'DIALING'
  | 'VOICEMAIL'
  | 'BUSY'
  | 'NO_ANSWER'
  | 'DISCONNECTED'
  | 'HUMAN_DETECTED'
  | 'INTERESTED'
  | 'CALLBACK'
  | 'DNC'
  | 'JUNK'

export interface Lead {
  id: number
  name: string | null
  phoneNumber: string
  company: string | null
  notes: string | null
  status: LeadStatus
  createdAt: string
  updatedAt: string
}

// ─── Agent ───────────────────────────────────────────────────────
export type AgentStatus = 'OFFLINE' | 'READY' | 'ON_CALL'

export interface Agent {
  id: number
  name: string
  extension: string
  rcUserId: string | null
  status: AgentStatus
}

// ─── Dialer ──────────────────────────────────────────────────────
export type DialerStatus = 'idle' | 'running' | 'paused' | 'stopped'

/// Which AI/telephony mode the dialer session uses.
export type DialerMode = 'SCREENER' | 'AI_AGENT'

export interface DialerStats {
  totalDialed: number
  humansFound: number
  callsLive: number
  queueLeft: number
}

// ─── Socket.io Event Payloads ────────────────────────────────────
export interface LiveHumanPayload {
  leadId: number
  name: string | null
  phoneNumber: string
  company: string | null
  notes: string | null
  sessionId?: string
  /// Set in AI Agent Mode — short call summary from Retell analysis
  callSummary?: string
  /// Which mode emitted this event (SCREENER = classic handoff, AI_AGENT = transfer)
  mode?: DialerMode
  retellCallId?: string
}

export interface StatsUpdatePayload {
  totalDialed: number
  humansFound: number
  callsLive: number
  queueLeft: number
  mode?: DialerMode
  agents: Array<{
    id: number
    name: string
    extension?: string
    status: AgentStatus
    dialed?: number
    humans?: number
    interested?: number
  }>
}

export interface CallEndedPayload {
  leadId: number
  duration: number // seconds
}

// ─── API Response Types ──────────────────────────────────────────
export interface PaginatedResponse<T> {
  data: T[]
  pagination: {
    page: number
    pageSize: number
    totalItems: number
    totalPages: number
  }
}

export interface LeadImportPreview {
  rows: Array<{
    name: string | null
    phoneNumber: string
    company: string | null
    notes: string | null
  }>
  totalCount: number
  duplicateCount: number
}

export interface DashboardSession {
  sessionId: number | null
  startedAt: string | null
  totalDialed: number
  humansFound: number
  hourlyBuckets: Array<{ hour: string; count: number }>
  conversionRate: number
  callbacksDue: number
}

export interface ActivityDay {
  date: string        // YYYY-MM-DD
  callCount: number
  totalSeconds: number
}

export interface ActivityResponse {
  activity: ActivityDay[]
}

export type DispositionType = 'INTERESTED' | 'CALLBACK' | 'DNC' | 'JUNK'

export interface DispositionRequest {
  disposition: DispositionType
  callbackTime?: string // ISO datetime string
}

// ─── Status Rules ────────────────────────────────────────────────
export type RuleAction =
  | 'SKIP_7_DAYS'
  | 'NOTIFY_MANAGER'
  | 'SCHEDULE_CALLBACK'
  | 'BLACKLIST'
  | 'REMOVE_FROM_QUEUE'
  | 'NONE'

export interface StatusRule {
  id: number
  statusKey: LeadStatus
  label: string
  emoji?: string
  keywords: string[]
  action: RuleAction
  isCustom: boolean
  isActive: boolean
}

export interface CallLogEntry {
  id: number
  lead: { name: string | null; phoneNumber: string; company: string | null }
  agent: { name: string } | null
  mode: DialerMode | null
  disposition: string | null
  callDuration: number | null
  calledAt: string
  transcript: string | null
  callAnalysis: Record<string, unknown> | null
}

// ─── Knowledge Base ──────────────────────────────────────────────
export type KBSection = 'pricing' | 'script' | 'objections' | 'company' | 'transfers'

export interface KnowledgeBase {
  id: number
  section: KBSection
  title: string
  content: string
  isActive: boolean
  createdAt: string
  updatedAt: string
}

// ─── Callbacks ───────────────────────────────────────────────────
export interface Callback {
  id: number
  leadId: number
  lead: { id: number; name: string | null; phoneNumber: string; company: string | null }
  agent: { id: number; name: string; extension: string } | null
  agentId: number | null
  scheduledFor: string
  status: 'PENDING' | 'DONE' | 'MISSED'
  notes: string | null
  createdAt: string
}

// ─── AI Monitor ──────────────────────────────────────────────────
export interface AILiveCall {
  leadId: number
  retellCallId: string
  lead: { name: string | null; phoneNumber: string; company: string | null; notes: string | null }
  transcript: string
  duration: number
  status: 'DIALING' | 'CONNECTED' | 'PITCHING' | 'CLOSING' | 'TRANSFERRING'
}

// ─── Classification ──────────────────────────────────────────────
export interface ClassificationResult {
  outcome: string
  confidence: number
  callbackTime: string | null
  interestLevel: 'HIGH' | 'MEDIUM' | 'LOW' | null
  keyMoment: string | null
  reasoning: string
}

// ─── New Socket Payloads ─────────────────────────────────────────
export interface AICallStartedPayload {
  leadId: number
  retellCallId: string
  lead: { name: string | null; phoneNumber: string; company: string | null; notes: string | null }
}

export interface AITranscriptUpdatePayload {
  leadId: number
  transcript: string
  duration: number
}

export interface StatusUpdatedPayload {
  leadId: number
  outcome: string
  confidence: number
  reasoning: string
}

export interface HotLeadPayload {
  lead: { id: number; name: string | null; phoneNumber: string; company: string | null }
  keyMoment: string | null
  interestLevel: 'HIGH' | 'MEDIUM' | 'LOW'
}

export interface CallbackDuePayload {
  callbackId: number
  lead: { name: string | null; phoneNumber: string }
  scheduledFor: string
  minutesUntilDue: number
}

export interface AITransferInitiatedPayload {
  retellCallId: string
  agentId: number
}

export interface KnowledgeSyncedPayload {
  success: boolean
  agentId: string
}
