export type Session = {
  id: string
  parentID?: string
  fork?: { sessionID: string }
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

type Methods = Record<string, (input: Record<string, string>) => Promise<object>>

export type People = {
  users: Record<string, string>
  agents: { id: string; type: string; cwd: string; status: 'running' | 'completed' }[]
  keys: string[]
}

type Forums = {
  register: (given: { publicKey: string }) => Promise<{ isTaken: boolean }>
  ask: (given: { publicKey: string }) => Promise<unknown>
  vouch: (given: {
    code: string
    voucher: string
    signature: string
  }) => Promise<{ isTaken: boolean }>
  people: (given: { board: string }) => Promise<People>
}

type Colour = object | string

export type Theme = {
  text: {
    base: Colour
    muted: Colour
    feedback: Record<'info' | 'success' | 'warning' | 'error', { base: Colour }>
  }
  background: {
    raised: { high: Colour; max: Colour }
    action: { primary: { focused: Colour; hovered: Colour } }
  }
}

export type Terminal = {
  theme: Theme
  renderer: { nativeScene: object }
  client: {
    rpc: (definition: object) => Forums
    session: {
      synthetic: (given: { sessionID: string; text: string }) => Promise<unknown>
      get: (given: { sessionID: string }) => Promise<Session>
      prompt: (given: { sessionID: string; text: string }) => Promise<unknown>
    }
  }
  data: { session: { root: (sessionID: string) => string | undefined } }
  keymap: {
    layer: (factory: () => { mode?: string; commands: TerminalCommand[] }) => void
  }
  ui: {
    slot: (given: { append: string; render: (panel: Panel) => unknown }) => void
    panel: { open: (name: string) => boolean }
    router: { current: () => { type: string; sessionID?: string } }
    toast: { show: (given: { message: string }) => void }
  }
}

export type Panel = {
  name: string
  sessionID: string
  width: number
  focused: boolean
  close: () => void
}

export type TerminalCommand = {
  id: string
  title: string
  bind?: string
  slash?: { name: string; arguments?: boolean }
  run: (input?: string) => unknown
}

export type Server = {
  rpc: { register: (definition: object, methods: Methods) => Promise<unknown> }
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
