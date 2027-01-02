import type { Own } from '../../../core/port'

const SHORT_NAME = /sonnet|opus|haiku|fable/

export const startByShortName: Own['start'] = ({ agent: { model = '', ...agent }, run }) => {
  const short = SHORT_NAME.exec(model)?.[0]
  return run({ ...agent, ...(short && { model: short }) })
}
