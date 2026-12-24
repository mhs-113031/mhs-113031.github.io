// Rich text for blog posts. Posts are stored as a small, safe subset of HTML. Everything is
// cleaned with an allowlist twice: before saving, and again when shown (so a post written
// straight into the database can't run code either). Shown text is built as React elements;
// it is never inserted as raw HTML. Older posts in plain text (paragraphs, "- " bullets) still work.

const BLOCK = { p: 'p', h2: 'h2', h3: 'h3', ul: 'ul', ol: 'ol', li: 'li', blockquote: 'blockquote' }
const INLINE = { strong: 'strong', b: 'strong', em: 'em', i: 'em', u: 'u', s: 's', strike: 's', del: 's', br: 'br', a: 'a', code: 'code' }
const TAGS = { ...BLOCK, ...INLINE, hr: 'hr', h1: 'h2', h4: 'h3', h5: 'h3', h6: 'h3', div: 'p', pre: 'p' }
const SKIP = new Set(['script', 'style', 'iframe', 'object', 'embed', 'svg', 'math', 'template', 'noscript', 'head', 'title', 'img', 'video', 'audio', 'form', 'input', 'button', 'select', 'textarea'])
const VOID = new Set(['br', 'hr'])

export const isHtml = (body) => /^\s*<(p|h[1-6]|ul|ol|blockquote|div|hr)[\s>]/i.test(body || '')

// Only web and email links; everything else (javascript:, data:…) is dropped.
export function safeHref(href) {
  const h = String(href || '').trim()
  return /^(https?:\/\/|mailto:)/i.test(h) && !/[\s<>"']/.test(h) ? h : ''
}

// HTML string -> tree of { tag, href?, children } and strings, allowlisted.
function clean(html) {
  const doc = new DOMParser().parseFromString(`<body>${html || ''}</body>`, 'text/html')
  const walk = (node) => {
    const out = []
    for (const n of node.childNodes) {
      if (n.nodeType === 3) { if (n.nodeValue) out.push(n.nodeValue); continue }
      if (n.nodeType !== 1) continue
      const name = n.nodeName.toLowerCase()
      if (SKIP.has(name)) continue
      const tag = TAGS[name]
      const children = VOID.has(tag) ? [] : walk(n)
      if (!tag) { out.push(...children); continue } // unknown tag: keep its text
      if (tag === 'a') {
        const href = safeHref(n.getAttribute('href'))
        if (!href) { out.push(...children); continue }
        out.push({ tag, href, children })
      } else out.push({ tag, children })
    }
    return out
  }
  return walk(doc.body)
}

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
function serialize(nodes) {
  return nodes.map((n) => {
    if (typeof n === 'string') return esc(n)
    if (VOID.has(n.tag)) return `<${n.tag}>`
    const attrs = n.tag === 'a' ? ` href="${esc(n.href)}"` : ''
    return `<${n.tag}${attrs}>${serialize(n.children)}</${n.tag}>`
  }).join('')
}

// Clean HTML for saving. Empty paragraphs at the end are dropped.
export function sanitizeHtml(html) {
  return serialize(clean(html)).replace(/(<p>(\s|<br>)*<\/p>)+$/g, '').trim()
}

// Plain text of a post (for length checks and short previews).
export function plainText(body) {
  if (!isHtml(body)) return String(body || '')
  const text = (nodes) => nodes.map((n) => (typeof n === 'string' ? n : n.tag === 'br' ? '\n'
    : `${text(n.children)}${BLOCK[n.tag] || n.tag === 'hr' ? '\n' : ''}`)).join('')
  return text(clean(body)).replace(/\n{3,}/g, '\n\n').trim()
}

// Parsed, allowlisted tree for showing a post (see PostBody in Blog.jsx).
export const richTree = (html) => clean(html)
export const VOID_TAGS = VOID

// Older plain-text posts (paragraphs, "- " bullets) as rich text, for editing.
export function plainToHtml(text, parse) {
  if (!text || isHtml(text)) return text || ''
  return parse(text).map((b) => (b.li ? `<ul>${b.li.map((x) => `<li><p>${esc(x)}</p></li>`).join('')}</ul>` : `<p>${esc(b.p)}</p>`)).join('')
}
