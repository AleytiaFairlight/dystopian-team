export type AgentCache = 'hour' | 'short'

export const PORT: {
  canWake: boolean
  agentCache: { id: AgentCache; label: string }[]
  models: string[]
}
