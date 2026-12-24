// Pick a ready-made cover picture for a blog post (or none). `extra` adds a custom tile (admin upload).
import Icon from '../Icon.jsx'
import { useS } from './strings.js'
import { PRESET_COVERS } from './covers.js'
import './coverPicker.css'

export default function CoverPicker({ value, onChange, base = './', extra = null }) {
  const { s, lang } = useS()
  return (
    <fieldset className="cp">
      <legend>{s('chooseCover')}</legend>
      <div className="cp-grid" role="radiogroup">
        <label className={`cp-item cp-none ${!value ? 'on' : ''}`}>
          <input type="radio" name="cover" checked={!value} onChange={() => onChange('')} />
          <span className="cp-thumb"><Icon name="close" /></span>
          <small>{s('noCover')}</small>
        </label>
        {PRESET_COVERS.map((c) => (
          <label key={c.id} className={`cp-item ${value === c.path ? 'on' : ''}`}>
            <input type="radio" name="cover" checked={value === c.path} onChange={() => onChange(c.path)} />
            <span className="cp-thumb"><img src={`${base}${c.path}`} alt="" loading="lazy" />{value === c.path && <i><Icon name="check" /></i>}</span>
            <small>{lang === 'bn' ? c.bn : c.en}</small>
          </label>
        ))}
        {extra}
      </div>
    </fieldset>
  )
}
