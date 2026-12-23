import { useState } from 'react'

// Confirmation dialog. With `confirmWord`, the admin must type it before confirming.
export default function Confirm({ title, children, confirmWord, confirmLabel, danger, busy, onConfirm, onCancel }) {
  const [typed, setTyped] = useState('')
  const ok = !confirmWord || typed.trim().toUpperCase() === confirmWord
  return (
    <div className="a-modal-bg" role="dialog" aria-modal="true" aria-labelledby="m-title">
      <div className="a-modal card">
        <h3 id="m-title">{title}</h3>
        {children}
        {confirmWord && (
          <label className="a-confirm">
            <span>Type <b>{confirmWord}</b> to confirm</span>
            <input autoFocus value={typed} onChange={(e) => setTyped(e.target.value)} />
          </label>
        )}
        <div className="a-modal-actions">
          <button className="secondary" onClick={onCancel} disabled={busy}>Cancel</button>
          <button className={danger ? 'danger' : ''} onClick={onConfirm} disabled={!ok || busy}>
            {busy ? 'Working…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
