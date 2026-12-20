import { expect, it } from 'vitest'
import { format } from '../src/model'

it('formats JSON without changing large IDs, exponents, duplicate keys or escapes', () => {
  const input = String.raw`{"id":9007199254740993,"low":1.2300e-12,"a":"\u0062","a":"value, with []"}`
  const output = format(input, 'json')
  expect(output).toContain('\n')
  expect(output).toContain('9007199254740993')
  expect(output).toContain('1.2300e-12')
  expect(output).toContain('\\u0062')
  expect(output.match(/"a"/g)).toHaveLength(2)
  expect(output).toContain('value, with []')
})
it('avoids changing unrelated query encodings while dropping trackers', () => {
  expect(format('https://Example.org/search?x=a%20b&gclid=q&y=~#frag', 'url')).toBe(
    'https://Example.org/search?x=a%20b&y=~#frag'
  )
  expect(format('https://example.org/p?%75tm_source=t&x=3&x=5#abc?utm_source=leave', 'url')).toBe(
    'https://example.org/p?x=3&x=5#abc?utm_source=leave'
  )
})
it('leaves deeply nested JSON as supplied to bound output', () => {
  const huge = '['.repeat(1200) + ']'.repeat(1200)
  expect(format(huge, 'json') === huge).toBe(true)
})
it('preserves string contents, escaped quotes, empty arrays and objects', () => {
  const s = JSON.stringify({ brackets: 'He said "yes" [{ , :', empty: [{}, []], space: '  a   b  ' })
  expect(format(s, 'json')).toBe(JSON.stringify(JSON.parse(s), null, 2))
})
