// Node 20 compatibility for the OpenCode port. The page renderer uses Object.groupBy (Node 21+), and the remote
// OpenCode hosts may still run Node 20. Installed only when the runtime lacks it, so Node 22+ keeps its native one.
if (typeof Object.groupBy !== 'function') {
  Object.defineProperty(Object, 'groupBy', {
    configurable: true,
    writable: true,
    value(items, callback) {
      if (items == null) throw new TypeError('Object.groupBy called on null or undefined')
      if (typeof callback !== 'function') throw new TypeError('callback is not a function')
      const result = Object.create(null)
      let index = 0
      for (const item of items) {
        const key = callback(item, index++)
        if (!Object.prototype.hasOwnProperty.call(result, key)) result[key] = []
        result[key].push(item)
      }
      return result
    },
  })
}
if (typeof Map.groupBy !== 'function') {
  Object.defineProperty(Map, 'groupBy', {
    configurable: true,
    writable: true,
    value(items, callback) {
      if (items == null) throw new TypeError('Map.groupBy called on null or undefined')
      if (typeof callback !== 'function') throw new TypeError('callback is not a function')
      const result = new Map()
      let index = 0
      for (const item of items) {
        const key = callback(item, index++)
        if (!result.has(key)) result.set(key, [])
        result.get(key).push(item)
      }
      return result
    },
  })
}
