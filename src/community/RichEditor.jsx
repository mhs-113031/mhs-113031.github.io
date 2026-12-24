// Rich text editor for blog posts (students and admins), built on Tiptap.
// Only formatting the website can show is offered: headings, bold, italic, underline,
// strikethrough, lists, quotes and links. What it produces is cleaned again before saving
// (richText.js). Loaded only when someone opens the editor.
import { useState } from 'react'
import { useEditor, useEditorState, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { Placeholder } from '@tiptap/extensions'
import Icon from '../Icon.jsx'
import { useS } from './strings.js'
import { safeHref } from './richText.js'
import './richEditor.css'

export default function RichEditor({ value, onChange, label, placeholder }) {
  const { s } = useS()
  const [linking, setLinking] = useState(null) // URL being typed, or null
  const [linkErr, setLinkErr] = useState('')
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        code: false,
        codeBlock: false,
        link: { openOnClick: false, autolink: true, defaultProtocol: 'https', protocols: ['http', 'https', 'mailto'],
          HTMLAttributes: { rel: 'noopener noreferrer nofollow ugc', target: '_blank' } },
      }),
      Placeholder.configure({ placeholder: placeholder || s('writeHere') }),
    ],
    content: value || '',
    editorProps: { attributes: { class: 're-content cm-text', 'aria-label': label || s('postBody'), role: 'textbox', 'aria-multiline': 'true' } },
    onUpdate: ({ editor: e }) => onChange(e.isEmpty ? '' : e.getHTML()),
  })
  const state = useEditorState({
    editor,
    selector: ({ editor: e }) => (e ? {
      bold: e.isActive('bold'), italic: e.isActive('italic'), underline: e.isActive('underline'), strike: e.isActive('strike'),
      h2: e.isActive('heading', { level: 2 }), h3: e.isActive('heading', { level: 3 }), bullets: e.isActive('bulletList'),
      numbers: e.isActive('orderedList'), quote: e.isActive('blockquote'), link: e.isActive('link'),
      undo: e.can().undo(), redo: e.can().redo(),
    } : {}),
  }) || {}
  if (!editor) return <div className="re-box"><div className="re-content cm-text" /></div>

  const run = (fn) => () => fn(editor.chain().focus()).run()
  const buttons = [
    ['bold', 'tbBold', run((c) => c.toggleBold())],
    ['italic', 'tbItalic', run((c) => c.toggleItalic())],
    ['underline', 'tbUnderline', run((c) => c.toggleUnderline())],
    ['strike', 'tbStrike', run((c) => c.toggleStrike())],
    '|',
    ['h2', 'tbH2', run((c) => c.toggleHeading({ level: 2 }))],
    ['h3', 'tbH3', run((c) => c.toggleHeading({ level: 3 }))],
    '|',
    ['bullets', 'tbBullets', run((c) => c.toggleBulletList())],
    ['numbers', 'tbNumbers', run((c) => c.toggleOrderedList())],
    ['quote', 'tbQuote', run((c) => c.toggleBlockquote())],
    ['link', 'tbLink', () => { setLinkErr(''); setLinking(editor.getAttributes('link').href || '') }],
    '|',
    ['undo', 'tbUndo', run((c) => c.undo()), !state.undo],
    ['redo', 'tbRedo', run((c) => c.redo()), !state.redo],
  ]
  const applyLink = (e) => {
    e?.preventDefault()
    const raw = linking.trim()
    const href = safeHref(/^[a-z]+:/i.test(raw) ? raw : `https://${raw}`)
    if (!raw || !href) { setLinkErr(s('linkBad')); return }
    editor.chain().focus().extendMarkRange('link').setLink({ href }).run()
    setLinking(null)
  }
  return (
    <div className="re-box">
      <div className="re-toolbar" role="toolbar" aria-label={label || s('postBody')}>
        {buttons.map((b, i) => (b === '|' ? <span key={i} className="re-sep" aria-hidden /> : (
          <button key={b[0]} type="button" className={state[b[0]] && b[0] !== 'undo' && b[0] !== 'redo' ? 'on' : ''} aria-pressed={b[0] === 'undo' || b[0] === 'redo' ? undefined : !!state[b[0]]}
            title={s(b[1])} aria-label={s(b[1])} disabled={b[3]} onMouseDown={(e) => e.preventDefault()} onClick={b[2]}>
            <Icon name={b[0]} />
          </button>
        )))}
      </div>
      {linking !== null && (
        <div className="re-linkbar">
          <input type="url" inputMode="url" autoFocus placeholder={s('linkPlaceholder')} value={linking}
            onChange={(e) => { setLinking(e.target.value); setLinkErr('') }} onKeyDown={(e) => { if (e.key === 'Enter') applyLink(e); if (e.key === 'Escape') setLinking(null) }} />
          <button type="button" onClick={applyLink}>{s('linkApply')}</button>
          {state.link && <button type="button" className="secondary" onClick={() => { editor.chain().focus().unsetLink().run(); setLinking(null) }}><Icon name="unlink" /> {s('linkRemove')}</button>}
          <button type="button" className="secondary re-x" aria-label={s('cancel')} onClick={() => setLinking(null)}><Icon name="close" /></button>
          {linkErr && <small className="cm-err">{linkErr}</small>}
        </div>
      )}
      <EditorContent editor={editor} />
    </div>
  )
}
