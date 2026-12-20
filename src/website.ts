// The deployment script uses the same origin as the extension.
export const webOrigin = 'https://copyflow.lknzmzd.com'
export const webPattern = webOrigin + '/*'
export const webScript = 'copyflow-website-buttons'
const destinations = {
  library: 'index.html',
  new: 'index.html?new',
  templates: 'index.html?templates',
  settings: 'index.html?settings',
}
export function localDestination(action: unknown) {
  return typeof action === 'string' && Object.hasOwn(destinations, action)
    ? destinations[action as keyof typeof destinations]
    : undefined
}
export function isWebsite(url: string) {
  try {
    const site = new URL(url)
    return (
      site.origin === webOrigin &&
      site.protocol === 'https:' &&
      (site.pathname === '/' || site.pathname === '/guide/')
    )
  } catch {
    return false
  }
}
