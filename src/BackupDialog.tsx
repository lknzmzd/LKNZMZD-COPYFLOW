import { useMemo, useState } from 'react'
import { Download, FileLock2, Import, ShieldCheck } from 'lucide-react'
import { Dialog } from './components'
import { makeBackup, minPassphrase, openBackup, planRestore, restore } from './backup'
import { read } from './storage'
import type { Library } from './model'
import type { Mutate } from './forms'

type Props = {
  mode: 'export' | 'import'
  state: Library
  change: Mutate
  back: () => void
  done: (status: string) => void
}

export function BackupDialog({ mode, state, change, back, done }: Props) {
  const exporting = mode === 'export'
  const [file, choose] = useState<File>()
  const [passphrase, setPassphrase] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [incoming, setIncoming] = useState<Awaited<ReturnType<typeof openBackup>>>()
  const plan = useMemo(() => incoming && planRestore(state, incoming), [state, incoming])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const cancel = () => {
    if (!busy) back()
  }
  async function submit() {
    if (busy) return
    setError('')
    setBusy(true)
    try {
      if (exporting) {
        if (confirmation !== passphrase) throw new Error('The passphrases do not match.')
        const blob = await makeBackup((await read()).clips, passphrase)
        const link = document.createElement('a')
        link.href = URL.createObjectURL(blob)
        link.download = 'Copyflow-' + new Date().toISOString().slice(0, 10) + '.copyflow'
        link.click()
        window.setTimeout(() => URL.revokeObjectURL(link.href), 30000)
        done('Backup download started')
      } else if (incoming && plan && plan.add.length) {
        const count = await change((s) => restore(s, incoming, plan))
        done(count === 1 ? '1 item restored' : count + ' items restored')
      } else if (!incoming && file) {
        setIncoming(await openBackup(file, passphrase))
        setPassphrase('')
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not complete the backup operation.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <Dialog
      title={exporting ? 'Export backup' : plan ? 'Review backup' : 'Restore backup'}
      close={cancel}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault()
          void submit()
        }}
        autoComplete="off"
      >
        {plan ? (
          <>
            <p className="localnote">
              <ShieldCheck />
              Existing items and settings stay unchanged. New items are added to this library.
            </p>
            <dl className="restoreSummary">
              <div className="setting">
                <dt>Items to add</dt>
                <dd>{plan.add.length}</dd>
              </div>
              <div className="setting">
                <dt>Duplicates skipped</dt>
                <dd>{plan.duplicates}</dd>
              </div>
              <div className="setting">
                <dt>Skipped by history limit</dt>
                <dd>{plan.overflow}</dd>
              </div>
            </dl>
            {plan.overflow > 0 && (
              <p>
                Only the newest unpinned clips that fit will be added. To make more room, raise the
                history limit in Settings and try again.
              </p>
            )}
            {!plan.add.length && <p>There are no new items to add.</p>}
          </>
        ) : (
          <>
            <p className="localnote">
              <FileLock2 />
              {exporting
                ? 'This encrypted file contains your clips, pins and templates. Settings and website permissions stay in this profile.'
                : 'Choose a .copyflow file and enter its passphrase. You can review the counts before importing.'}
            </p>
            {!exporting && (
              <label className="field">
                Backup file
                <input
                  type="file"
                  required
                  data-focus
                  accept=".copyflow"
                  disabled={busy}
                  onChange={(e) => {
                    choose(e.target.files?.[0])
                    setError('')
                  }}
                />
              </label>
            )}
            <label className="field">
              Backup passphrase
              <input
                type="password"
                autoComplete="new-password"
                data-focus={exporting ? '' : undefined}
                required
                minLength={minPassphrase}
                disabled={busy}
                value={passphrase}
                onChange={(e) => setPassphrase(e.target.value)}
              />
            </label>
            {exporting && (
              <>
                <p>Use at least 12 characters. Keep your passphrase safe. Copyflow cannot recover it.</p>
                <label className="field">
                  Confirm passphrase
                  <input
                    type="password"
                    autoComplete="new-password"
                    required
                    disabled={busy}
                    value={confirmation}
                    onChange={(e) => setConfirmation(e.target.value)}
                  />
                </label>
              </>
            )}
          </>
        )}
        {error && <p role="alert">{error}</p>}
        <div className="buttons">
          <button type="button" className="secondary" disabled={busy} onClick={cancel}>
            Cancel
          </button>
          <button
            className="primary"
            disabled={
              busy || (plan ? !plan.add.length : !passphrase || (exporting ? !confirmation : !file))
            }
          >
            {exporting ? <Download /> : <Import />}
            {busy
              ? 'Working…'
              : exporting
                ? 'Download backup'
                : plan
                  ? 'Restore items'
                  : 'Review backup'}
          </button>
        </div>
      </form>
    </Dialog>
  )
}
