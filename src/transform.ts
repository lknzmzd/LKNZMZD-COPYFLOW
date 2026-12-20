// Validate once, then indent the source tokens. Reserializing a parsed JS object
// can lose duplicate keys, numeric precision, escape sequences and key order.
export function indentJson(value: string): string {
  try {
    JSON.parse(value)
  } catch {
    return value
  }
  const tokens = value.match(/"(?:\\[\s\S]|[^"\\])*"|[{}\[\],:]|[^\s{}\[\],:"]+/g)
  if (!tokens) return value
  let out = '',
    depth = 0
  const line = () => '\n' + '  '.repeat(depth)
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i]
    if (t === '{' || t === '[') {
      out += t
      if (tokens[i + 1] === (t === '{' ? '}' : ']')) out += tokens[++i]
      else {
        if (++depth > 64) return value
        out += line()
      }
    } else if (t === '}' || t === ']') {
      depth--
      out += line() + t
    } else if (t === ',') out += ',' + line()
    else if (t === ':') out += ': '
    else out += t
    if (out.length > 500000) return value
  }
  return out
}
export function stripTracking(value: string): string {
  const s = value.trim()
  const hash = s.indexOf('#')
  const base = hash < 0 ? s : s.slice(0, hash)
  const q = base.indexOf('?')
  if (q < 0) return value
  const parts = base.slice(q + 1).split('&')
  const kept = parts.filter((pair) => {
    const key = pair.split('=', 1)[0]
    try {
      return !/^(?:utm_.*|fbclid|gclid|msclkid|dclid|mc_eid|mc_cid)$/i.test(decodeURIComponent(key))
    } catch {
      return true
    }
  })
  if (kept.length === parts.length) return value
  return base.slice(0, q) + (kept.length ? '?' + kept.join('&') : '') + s.slice(base.length)
}
