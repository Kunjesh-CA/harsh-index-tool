// "Enjoying the tool?" pop-up: appears once per visitor, 30 seconds after the page loads,
// and offers one-click sharing to LinkedIn, X, WhatsApp and Facebook. Nothing is sent
// anywhere by this code; the share buttons simply open each site's own share page.

/** Seconds after page load before the pop-up appears. */
const DELAY_MS = 30_000
/** Set once the visitor has seen the pop-up, so it is not shown again in this browser. */
const STORAGE_KEY = 'hr-review-prompted'
/** Text pre-filled in the post (the page's address is added automatically). */
export const SHARE_TEXT =
  'I have been exploring Harsh Roongta\'s Index Research Tool: rolling returns, drawdowns and risk for Nifty 50, Nasdaq 100, Gold and a liquid fund. Worth a look:'

/** The page's own address, without any #hash or ?query the visitor may have. */
export function pageUrl(): string {
  return location.origin && location.origin !== 'null' ? location.origin + location.pathname : location.href
}

function alreadyPrompted(): boolean {
  try { return localStorage.getItem(STORAGE_KEY) === '1' } catch { return false }
}
function markPrompted(): void {
  try { localStorage.setItem(STORAGE_KEY, '1') } catch { /* storage blocked: may show again next visit */ }
}

function shareLinks(url: string): { label: string, cls: string, href: string }[] {
  const u = encodeURIComponent(url)
  const t = encodeURIComponent(SHARE_TEXT)
  return [
    { label: 'LinkedIn', cls: 'share-linkedin', href: `https://www.linkedin.com/sharing/share-offsite/?url=${u}` },
    { label: 'X (Twitter)', cls: 'share-x', href: `https://twitter.com/intent/tweet?text=${t}&url=${u}` },
    { label: 'WhatsApp', cls: 'share-whatsapp', href: `https://wa.me/?text=${t}%20${u}` },
    { label: 'Facebook', cls: 'share-facebook', href: `https://www.facebook.com/sharer/sharer.php?u=${u}` },
  ]
}

export function showReviewPopup(): void {
  if (document.getElementById('review-modal')) return
  const url = pageUrl()
  const overlay = document.createElement('div')
  overlay.id = 'review-modal'
  overlay.className = 'modal-overlay review-overlay'
  overlay.setAttribute('role', 'dialog')
  overlay.setAttribute('aria-modal', 'true')
  overlay.setAttribute('aria-labelledby', 'review-title')
  overlay.innerHTML = `
    <div class="modal review-modal">
      <div class="modal-head">
        <button type="button" class="btn ghost small review-close" aria-label="Close" style="float:right;">✕</button>
        <div class="eyebrow">Your feedback</div>
        <h2 id="review-title">Enjoying the tool?</h2>
        <p>If you are finding it useful, would you share your review on social media? It helps others discover it.</p>
      </div>
      <div class="modal-body">
        <div class="share-grid">
          ${shareLinks(url).map(l => `<a class="share-btn ${l.cls}" href="${l.href}" target="_blank" rel="noopener noreferrer">${l.label}</a>`).join('')}
        </div>
      </div>
      <div class="modal-foot">
        <span></span>
        <button type="button" class="btn ghost review-later">Maybe later</button>
      </div>
    </div>`
  const close = () => { markPrompted(); overlay.remove(); document.removeEventListener('keydown', onKey) }
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
  overlay.addEventListener('click', e => { if (e.target === overlay) close() })
  overlay.querySelector('.review-close')!.addEventListener('click', close)
  overlay.querySelector('.review-later')!.addEventListener('click', close)
  overlay.querySelectorAll('.share-btn').forEach(a => a.addEventListener('click', () => setTimeout(close, 0)))
  document.addEventListener('keydown', onKey)
  document.body.appendChild(overlay)
  markPrompted()
  ;(overlay.querySelector('.share-btn') as HTMLElement | null)?.focus()
}

export function scheduleReviewPopup(): void {
  if (alreadyPrompted()) return
  window.setTimeout(showReviewPopup, DELAY_MS)
}
