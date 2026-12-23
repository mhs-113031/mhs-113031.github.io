// Preview mode: lets the school admin see a result on the live site before its
// publish time, while everyone else still sees the countdown.
//   Turn on:  https://mhs-113031.github.io/?preview=mhs113031#exam
//   Turn off: https://mhs-113031.github.io/?preview=off
// The choice is remembered in this browser only.
// NOTE: this only hides the result in the page. The JSON file itself is public
// on GitHub Pages, so this is not a security lock.
const KEY = 'mhs-preview'
const CODE = 'mhs113031'

function readFlag() {
  try {
    const q = new URLSearchParams(window.location.search).get('preview')
    if (q != null) {
      if (q === CODE) localStorage.setItem(KEY, '1')
      else localStorage.removeItem(KEY)
      // Drop the code from the address bar so shared links never carry it.
      window.history.replaceState(null, '', window.location.pathname + window.location.hash)
    }
    return localStorage.getItem(KEY) === '1'
  } catch {
    return false
  }
}

export const previewOn = readFlag()

export function turnOffPreview() {
  try { localStorage.removeItem(KEY) } catch { /* ignore */ }
  window.location.reload()
}
