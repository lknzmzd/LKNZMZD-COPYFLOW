import { useEffect, useState } from 'react'
import { Globe } from 'lucide-react'
import { setWebsite, websiteEnabled } from './sites'
import { webOrigin } from './website'
export function WebsiteSettings() {
  const [enabled, setEnabled] = useState(false)
  const [busy, setBusy] = useState(true)
  const [status, setStatus] = useState('')
  useEffect(() => {
    async function refresh() {
      try {
        setEnabled(await websiteEnabled())
      } catch {
        setStatus('Could not read website access.')
      } finally {
        setBusy(false)
      }
    }
    void refresh()
    window.addEventListener('focus', refresh)
    return () => window.removeEventListener('focus', refresh)
  }, [])
  async function toggle() {
    setBusy(true)
    try {
      await setWebsite(!enabled)
      setEnabled(!enabled)
      setStatus(
        enabled ? 'Website buttons are off.' : 'Enabled. Refresh any open Copyflow website tabs.'
      )
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Could not change website access.')
      setEnabled(await websiteEnabled().catch(() => false))
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="sites">
      <h3>Website buttons</h3>
      <p>
        Let {new URL(webOrigin).hostname} open the library, a new clip, templates or settings when you
        click a button. This does not share clips or enable automatic capture.
      </p>
      <div className="siteform">
        <button className="secondary" disabled={busy} onClick={toggle}>
          <Globe />
          {enabled ? 'Disable buttons' : 'Enable buttons'}
        </button>
        {enabled && (
          <a
            className="policyLink"
            target="_blank"
            rel="noopener noreferrer"
            href={webOrigin + '/#workspace'}
          >
            Open website
          </a>
        )}
      </div>
      {status && <p role="status">{status}</p>}
    </section>
  )
}
