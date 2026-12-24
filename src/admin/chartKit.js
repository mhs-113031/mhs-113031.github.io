// Shared by charts.jsx and the Reports page: colours (fixed categorical order) and number formats.
export const SLOTS = ['var(--series-1)', 'var(--series-2)', 'var(--series-3)', 'var(--series-4)', 'var(--series-5)']
export const INK_ON = ['#fff', '#fff', '#fff', '#0b0b0b', '#fff'] // label colour inside each slot's fill

export const fmt = (n) => (n >= 10000 ? `${(n / 1000).toFixed(n >= 100000 ? 0 : 1).replace(/\.0$/, '')}K` : Math.round(n).toLocaleString('en-IN'))
export const full = (n) => Math.round(n).toLocaleString('en-IN')

