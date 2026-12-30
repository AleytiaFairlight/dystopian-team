const text = { type: 'string' }

const method = (...names: string[]) => ({
  input: {
    type: 'object',
    properties: Object.fromEntries(names.map(name => [name, text])),
    required: names,
  },
  output: { type: 'object' },
})

export const FORUM = {
  id: 'dystopian-team',
  methods: {
    register: method('publicKey'),
    ask: method('publicKey'),
    vouch: method('code', 'voucher', 'signature'),
    people: method('board'),
  },
  events: {},
}
