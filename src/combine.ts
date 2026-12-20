import { currentClip, format, type Clip, type Format, type Library } from './model'

export const separators = {
  line: 'New line',
  paragraph: 'Blank line',
  space: 'Space',
  comma: 'Comma',
  tab: 'Tab',
  custom: 'Custom',
}
export type Separator = keyof typeof separators
const between = { line: '\n', paragraph: '\n\n', space: ' ', comma: ', ', tab: '\t' }

export function combine(clips: Clip[], mode: Format, separator: Separator, custom: string) {
  const joiner = separator === 'custom' ? custom : between[separator]
  const parts: string[] = []
  let length = 0
  for (const clip of clips) {
    // Cleanup and URL formatting apply to each source separately.
    const piece = format(clip.text, mode)
    length += piece.length + (parts.length ? joiner.length : 0)
    if (length > 500000) return undefined
    parts.push(piece)
  }
  return parts.join(joiner)
}

export function moveClip(clips: Clip[], from: number, by: -1 | 1) {
  const to = from + by
  if (!clips[from] || !clips[to]) return clips
  const next = [...clips]
  next[to] = clips[from]
  next[from] = clips[to]
  return next
}

// Run inside the shared storage transaction. Saving a combined clip should
// never evict a source or an unrelated item from a full history.
export function saveCombined<T>(s: Library, sources: Clip[], save: (state: Library) => T) {
  for (const clip of sources) currentClip(s, clip)
  // Temporarily skip automatic pruning, even when timestamps put the new
  // clip last. Commit only when the complete history still fits.
  const draft = { ...s, limit: Infinity, clips: s.clips.map((c) => ({ ...c })) }
  const result = save(draft)
  if (draft.clips.filter((c) => !c.pinned && !c.template).length > s.limit) {
    throw new Error(
      'History is full. Pin the new clip or save it as a template to keep all existing clips.'
    )
  }
  s.clips = draft.clips
  return result
}
