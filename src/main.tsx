import { useLayoutEffect, useEffect, useMemo, useRef, useState, Fragment } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Plus,
  Search,
  Keyboard,
  Settings as Cog,
  Layers,
  Pin,
  Copy,
  LayoutTemplate,
  Menu,
  X,
  Check,
  ArrowUpRight,
  LayoutGrid,
  ListChecks,
  List,
  Maximize2,
  TriangleAlert,
  ClipboardPaste,
  MousePointer2,
  WandSparkles,
  CodeXml,
  Link2,
  Type,
} from 'lucide-react'
import { read, extension, subscribe, isTemporary, update } from './storage'
import {
  kinds,
  queryClips,
  displayTitle,
  synopsis,
  classify,
  fields,
  format,
  emptyLibrary,
  currentClip,
  prune,
  upsert,
  type Library,
  type Clip,
  type Order,
  type View,
  type Format,
} from './model'
import {
  Brand,
  Wave,
  IconButton,
  Sort,
  Blank,
  day,
  ago,
  ClipIcon,
  Details,
  Dialog,
  typeIcons,
} from './components'
import { Editor, FillForm, Shortcuts, Settings, message, type Mutate } from './forms'
import { CombineDialog } from './CombineDialog'
import { samples } from './sample'
import './style.css'
import './combine.css'

const params = new URLSearchParams(location.search)
const popup = params.has('popup')
const apple = /Mac|iPhone|iPad/.test(navigator.platform)
if (popup) document.documentElement.classList.add('popup')
const labels: Record<View, string> = {
  all: 'All clips',
  pinned: 'Pinned',
  templates: 'Templates',
  text: 'Text',
  link: 'Links',
  code: 'Code',
  email: 'Emails',
  color: 'Colors',
}
const icons = { all: Layers, pinned: Pin, templates: LayoutTemplate, ...typeIcons }
const top = ['all', 'pinned', 'templates'] as const
type Modal =
  | { type: 'editor'; clip?: Clip; template?: boolean }
  | { type: 'remove' | 'fill'; clip: Clip }
  | { type: 'shortcuts' | 'settings' | 'combine' }
  | { type: 'manual'; value: string }

async function writeText(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    const area = document.createElement('textarea')
    area.value = text
    area.className = 'copyFallback'
    const parent = document.querySelector('dialog[open]') || document.body
    const focused = document.activeElement
    parent.append(area)
    try {
      area.select()
      return document.execCommand('copy')
    } catch {
      return false
    } finally {
      area.remove()
      if (focused instanceof HTMLElement) focused.focus()
    }
  }
}
function WelcomeArt() {
  return (
    <div className="welcomeArt" aria-hidden="true">
      <i className="code">
        <CodeXml />
      </i>
      <i className="link">
        <Link2 />
      </i>
      <i className="text">
        <Type />
      </i>
    </div>
  )
}
function QuickCapture({ settings }: { settings: () => void }) {
  return (
    <section className="welcome">
      <h2>Quick capture</h2>
      <div>
        <ClipboardPaste />
        <h3>Paste a clip</h3>
        <p>
          Press <kbd>{apple ? '⌘' : 'Ctrl'} V</kbd> outside the search field to save text from any app.
        </p>
      </div>
      {extension && (
        <div>
          <MousePointer2 />
          <h3>Save a selection</h3>
          <p>
            Right-click selected text on a website and choose <strong>Save selection to Copyflow</strong>
            .
          </p>
        </div>
      )}
      <div>
        <WandSparkles />
        <h3>{extension ? 'Enable automatic capture' : 'Format on copy'}</h3>
        <p>
          {extension
            ? 'Capture is off by default. Choose which sites can save copied text.'
            : 'Choose a default format for copying text. Your original stays intact.'}
        </p>
        <button className="lightButton" onClick={settings}>
          Open settings
          <ArrowUpRight />
        </button>
      </div>
    </section>
  )
}
function App() {
  const [state, setState] = useState<Library>(emptyLibrary)
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)
  const [selected, setSelected] = useState<string>('')
  const [view, setView] = useState<View>(params.has('templates') ? 'templates' : 'all')
  const [term, search] = useState('')
  const [order, sort] = useState<Order>('Newest first')
  const [grid, setGrid] = useState(false)
  const [drawer, setDrawer] = useState(false)
  const [open, show] = useState(false)
  const [modal, setModal] = useState<Modal | null>(
    params.has('settings') ? { type: 'settings' } : params.has('new') ? { type: 'editor' } : null
  )
  const [choice, choose] = useState<{ id: string; mode: Format }>()
  const [toast, setToast] = useState('')
  const [copied, setCopied] = useState('')
  const [, tick] = useState(0)
  const searchRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const timer = useRef<number>(0)
  function notify(s: string, id = '') {
    setToast(s)
    setCopied(id)
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => {
      setToast('')
      setCopied('')
    }, 2100)
  }
  useEffect(() => {
    async function reload() {
      try {
        setState(await read(import.meta.env.MODE === 'store' || extension ? undefined : samples))
        setReady(true)
        setFailed(false)
      } catch {
        setFailed(true)
      }
    }
    void reload()
    const off = subscribe(reload)
    const clock = setInterval(() => tick((x) => x + 1), 30000)
    window.addEventListener('focus', reload)
    return () => {
      clearInterval(clock)
      off()
      window.removeEventListener('focus', reload)
      clearTimeout(timer.current)
    }
  }, [])
  const change: Mutate = async (fn) => {
    const { state: updated, result } = await update(fn)
    setState(updated)
    if (updated.format !== state.format) choose(undefined)
    return result
  }
  const clips = useMemo(
    () => queryClips(state.clips, view, term, order),
    [state.clips, view, term, order]
  )
  const counts = useMemo(() => {
    const counts: Record<View, number> = {
      all: 0,
      pinned: 0,
      templates: 0,
      text: 0,
      link: 0,
      code: 0,
      email: 0,
      color: 0,
    }
    for (const c of state.clips) {
      if (c.template) counts.templates++
      else {
        counts.all++
        counts[classify(c.text)]++
      }
      if (c.pinned) counts.pinned++
    }
    return counts
  }, [state.clips])
  const item = clips.find((c) => c.id === selected) ?? clips[0]
  const modeFor = (c: Clip) => (choice?.id === c.id ? choice.mode : state.format)
  function go(v: View) {
    setView(v)
    search('')
    setDrawer(false)
    show(false)
    setSelected('')
    choose(undefined)
    listRef.current?.scrollTo(0, 0)
  }
  function afterSave(c: Clip, msg: string) {
    go(c.template ? 'templates' : 'all')
    setSelected(c.id)
    notify(msg)
    requestAnimationFrame(() =>
      listRef.current?.querySelector('.selected')?.scrollIntoView({ block: 'nearest' })
    )
  }
  function newClip() {
    setModal({ type: 'editor', template: view === 'templates' })
  }
  function edit() {
    if (item) setModal({ type: 'editor', clip: item })
  }
  function pin(c: Clip) {
    change((s) => {
      const target = currentClip(s, c)
      target.pinned = !target.pinned
      if (!target.pinned) target.recent = Date.now()
      prune(s)
      return target.pinned
    })
      .then((p) => {
        notify(p ? 'Pinned' : 'Unpinned')
        if (!p && view === 'pinned') show(false)
      })
      .catch((e) => notify(message(e)))
  }
  function remove(c: Clip) {
    change((s) => {
      currentClip(s, c)
      s.clips = s.clips.filter((i) => i.id !== c.id)
    })
      .then(() => {
        setModal(null)
        show(false)
        notify(c.template ? 'Template deleted' : 'Clip deleted')
      })
      .catch((e) => {
        setModal(null)
        notify(message(e))
      })
  }
  async function copy(c: Clip, value?: string) {
    if (value === undefined && c.template && fields(c.text).length) {
      setModal({ type: 'fill', clip: c })
      return
    }
    await copyText([c], value ?? format(c.text, modeFor(c)))
  }
  async function copyText(sources: Clip[], text: string) {
    if (!(await writeText(text))) {
      setModal({ type: 'manual', value: text })
      return
    }
    setModal(null)
    if (sources.length === 1) notify('Copied to clipboard', sources[0].id)
    else notify('Copied ' + sources.length + ' clips together')
    try {
      await change((s) => {
        const copiedText = new Map(sources.map((clip) => [clip.id, clip.text]))
        for (const clip of s.clips) if (copiedText.get(clip.id) === clip.text) clip.copies++
      })
    } catch {
      notify('Copied, but the count could not be saved.')
    }
  }
  useLayoutEffect(() => {
    function key(e: KeyboardEvent) {
      if (!ready || modal || e.isComposing) return
      if (e.key === 'Escape') {
        if (drawer) setDrawer(false)
        else if (open && matchMedia('(max-width:965px)').matches) show(false)
        else {
          search('')
          searchRef.current?.blur()
        }
        return
      }
      if (drawer) return
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        show(false)
        searchRef.current?.focus()
        searchRef.current?.select()
        return
      }
      if (e.ctrlKey || e.altKey || e.metaKey || e.target instanceof HTMLSelectElement) return
      if (item && ['ArrowUp', 'ArrowDown'].includes(e.key)) {
        e.preventDefault()
        const index = Math.max(
          0,
          Math.min(clips.length - 1, clips.indexOf(item) + (e.key === 'ArrowDown' ? 1 : -1))
        )
        setSelected(clips[index].id)
        requestAnimationFrame(() =>
          listRef.current?.querySelector('.selected')?.scrollIntoView({ block: 'nearest' })
        )
        return
      }
      if (
        e.key === 'Enter' &&
        item &&
        (!(e.target instanceof HTMLButtonElement) || e.target.classList.contains('choose'))
      ) {
        e.preventDefault()
        void copy(item)
        return
      }
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      if (e.key.toLowerCase() === 'n') newClip()
      if (e.key.toLowerCase() === 'm' && counts.all >= 2) setModal({ type: 'combine' })
      if (e.key.toLowerCase() === 'e') edit()
      if (e.key.toLowerCase() === 'p' && item) pin(item)
      if (e.key === '?') setModal({ type: 'shortcuts' })
    }
    function paste(e: ClipboardEvent) {
      if (
        modal ||
        drawer ||
        !ready ||
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      )
        return
      const text = e.clipboardData?.getData('text/plain')
      if (!text?.trim()) return
      e.preventDefault()
      change((s) => upsert(s, { text, title: '', template: false, source: 'Pasted text' }))
        .then(({ clip, duplicate }) =>
          afterSave(clip, duplicate ? 'Duplicate found · Kept one copy' : 'Clip saved')
        )
        .catch((err) => notify(message(err)))
    }
    window.addEventListener('keydown', key)
    window.addEventListener('paste', paste)
    return () => {
      window.removeEventListener('keydown', key)
      window.removeEventListener('paste', paste)
    }
  })
  const close = () => setModal(null)
  const nav = (v: View) => {
    const Icon = icons[v]
    return (
      <button
        key={v}
        className={'nav ' + v + (v === view ? ' current' : '')}
        aria-current={v === view ? 'page' : undefined}
        onClick={() => go(v)}
      >
        <Icon />
        {labels[v]}
        <span>{counts[v]}</span>
      </button>
    )
  }
  const settings = () => {
    setDrawer(false)
    setModal({ type: 'settings' })
  }
  const shortcuts = () => {
    setDrawer(false)
    setModal({ type: 'shortcuts' })
  }
  const expand = () =>
    extension
      ? chrome.tabs.create({ url: chrome.runtime.getURL('index.html') })
      : location.assign(location.pathname)
  const noClips = state.clips.length === 0
  const combineButton = counts.all >= 2 && (
    <button
      className="combineLauncher"
      aria-label="Combine clips"
      title="Combine clips (M)"
      onClick={() => setModal({ type: 'combine' })}
    >
      <ListChecks />
      <span>Combine</span>
    </button>
  )
  if (failed)
    return (
      <div className="blank">
        <TriangleAlert />
        <h2>Couldn’t open this library</h2>
        <p>Check browser storage and try again. Your saved data has not been overwritten.</p>
        <button className="secondary" onClick={() => location.reload()}>
          Retry
        </button>
      </div>
    )
  if (!ready) return <div className="blank">Opening Copyflow…</div>
  return (
    <div className={'app' + (open && item ? ' showDetail' : '')}>
      <header>
        <span className="mobile">
          <IconButton title="Menu" onClick={() => setDrawer(true)}>
            <Menu />
          </IconButton>
        </span>
        <Brand />
        <div className="search">
          <Search />
          <input
            ref={searchRef}
            placeholder={view === 'templates' ? 'Search templates…' : 'Search clips…'}
            aria-label="Search clips"
            value={term}
            onChange={(e) => {
              search(e.target.value)
              setSelected('')
              listRef.current?.scrollTo(0, 0)
            }}
          />
          {term ? (
            <IconButton
              title="Clear search"
              onClick={() => {
                search('')
                searchRef.current?.focus()
              }}
            >
              <X />
            </IconButton>
          ) : (
            <kbd>{apple ? '⌘' : 'Ctrl'} K</kbd>
          )}
        </div>
        <div className="headerEnd">
          <span
            className="status"
            title={
              isTemporary()
                ? 'No browser storage available'
                : extension
                  ? 'Saved in this Chrome profile'
                  : 'Offline preview with sample clips'
            }
          >
            <i />
            {isTemporary() ? 'Session only' : 'Local only'}
          </span>
          {popup && (
            <IconButton title="Open library in a tab" onClick={expand}>
              <Maximize2 />
            </IconButton>
          )}
          <button
            className="primary create"
            onClick={newClip}
            aria-label={view === 'templates' ? 'New template' : 'New clip'}
          >
            <Plus />
            <span>New {view === 'templates' ? 'template' : 'clip'}</span>
          </button>
        </div>
      </header>
      {drawer && <div className="scrim" onClick={() => setDrawer(false)} />}
      <aside className={'sidebar' + (drawer ? ' shown' : '')}>
        <div className="drawerHead">
          <Brand />
          <IconButton title="Close menu" onClick={() => setDrawer(false)}>
            <X />
          </IconButton>
        </div>
        <nav>
          <h4>Library</h4>
          {top.map(nav)}
          <div className="split" />
          <h4>Clip types</h4>
          {kinds.map(nav)}
        </nav>
        <div className="sideEnd">
          <Wave />
          <div className="utility">
            <button className="nav" onClick={shortcuts}>
              <Keyboard />
              Shortcuts<kbd>?</kbd>
            </button>
            <button className="nav" onClick={settings}>
              <Cog />
              Settings
            </button>
          </div>
        </div>
      </aside>
      <main>
        <div className="listHead">
          <h1>{labels[view]}</h1>
          {!popup && combineButton}
          <Sort
            value={order}
            choose={(o) => {
              sort(o)
              listRef.current?.scrollTo(0, 0)
            }}
          />
          <div className="toggle">
            <IconButton active={!grid} title="List view" onClick={() => setGrid(false)}>
              <List />
            </IconButton>
            <IconButton active={grid} title="Grid view" onClick={() => setGrid(true)}>
              <LayoutGrid />
            </IconButton>
          </div>
        </div>
        {popup && (
          <div className="poptabs">
            {top.map(nav)}
            <Sort value={order} choose={sort} />
          </div>
        )}
        <div className="scroll" ref={listRef}>
          <div className={'clips' + (grid ? ' grid' : '')}>
            {clips.map((c, index) => {
              const stamp = day(c.recent)
              const group = order === 'Newest first' || order === 'Oldest first'
              return (
                <Fragment key={c.id}>
                  {group && (!index || day(clips[index - 1].recent) !== stamp) && (
                    <div className="group">{stamp}</div>
                  )}
                  <article className={'row' + (item?.id === c.id ? ' selected' : '')}>
                    <button
                      className="choose"
                      aria-label={'Preview ' + displayTitle(c)}
                      onClick={() => {
                        setSelected(c.id)
                        show(true)
                      }}
                    >
                      <ClipIcon item={c} />
                      <span className="summary">
                        <span className="rowtitle">
                          <strong>{displayTitle(c)}</strong>
                          {c.pinned && <Pin className="tilt" aria-label="Pinned" fill="currentColor" />}
                        </span>
                        <span className={'synopsis ' + (classify(c.text) === 'code' ? 'mono' : '')}>
                          {synopsis(c).slice(0, 230)}
                        </span>
                      </span>
                      <span className="age">
                        {order === 'Most copied' ? c.copies + '×' : ago(c.recent)}
                      </span>
                    </button>
                    <IconButton title={'Copy ' + displayTitle(c)} onClick={() => copy(c)}>
                      {copied === c.id ? <Check className="done" /> : <Copy />}
                    </IconButton>
                  </article>
                </Fragment>
              )
            })}
          </div>
          {!clips.length && (
            <Blank>
              {noClips && view === 'all' && !term && <WelcomeArt />}
              <h2>
                {term
                  ? 'No results'
                  : view === 'pinned'
                    ? 'No pinned clips'
                    : view === 'templates'
                      ? 'Create a template'
                      : view === 'all'
                        ? 'Save your first clip'
                        : 'No ' + labels[view].toLowerCase() + ' clips'}
              </h2>
              <p>
                {term
                  ? 'Try another keyword or clear the search.'
                  : view === 'pinned'
                    ? 'Open a clip and press the pin icon to keep it here.'
                    : view === 'templates'
                      ? 'Use {{fields}} for details that change each time.'
                      : noClips && extension
                        ? popup
                          ? 'Paste text here or right-click a selection on a website and choose “Save selection to Copyflow”.'
                          : 'Keep useful text, links and code together in your local library. Add a clip or paste text here to begin.'
                        : 'Paste text here or add a new clip.'}
              </p>
              {term ? (
                <button className="secondary" onClick={() => search('')}>
                  Clear search
                </button>
              ) : view === 'pinned' ? (
                <button className="secondary" onClick={() => go('all')}>
                  View all clips
                </button>
              ) : (
                <button className="primary" onClick={newClip}>
                  <Plus />
                  {view === 'templates' ? 'Create template' : 'Add clip'}
                </button>
              )}
              {extension && noClips && view === 'all' && !term && (
                <button className="lightButton" onClick={settings}>
                  Set up automatic capture
                  <ArrowUpRight />
                </button>
              )}
            </Blank>
          )}
        </div>
        {popup && (
          <footer>
            <button onClick={settings}>
              <Cog />
              Settings
            </button>
            {combineButton}
            <button onClick={expand}>
              Open library
              <ArrowUpRight />
            </button>
          </footer>
        )}
      </main>
      <aside className="details">
        {item ? (
          <Details
            key={item.id}
            item={item}
            mode={modeFor(item)}
            choose={(mode) => choose({ id: item.id, mode })}
            onCopy={() => copy(item)}
            pin={() => pin(item)}
            edit={edit}
            remove={() => setModal({ type: 'remove', clip: item })}
            template={() => setModal({ type: 'editor', clip: item, template: true })}
            copied={copied === item.id}
            back={() => show(false)}
          />
        ) : noClips ? (
          <QuickCapture settings={settings} />
        ) : (
          <Blank>
            <h2>Clip details</h2>
            <p>Select a clip to preview, format or copy it.</p>
          </Blank>
        )}
      </aside>
      {toast && (
        <div role="status" className="toast">
          {copied ? <Check /> : null}
          {toast}
        </div>
      )}
      {modal?.type === 'editor' && (
        <Editor
          clip={modal.clip}
          makeTemplate={modal.template}
          close={close}
          change={change}
          select={afterSave}
        />
      )}
      {modal?.type === 'settings' && (
        <Settings state={state} change={change} close={close} notify={notify} />
      )}
      {modal?.type === 'combine' && (
        <CombineDialog state={state} change={change} close={close} copy={copyText} select={afterSave} />
      )}
      {modal?.type === 'shortcuts' && <Shortcuts close={close} />}
      {modal?.type === 'fill' && (
        <FillForm
          clip={modal.clip}
          mode={modeFor(modal.clip)}
          close={close}
          copy={(text) => copy(modal.clip, text)}
        />
      )}
      {modal?.type === 'remove' && (
        <Dialog title={'Delete ' + (modal.clip.template ? 'template' : 'clip') + '?'} close={close}>
          <p>“{displayTitle(modal.clip)}” will be permanently removed from this device.</p>
          <div className="buttons">
            <button className="secondary" onClick={close}>
              Cancel
            </button>
            <button className="primary red" onClick={() => remove(modal.clip)}>
              Delete
            </button>
          </div>
        </Dialog>
      )}
      {modal?.type === 'manual' && (
        <Dialog title="Copy manually" close={close}>
          <p>
            Clipboard access is unavailable here. Select the text and press {apple ? '⌘' : 'Ctrl'} + C.
          </p>
          <textarea
            data-focus
            readOnly
            rows={7}
            onFocus={(e) => e.target.select()}
            value={modal.value}
          />
          <div className="buttons">
            <button className="primary" onClick={close}>
              Done
            </button>
          </div>
        </Dialog>
      )}
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
