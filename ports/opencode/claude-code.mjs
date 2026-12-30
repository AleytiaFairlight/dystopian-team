export const atom = (ref, initial) => ({ key: ref.key, initial })

export const read = async ($, one) => ($.state.has(one.key) ? $.state.get(one.key) : one.initial)

export const update = async ($, one, change) => {
  const next = change(await read($, one))
  $.state.set(one.key, next)
  return next
}
