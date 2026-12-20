import { useMemo, useRef, useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Copy,
  ListChecks,
  Pin,
  Plus,
  Search,
  X,
} from 'lucide-react'
import { ClipIcon, Dialog, IconButton, FormatSelect } from './components'
import { Editor, type Mutate } from './forms'
import { combine, moveClip, saveCombined, separators, type Separator } from './combine'
import { displayTitle, maxLength, queryClips, synopsis, type Clip, type Library } from './model'

type Props = {
  state: Library
  change: Mutate
  close: () => void
  copy: (clips: Clip[], text: string) => Promise<void>
  select: (clip: Clip, status: string) => void
}

export function CombineDialog({ state, change, close, copy, select }: Props) {
  const [picked, setPicked] = useState<Clip[]>([])
  const [term, search] = useState('')
  const [pinned, setPinned] = useState(false)
  const [review, setReview] = useState(false)
  const [separator, setSeparator] = useState<Separator>('line')
  const [custom, setCustom] = useState('')
  const [mode, setMode] = useState(state.format)
  const [draft, setDraft] = useState<string>()
  const [busy, setBusy] = useState(false)
  const list = useRef<HTMLDivElement>(null)
  const matches = useMemo(
    () => queryClips(state.clips, 'all', term, 'Newest first').filter((clip) => !pinned || clip.pinned),
    [state.clips, term, pinned]
  )
  const active = useMemo(() => {
    const current = new Map(state.clips.map((c) => [c.id, c]))
    return picked
      .filter((item) => {
        const c = current.get(item.id)
        return c && !c.template && c.title === item.title && c.text === item.text
      })
      .map((item) => current.get(item.id)!)
  }, [state.clips, picked])
  const stale = active.length !== picked.length
  const positions = new Map(active.map((clip, i) => [clip.id, i + 1]))
  const output = useMemo(
    () => combine(active, mode, separator, custom),
    [active, mode, separator, custom]
  )
  const ready = active.length >= 2 && output !== undefined && !busy && !stale
  function toggle(clip: Clip) {
    setPicked(positions.has(clip.id) ? active.filter((c) => c.id !== clip.id) : [...active, clip])
  }
  if (draft !== undefined)
    return (
      <Editor
        initialText={draft}
        change={(fn) => change((s) => saveCombined(s, picked, fn))}
        close={() => setDraft(undefined)}
        select={(clip, status) => {
          close()
          select(clip, status)
        }}
      />
    )
  const pick = (
    <section className="pickPane">
      <div className="findSources">
        <div className="search">
          <Search />
          <input
            aria-label="Find clips to combine"
            data-focus
            placeholder="Find clips…"
            value={term}
            onChange={(e) => {
              search(e.target.value)
              list.current?.scrollTo(0, 0)
            }}
          />
          {term && (
            <IconButton title="Reset search" onClick={() => search('')}>
              <X />
            </IconButton>
          )}
        </div>
        <button
          className="pinFilter"
          aria-label="Pinned only"
          aria-pressed={pinned}
          title="Pinned only"
          onClick={() => {
            setPinned(!pinned)
            list.current?.scrollTo(0, 0)
          }}
        >
          <Pin />
        </button>
      </div>
      <div className="sourceList" ref={list} role="group" aria-label="Available clips">
        {matches.map((c) => {
          const position = positions.get(c.id)
          return (
            <button
              key={c.id}
              aria-pressed={!!position}
              className="sourceRow"
              onClick={() => toggle(c)}
              aria-label={'Select ' + displayTitle(c)}
            >
              <ClipIcon item={c} />
              <span className="sourceSummary">
                <strong>{displayTitle(c)}</strong>
                <span>{synopsis(c).slice(0, 100)}</span>
              </span>
              <span className="pickIndex">{position ?? <Plus />}</span>
            </button>
          )
        })}
        {!matches.length && (
          <p className="noCandidates">
            {pinned
              ? 'No matching pins. Turn off the pin filter to see all clips.'
              : 'No clips found. Try a different search.'}
          </p>
        )}
      </div>
      <button
        className="primary narrowOnly reviewButton"
        disabled={active.length < 2}
        onClick={() => setReview(true)}
      >
        Review selection ({active.length}) <ChevronRight />
      </button>
    </section>
  )
  return (
    <Dialog
      title="Combine clips"
      close={() => {
        if (!busy) close()
      }}
      className="combineDialog"
    >
      {stale && (
        <div className="sourceWarning" role="alert">
          A selected clip changed or was deleted. Review the remaining clips.
          <button onClick={() => setPicked(active)}>Dismiss</button>
        </div>
      )}
      <div className={'combineBody' + (review ? ' reviewing' : '')}>
        {pick}
        <section className="reviewPane">
          <div className="orderHeading">
            <button className="narrowOnly" onClick={() => setReview(false)}>
              <ChevronLeft /> Choose clips
            </button>
            <strong aria-live="polite">{active.length} selected</strong>
            {active.length > 0 && (
              <button
                className="clearPicks"
                onClick={() => {
                  setPicked([])
                  setReview(false)
                }}
              >
                Clear
              </button>
            )}
          </div>
          {active.length ? (
            <ol className="orderList">
              {active.map((c, i) => (
                <li key={c.id}>
                  <span className="pickIndex">{i + 1}</span>
                  <span className="orderTitle" title={displayTitle(c)}>
                    {displayTitle(c)}
                  </span>
                  <button
                    type="button"
                    className="iconButton"
                    aria-label={'Move ' + displayTitle(c) + ' up'}
                    title="Move up"
                    disabled={!i}
                    onClick={() => setPicked(moveClip(active, i, -1))}
                  >
                    <ArrowUp />
                  </button>
                  <button
                    type="button"
                    className="iconButton"
                    aria-label={'Move ' + displayTitle(c) + ' down'}
                    title="Move down"
                    disabled={i === active.length - 1}
                    onClick={() => setPicked(moveClip(active, i, 1))}
                  >
                    <ArrowDown />
                  </button>
                  <IconButton title={'Remove ' + displayTitle(c)} onClick={() => toggle(c)}>
                    <X />
                  </IconButton>
                </li>
              ))}
            </ol>
          ) : (
            <div className="combineIntro">
              <ListChecks />
              <h3>Pick two or more clips</h3>
              <p>Choose clips in the order you want. You can rearrange them here before copying.</p>
            </div>
          )}
          {active.length > 0 && (
            <>
              <div className="setting joinSetting">
                <label htmlFor="clip-separator">Separator</label>
                <select
                  id="clip-separator"
                  value={separator}
                  onChange={(e) => setSeparator(e.target.value as Separator)}
                >
                  {Object.entries(separators).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
              {separator === 'custom' && (
                <label className="field customSeparator">
                  <input
                    placeholder="Leave empty for no separator"
                    aria-label="Custom separator"
                    maxLength={80}
                    value={custom}
                    onChange={(e) => setCustom(e.target.value)}
                  />
                </label>
              )}
              <div className="previewBox">
                <div className="content" dir="auto" tabIndex={0} aria-label="Combined preview">
                  {output ??
                    'This result exceeds 500,000 characters. Remove clips or change the format.'}
                </div>
                <div className="formatBar">
                  <FormatSelect mode={mode} setMode={setMode} />
                  <span>{output === undefined ? 'Too long' : [...output].length + ' chars'}</span>
                </div>
              </div>
              {output !== undefined && output.length > maxLength && (
                <p>To save a clip, shorten the result to 50,000 characters.</p>
              )}
            </>
          )}
          <div className="buttons combineActions">
            <button
              className="secondary"
              disabled={!ready || (output?.length ?? 0) > maxLength}
              onClick={() => {
                setPicked(active)
                setDraft(output)
              }}
            >
              <Plus /> Save as clip
            </button>
            <button
              className="primary"
              disabled={!ready}
              onClick={async () => {
                if (ready && output !== undefined) {
                  setBusy(true)
                  try {
                    await copy(active, output)
                  } finally {
                    setBusy(false)
                  }
                }
              }}
            >
              <Copy /> Copy combined
            </button>
          </div>
        </section>
      </div>
    </Dialog>
  )
}
