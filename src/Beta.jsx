// "Beta" tag for features that are new and may still change (gallery, blog, student accounts).
export default function Beta({ label = 'Beta' }) {
  return <span className="beta-tag" title="New: still being tested and may change">{label}</span>
}
