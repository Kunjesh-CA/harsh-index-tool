// Share icons in the page header (X, LinkedIn, Instagram, WhatsApp). Each one shares this
// tool's page, using the same text as the review pop-up. Instagram has no web "share a
// link" page, so its icon opens the phone's share sheet where available (Instagram appears
// there), and otherwise copies the link and opens instagram.com.
import { SHARE_TEXT, pageUrl } from './review-popup'

function copyText(text: string): Promise<void> {
  if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(text).catch(() => fallbackCopy(text))
  fallbackCopy(text)
  return Promise.resolve()
}
function fallbackCopy(text: string): void {
  const ta = document.createElement('textarea')
  ta.value = text
  ta.style.position = 'fixed'; ta.style.opacity = '0'
  document.body.appendChild(ta)
  ta.select()
  try { document.execCommand('copy') } catch { /* nothing more we can do */ }
  ta.remove()
}

function toast(msg: string): void {
  document.querySelector('.share-toast')?.remove()
  const el = document.createElement('div')
  el.className = 'share-toast'
  el.setAttribute('role', 'status')
  el.textContent = msg
  document.body.appendChild(el)
  setTimeout(() => el.remove(), 4000)
}

export function initHeaderShare(): void {
  const url = pageUrl()
  const u = encodeURIComponent(url)
  const t = encodeURIComponent(SHARE_TEXT)
  const hrefs: Record<string, string> = {
    x: `https://twitter.com/intent/tweet?text=${t}&url=${u}`,
    linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${u}`,
    whatsapp: `https://wa.me/?text=${t}%20${u}`,
  }
  document.querySelectorAll<HTMLAnchorElement>('.social-links a[data-share]').forEach(a => {
    const href = hrefs[a.dataset.share!]
    if (href) a.href = href
  })
  document.querySelector<HTMLButtonElement>('.social-links [data-share="instagram"]')?.addEventListener('click', async () => {
    if (navigator.share) {
      try { await navigator.share({ title: document.title, text: SHARE_TEXT, url }); return }
      catch (e) { if ((e as DOMException)?.name === 'AbortError') return /* user closed the sheet */ }
    }
    await copyText(url)
    toast('Link copied. Paste it into your Instagram post, story or bio.')
    window.open('https://www.instagram.com/', '_blank', 'noopener')
  })
}
