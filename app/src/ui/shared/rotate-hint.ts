// "Rotate your phone" banner above the dashboard tabs. CSS decides when it shows
// (narrow screens in portrait only); this just lets the visitor dismiss it for the session.
const KEY = 'hr-rotate-hint-dismissed'

export function initRotateHint(): void {
  const el = document.getElementById('rotate-hint')
  if (!el) return
  let dismissed = false
  try { dismissed = sessionStorage.getItem(KEY) === '1' } catch { /* storage blocked: just show it */ }
  if (dismissed) { el.classList.add('dismissed'); return }
  el.querySelector('.rotate-hint-close')?.addEventListener('click', () => {
    el.classList.add('dismissed')
    try { sessionStorage.setItem(KEY, '1') } catch { /* non-fatal */ }
  })
}
