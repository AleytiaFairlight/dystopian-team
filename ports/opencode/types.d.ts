export type Session = {
  id: string
  parentID?: string
  agent?: string
  location: { directory: string }
}

export type Content = { type: 'text'; text: string }

export type ToolCall = {
  tool: string
  codemode: boolean
  sessionID: string
  messageID: string
  input: Record<string, unknown>
}

export type ToolDone = ToolCall & {
  status: string
  result?: { content?: unknown[] }
}

export type ServerEvent = { type: string; data?: { sessionID?: string } }

export type Server = {
  session: {
    get: (given: { sessionID: string }) => Promise<Session>
    synthetic: (given: { sessionID: string; text: string }) => Promise<unknown>
    hook: (
      name: 'context',
      run: (event: { sessionID: string }) => Promise<void>,
    ) => Promise<unknown>
  }
  tool: {
    hook: ((name: 'execute.before', run: (event: ToolCall) => Promise<void>) => Promise<unknown>) &
      ((name: 'execute.after', run: (event: ToolDone) => Promise<void>) => Promise<unknown>)
  }
  shell: {
    hook: (
      name: 'create.before',
      run: (event: { env: Record<string, string | undefined> }) => void,
    ) => Promise<unknown>
  }
  event: { subscribe: (given: { signal: AbortSignal }) => AsyncIterable<ServerEvent> }
}
