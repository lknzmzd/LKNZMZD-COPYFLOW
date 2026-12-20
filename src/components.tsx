import { useEffect, useRef, type ReactNode } from 'react'
import {
  ArrowDownWideNarrow,
  Check,
  ChevronDown,
  ClipboardList,
  Copy,
  CopyCheck,
  Globe2,
  CodeXml,
  Link2,
  Mail,
  Palette,
  Type,
  LayoutTemplate,
  Pin,
  Pencil,
  Trash2,
  CalendarDays,
  WandSparkles,
  X,
  CornerDownLeft,
  ArrowLeft,
  LetterText,
} from 'lucide-react'
import { label, classify, format, formats, fields, type Clip, type Format, type Order } from './model'
import logo from './logo.svg'

export const typeIcons = { text: Type, link: Link2, code: CodeXml, email: Mail, color: Palette }
export function Brand() {
  return (
    <div className="brand">
      <img src={logo} alt="" width="43" height="43" />
      <div>
        Copyflow<small>LKNZMZD</small>
      </div>
    </div>
  )
}
export function Wave() {
  return (
    <svg
      className="waves"
      viewBox="0 0 240 155"
      fill="none"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="wave" x1="0" x2="1" y1="0" y2="0">
          <stop stopColor="#ffba78" />
          <stop offset=".48" stopColor="#fa7544" />
          <stop offset="1" stopColor="#ff9956" />
        </linearGradient>
      </defs>
      {Array.from({ length: 26 }, (_, i) => (
        <path
          key={i}
          d={
            'M -20 ' +
            (75 + i * 2.7) +
            ' C 59 ' +
            (-35 + i * 4.7) +
            ' 98 ' +
            (156 - i * 1.9) +
            ' 172 ' +
            (84 + i * 1.6) +
            ' S 250 ' +
            (-10 + i * 2.5) +
            ' 301 ' +
            (44 + i * 3.9)
          }
          stroke="url(#wave)"
          strokeWidth=".95"
          opacity={0.78 - i * 0.014}
        />
      ))}
    </svg>
  )
}
export function IconButton({
  title,
  children,
  onClick,
  active = false,
  danger = false,
}: {
  title: string
  children: ReactNode
  onClick: () => void
  active?: boolean
  danger?: boolean
}) {
  return (
    <button
      type="button"
      className={'iconButton ' + (active ? 'active ' : '') + (danger ? 'danger' : '')}
      onClick={onClick}
      title={title}
      aria-label={title}
    >
      {children}
    </button>
  )
}
export function ClipIcon({ item, badge = false }: { item: Clip; badge?: boolean }) {
  const k = classify(item.text)
  const Icon = item.template ? LayoutTemplate : typeIcons[k]
  return (
    <span className={'kind ' + (item.template ? 'template' : k) + (badge ? ' badge' : '')}>
      {k === 'color' && !item.template ? (
        <span className="swatch" style={{ backgroundColor: item.text.trim() }} />
      ) : (
        <Icon />
      )}
      {badge && (item.template ? 'Template' : label[k])}
    </span>
  )
}
export function Sort({ value, choose }: { value: Order; choose: (v: Order) => void }) {
  return (
    <label className="selectWrap sort">
      <ArrowDownWideNarrow />
      {value}
      <ChevronDown />
      <select aria-label="Sort clips" value={value} onChange={(e) => choose(e.target.value as Order)}>
        {['Newest first', 'Oldest first', 'Most copied', 'Title A–Z'].map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
    </label>
  )
}
export function FormatSelect({ mode, setMode }: { mode: Format; setMode: (f: Format) => void }) {
  return (
    <label className="selectWrap format">
      <WandSparkles />
      <span>{formats[mode]}</span>
      <ChevronDown />
      <select aria-label="Copy format" value={mode} onChange={(e) => setMode(e.target.value as Format)}>
        {Object.entries(formats).map(([v, t]) => (
          <option value={v} key={v}>
            {t}
          </option>
        ))}
      </select>
    </label>
  )
}
export function Dialog({
  title,
  close,
  children,
  className,
}: {
  title: string
  close: () => void
  children: ReactNode
  className?: string
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    el.querySelector<HTMLElement>('[data-focus]')?.focus()
    return () => el.close()
  }, [])
  return (
    <dialog
      className={className}
      aria-labelledby="modal-heading"
      ref={ref}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div className="sheet">
        <div className="sheetTitle">
          <h2 id="modal-heading">{title}</h2>
          <IconButton title="Close" onClick={close}>
            <X />
          </IconButton>
        </div>
        {children}
      </div>
    </dialog>
  )
}
export function day(ms: number) {
  const date = new Date(ms),
    today = new Date()
  if (date.toDateString() === today.toDateString()) return 'Today'
  today.setDate(today.getDate() - 1)
  if (date.toDateString() === today.toDateString()) return 'Yesterday'
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}
export function ago(ms: number) {
  const age = Math.floor((Date.now() - ms) / 60000)
  if (age < 1) return 'Just now'
  if (age < 60) return age + ' min ago'
  if (age < 1440) return Math.floor(age / 60) + ' hr ago'
  return new Date(ms).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
}
export function Details({
  item: c,
  mode,
  choose,
  onCopy,
  pin,
  edit,
  remove,
  template,
  copied,
  back,
}: {
  item: Clip
  mode: Format
  choose: (v: Format) => void
  onCopy: () => void
  pin: () => void
  edit: () => void
  remove: () => void
  template: () => void
  copied: boolean
  back: () => void
}) {
  const value = format(c.text, mode),
    type = classify(c.text)
  const useFields = c.template && fields(c.text).length > 0
  return (
    <>
      <div className="detailsHead">
        <span className="mobile">
          <IconButton title="Back to clips" onClick={back}>
            <ArrowLeft />
          </IconButton>
        </span>
        <h2>{c.template ? 'Template' : 'Clip'} details</h2>
        <IconButton title={c.pinned ? 'Unpin' : 'Pin'} onClick={pin} active={c.pinned}>
          {c.pinned ? <Pin fill="currentColor" className="tilt" /> : <Pin className="tilt" />}
        </IconButton>
        <IconButton title="Edit" onClick={edit}>
          <Pencil />
        </IconButton>
        <IconButton title="Delete" onClick={remove} danger>
          <Trash2 />
        </IconButton>
      </div>
      <div className="detailBody">
        <ClipIcon item={c} badge />
        {c.title && <h3>{c.title}</h3>}
        <div className="previewBox">
          {type === 'color' && !c.template && (
            <div className="bigSwatch" style={{ backgroundColor: c.text.trim() }} />
          )}
          <div className={'content ' + (type === 'code' ? 'mono' : '')} dir="auto" tabIndex={0}>
            {value}
          </div>
          <div className="formatBar">
            <FormatSelect mode={mode} setMode={choose} />
            <span>{[...value].length} chars</span>
          </div>
        </div>
        <button className="primary full" onClick={onCopy}>
          {copied ? <Check /> : <Copy />}
          {copied ? 'Copied!' : useFields ? 'Fill template' : 'Copy to clipboard'}
          <kbd>
            <CornerDownLeft />
          </kbd>
        </button>
        {!c.template && (
          <button className="secondary full" onClick={template}>
            <LayoutTemplate />
            Save as template
          </button>
        )}
        <section className="metadata">
          <h4>Information</h4>
          <dl>
            <div>
              <dt>
                <Globe2 />
                Source
              </dt>
              <dd>{c.source}</dd>
            </div>
            <div>
              <dt>
                <CalendarDays />
                Saved
              </dt>
              <dd>
                {day(c.created)},{' '}
                {new Date(c.created).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}
              </dd>
            </div>
            <div>
              <dt>
                <CopyCheck />
                Copied
              </dt>
              <dd>
                {c.copies} {c.copies === 1 ? 'time' : 'times'}
              </dd>
            </div>
            <div>
              <dt>
                <LetterText />
                Words
              </dt>
              <dd>{value.trim().split(/\s+/).length}</dd>
            </div>
          </dl>
        </section>
      </div>
    </>
  )
}
export function Blank({ children }: { children: ReactNode }) {
  return (
    <div className="blank">
      <span>
        <ClipboardList />
      </span>
      {children}
    </div>
  )
}
