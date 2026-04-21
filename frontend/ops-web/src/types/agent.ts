export type AuthorityMode = 'ADVISORY' | 'AGENTIC' | 'AUTONOMOUS';
export type AgentStatus = 'ACTIVE' | 'IDLE' | 'ERROR';

export interface AgentState {
  id: string;
  name: string;
  domain: string;
  authority_mode: AuthorityMode;
  status: AgentStatus;
  last_action_utc: string;
  last_action: string;
  pending_approvals: number;
}
