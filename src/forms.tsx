import { useEffect, useState } from 'react'
import {
  ArrowUpRight,
  Check,
  Copy,
  Download,
  Import,
  Pin,
  Plus,
  Trash2,
  X,
  ShieldCheck,
} from 'lucide-react'
import { BackupDialog } from './BackupDialog'
import { WebsiteSettings } from './WebsiteSettings'
import { Dialog, IconButton, FormatSelect } from './components'
import { extension } from './storage'
import { activeSite, addSite, removeSite, captureSites } from './sites'
import {
  fields,
  fill,
  format,
  maxLength,
  currentClip,
  setHistory,
  upsert,
  type Library,
  type Clip,
  type Format,
} from './model'

export type Mutate = <T>(fn: (state: Library) => T) => Promise<T>
type Close = { close: () => void }
export const message = (e: unknown) =>
  e instanceof Error ? e.message : 'Something went wrong. Please try again.'
export function Editor({
  clip,
  initialText,
  makeTemplate = false,
  close,
  change,
  select,
}: Close & {
  clip?: Clip
  initialText?: string
  makeTemplate?: boolean
  change: Mutate
  select: (clip: Clip, msg: string) => void
}) {
  const [title, setTitle] = useState(clip?.title ?? '')
  const [text, setText] = useState(clip?.text ?? initialText ?? '')
  const [pin, setPin] = useState(makeTemplate ? false : (clip?.pinned ?? false))
  const [template, setTemplate] = useState(makeTemplate || !!clip?.template)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const editing = clip && !makeTemplate
  async function submit() {
    if (busy) return
    setBusy(true)
    try {
      const data = await change((s) => {
        if (editing) currentClip(s, clip)
        return upsert(s, { id: editing ? clip.id : undefined, text, title, pinned: pin, template })
      })
      close()
      select(
        data.clip,
        data.duplicate ? 'Duplicate found · Kept one copy' : template ? 'Template saved' : 'Clip saved'
      )
    } catch (e) {
      setError(message(e))
      setBusy(false)
    }
  }
  const kind = template ? 'template' : 'clip'
  return (
    <Dialog
      title={makeTemplate && clip ? 'Save as template' : (editing ? 'Edit ' : 'New ') + kind}
      close={close}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault()
          void submit()
        }}
        onKeyDown={(e) => {
          if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
            e.preventDefault()
            e.currentTarget.requestSubmit()
          }
        }}
      >
        {!editing && !makeTemplate && (
          <div className="switcher">
            {['Clip', 'Template'].map((l, i) => (
              <button
                type="button"
                className={!!i === template ? 'on' : ''}
                key={l}
                onClick={() => setTemplate(!!i)}
              >
                {l}
              </button>
            ))}
          </div>
        )}
        <label className="field">
          Title {template ? '' : '(optional)'}
          <input
            value={title}
            required={template}
            pattern={template ? '.*\\S.*' : undefined}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={template ? 'e.g. Meeting follow-up' : 'e.g. Project notes'}
            maxLength={120}
          />
        </label>
        <label className="field">
          {template ? 'Template text' : 'Clip text'}
          <textarea
            data-focus
            required
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={
              template ? 'Hi {{name}}, thanks for joining today…' : 'Type or paste text here…'
            }
            rows={7}
          />
        </label>
        {template && (
          <p>
            Add a field with <code>{'{{name}}'}</code>. Fill it in each time you copy.
          </p>
        )}
        <label className="check">
          <input type="checkbox" checked={pin} onChange={(e) => setPin(e.target.checked)} />
          <Pin />
          Keep pinned
        </label>
        {text.length > maxLength && <p role="alert">This exceeds the 50,000 character limit.</p>}
        {error && <p role="alert">{error}</p>}
        <div className="buttons">
          <button type="button" className="secondary" onClick={close}>
            Cancel
          </button>
          <button disabled={busy || !text.trim() || text.length > maxLength} className="primary">
            <Check />
            Save {kind}
          </button>
        </div>
      </form>
    </Dialog>
  )
}
export function FillForm({
  clip,
  mode,
  copy,
  close,
}: Close & { clip: Clip; mode: Format; copy: (text: string) => void }) {
  const [values, set] = useState<Record<string, string>>({})
  const filled = fill(clip.text, values)
  const text = filled === undefined ? undefined : format(filled, mode)
  return (
    <Dialog title={clip.title || 'Fill template'} close={close}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (text !== undefined) copy(text)
        }}
      >
        {fields(clip.text).map((field, index) => (
          <label className="field" key={field}>
            {field}
            <input
              data-focus={index === 0 ? '' : undefined}
              required
              pattern=".*\S.*"
              autoComplete="off"
              value={Object.hasOwn(values, field) ? values[field] : ''}
              onChange={(e) => set({ ...values, [field]: e.target.value })}
            />
          </label>
        ))}
        {text === undefined ? (
          <p role="alert">This result exceeds 500,000 characters. Shorten a field to continue.</p>
        ) : (
          <div className="fillpreview">{text}</div>
        )}
        <p>These field values won’t be saved.</p>
        <div className="buttons">
          <button type="button" className="secondary" onClick={close}>
            Cancel
          </button>
          <button className="primary" disabled={text === undefined}>
            <Copy />
            Copy to clipboard
          </button>
        </div>
      </form>
    </Dialog>
  )
}
function CaptureSites() {
  const [site, setSite] = useState('')
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const [list, setList] = useState<chrome.scripting.RegisteredContentScript[]>([])
  useEffect(() => {
    activeSite()
      .then((s) => setSite((prev) => prev || s))
      .catch(() => {})
    captureSites()
      .then(setList)
      .catch(() => setStatus('Could not read site permissions.'))
  }, [])
  async function submit(remove?: chrome.scripting.RegisteredContentScript) {
    setBusy(true)
    try {
      if (remove) await removeSite(remove)
      else {
        await addSite(site)
        setSite('')
      }
      setStatus(remove ? 'Capture disabled.' : 'Capture enabled. Reload the website to start.')
    } catch (e) {
      setStatus(message(e))
    } finally {
      setBusy(false)
      captureSites()
        .then(setList)
        .catch(() => {})
    }
  }
  return (
    <section className="sites">
      <h3>Automatic capture</h3>
      <p>
        Enable this only on a trusted site. Copyflow saves selected text you copy, the site hostname and
        the time locally for search and reuse. This covers all paths and ports on that host and scheme.
        Avoid sites with private information.
      </p>
      <form
        className="siteform"
        onSubmit={(e) => {
          e.preventDefault()
          void submit()
        }}
      >
        <input
          placeholder="https://example.com"
          aria-label="Website"
          value={site}
          required
          onChange={(e) => setSite(e.target.value)}
        />
        <button className="secondary" disabled={busy || !site.trim()}>
          <Plus />
          Enable
        </button>
      </form>
      {status && <p role="status">{status}</p>}
      {list.map((s) => (
        <div className="site" key={s.id}>
          <span>{s.matches?.[0].slice(0, -2)}</span>
          <IconButton title="Disable capture" onClick={() => submit(s)}>
            <X />
          </IconButton>
        </div>
      ))}
    </section>
  )
}
export function Settings({
  state,
  change,
  close,
  notify,
}: Close & { state: Library; change: Mutate; notify: (s: string) => void }) {
  const [backup, setBackup] = useState<'export' | 'import'>()
  const [warning, warn] = useState<{ limit: number; reviewed: Library; count: number }>()
  const [error, setError] = useState('')
  const count = state.clips.filter((c) => !c.pinned && !c.template).length
  async function apply(n: number) {
    try {
      await change((s) => setHistory(s, warning?.reviewed ?? state, n))
      setError('')
      warn(undefined)
      if (!n) {
        close()
        notify('Unpinned clips cleared')
      }
    } catch (e) {
      setError(message(e))
    }
  }
  function cancelWarning() {
    setError('')
    warn(undefined)
  }
  if (backup)
    return (
      <BackupDialog
        mode={backup}
        state={state}
        change={change}
        back={() => setBackup(undefined)}
        done={(status) => {
          close()
          notify(status)
        }}
      />
    )
  if (warning)
    return (
      <Dialog title={warning.limit ? 'Reduce history?' : 'Clear history?'} close={cancelWarning}>
        <p>
          {warning.limit
            ? 'This permanently removes the oldest ' +
              (warning.count - warning.limit) +
              ' unpinned clips.'
            : 'This permanently deletes all unpinned clips.'}{' '}
          Pinned clips and templates are kept.
        </p>
        {error && <p role="alert">{error}</p>}
        <div className="buttons">
          <button className="secondary" onClick={cancelWarning}>
            Cancel
          </button>
          <button className="primary red" onClick={() => apply(warning.limit)}>
            Confirm
          </button>
        </div>
      </Dialog>
    )
  return (
    <Dialog title="Settings" close={close}>
      <p className="localnote">
        <ShieldCheck />
        Clips are encrypted locally with a key in this browser profile. Anyone using the profile can open
        them.
      </p>
      <div className="setting">
        <span>Default copy format</span>
        <FormatSelect
          mode={state.format}
          setMode={(v) => change((s) => (s.format = v)).catch((e) => setError(message(e)))}
        />
      </div>
      <p>Apply automatically when copying. Original clips are preserved.</p>
      <div className="setting">
        <span>History limit</span>
        <select
          aria-label="History limit"
          value={state.limit}
          onChange={(e) => {
            const n = Number(e.target.value)
            if (count > n) warn({ limit: n, reviewed: state, count })
            else void apply(n)
          }}
        >
          {[50, 100, 200, 500].map((n) => (
            <option key={n} value={n}>
              {n} clips
            </option>
          ))}
        </select>
      </div>
      <p>Pinned clips and templates don’t count toward the limit.</p>
      {extension ? (
        <>
          <WebsiteSettings />
          <CaptureSites />
        </>
      ) : (
        <p className="demoNote">
          This standalone preview includes example clips. Install the extension to enable automatic
          capture on chosen websites.
        </p>
      )}
      <section className="backups">
        <h3>Encrypted backups</h3>
        {extension && new URLSearchParams(location.search).has('popup') ? (
          <button
            className="lightButton"
            onClick={() => chrome.tabs.create({ url: chrome.runtime.getURL('index.html?settings') })}
          >
            Manage backups in the library <ArrowUpRight />
          </button>
        ) : (
          <>
            <p>Move clips and templates between profiles with a passphrase.</p>
            <div className="buttons">
              <button
                className="secondary"
                disabled={!state.clips.length}
                onClick={() => setBackup('export')}
              >
                <Download /> Export backup
              </button>
              <button className="secondary" onClick={() => setBackup('import')}>
                <Import /> Restore backup
              </button>
            </div>
          </>
        )}
      </section>
      {error && <p role="alert">{error}</p>}
      {extension && (
        <p>
          <a
            className="policyLink"
            target="_blank"
            rel="noopener noreferrer"
            href={chrome.runtime.getURL('privacy.html')}
          >
            Privacy and permissions
          </a>
        </p>
      )}
      <div className="buttons apart">
        <button
          className="secondary delete"
          disabled={!count}
          onClick={() => warn({ limit: 0, reviewed: state, count })}
        >
          <Trash2 />
          Clear history
        </button>
        <button className="primary" onClick={close}>
          Done
        </button>
      </div>
    </Dialog>
  )
}
export function Shortcuts({ close }: Close) {
  const keys = [
    ['Search', 'Ctrl / ⌘ K'],
    ['Move between clips', '↑ ↓'],
    ['Copy selected clip', 'Enter'],
    ['New clip', 'N'],
    ['Combine clips', 'M'],
    ['Pin or unpin', 'P'],
    ['Edit selected clip', 'E'],
    ['Save changes', 'Ctrl / ⌘ Enter'],
    ['Close or clear search', 'Esc'],
  ]
  if (extension) keys.push(['Open popup', 'Alt Shift C'], ['Open library', 'Alt Shift L'])
  return (
    <Dialog title="Keyboard shortcuts" close={close}>
      {keys.map(([text, key]) => (
        <div key={text} className="setting">
          <span>{text}</span>
          <kbd>{key}</kbd>
        </div>
      ))}
      {extension && <p>You can reassign the browser shortcuts at chrome://extensions/shortcuts.</p>}
    </Dialog>
  )
}
