export type AuthorityMode = 'ADVISORY' | 'AGENTIC' | 'AUTONOMOUS';
export type AgentStatus = 'ACTIVE' | 'AWAITING_APPROVAL' | 'IDLE' | 'PAUSED' | 'ERROR';

export interface ActivityEntry {
  id: string;
  timestamp: string;
  type: 'ADVISORY' | 'PROPOSAL' | 'APPROVED' | 'REJECTED' | 'AUTONOMOUS' | 'INTER-AGENT' | 'SYSTEM';
  summary: string;
  affected_entities: string[];
  rationale: string;
}

export interface Proposal {
  id: string;
  header: string;
  summary: string;
  affected_entities: string[];
  rationale: string;
  alternatives: string[];
  constraint_check_results: {
    rule: string;
    passed: boolean;
    message?: string;
  }[];
  expires_at: string;
}

export interface AgentState {
  id: string;
  name: string;
  domain: string;
  authority_mode: AuthorityMode;
  status: AgentStatus;
  last_action_utc: string;
  last_action: string;
  pending_approvals: number;
  current_task?: {
    description: string;
    authority_mode: AuthorityMode;
    start_time: string;
    affected_entities: string[];
  };
  proposal?: Proposal;
}
