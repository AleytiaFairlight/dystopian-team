import { escape, html } from './html.mjs'

export const BADGES = {
  palette: {
    label: 'Design',
    path: 'M8 2a6 6 0 0 0 0 12c1.3 0 1.7-.9 1.3-1.8-.5-1.2.2-2.2 1.5-2.2h1.4c1.2 0 1.8-.8 1.8-2C14 4.6 11.3 2 8 2M5 8.5v.1M6 5.3v.1M9.2 4.7v.1M11.5 6.8v.1',
  },
  layout: { label: 'UI', path: 'M2 3h12v10H2zM2 6h12M6 6v7M8.5 8.5h3M8.5 10.5h2' },
  cursor: { label: 'UX', path: 'M3.5 2.5 12.8 7 8.9 8.5l-1.6 4zM9 8.7l3.7 3.8' },
  pen: {
    label: 'Brand',
    path: 'M8 1.8 11.5 8 9.7 11.5H6.3L4.5 8zM8 1.8v5.4M8 7.2a.9.9 0 1 0 0 1.8.9.9 0 0 0 0-1.8M6 14h4',
  },
  browser: {
    label: 'Frontend',
    path: 'M2 3h12v10H2zM2 5.8h12M3.8 4.4v.1M5.5 4.4v.1M6.7 7.8 5 9.4 6.7 11M9.3 7.8 11 9.4 9.3 11',
  },
  server: {
    label: 'Backend',
    path: 'M2.5 2.5h11v4.7h-11zM2.5 8.8h11v4.7h-11zM5 4.8v.1M5 11.1v.1M8 4.8h3.2M8 11.1h3.2',
  },
  database: {
    label: 'Database',
    path: 'M8 2C5 2 3 2.8 3 4s2 2 5 2 5-.8 5-2-2-2-5-2M3 4v8c0 1.2 2 2 5 2s5-.8 5-2V4M3 8c0 1.2 2 2 5 2s5-.8 5-2',
  },
  code: { label: 'Development', path: 'M5.5 4.5 2 8l3.5 3.5M10.5 4.5 14 8l-3.5 3.5M9.2 3 6.8 13' },
  terminal: { label: 'Tooling', path: 'M2 3h12v10H2zM4.5 6l2 2-2 2M8.5 10.3h3' },
  phone: { label: 'Mobile', path: 'M4.5 1.8h7v12.4h-7zM7.3 12h1.4' },
  plug: {
    label: 'Integrations',
    path: 'M5.5 1.8v3M10.5 1.8v3M3.8 4.8h8.4v2.4a4.2 4.2 0 0 1-8.4 0zM8 11.4v2.8',
  },
  puzzle: {
    label: 'Platform',
    path: 'M2.5 5h3.3a1.5 1.5 0 1 1 2.9 0H12v3.2a1.5 1.5 0 1 1 0 2.9V14H2.5z',
  },
  cloud: {
    label: 'Cloud',
    path: 'M4.5 12.5a2.8 2.8 0 0 1-.3-5.6 4 4 0 0 1 7.7.6 2.5 2.5 0 0 1-.4 5z',
  },
  gear: {
    label: 'Operations',
    path: 'M8 3.8a4.2 4.2 0 1 0 0 8.4 4.2 4.2 0 0 0 0-8.4M8 6.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3M8 1.8v2M8 12.2v2M1.8 8h2M12.2 8h2M3.6 3.6 5 5M11 11l1.4 1.4M12.4 3.6 11 5M5 11l-1.4 1.4',
  },
  branch: {
    label: 'DevOps',
    path: 'M4.5 2a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3M4.5 11a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3M11.5 3.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3M4.5 5v6M11.5 6.5C11.5 9 4.5 8 4.5 11',
  },
  rocket: {
    label: 'Releases',
    path: 'M8 1.8c2.3 1.7 3 4 3 6.2v2.5H5V8c0-2.2.7-4.5 3-6.2M8 5.8v.8M5 7.5 3 10v2l2-1.5M11 7.5l2 2.5v2l-2-1.5M6.8 12.5 8 14.3l1.2-1.8',
  },
  gauge: { label: 'Performance', path: 'M3.3 12.5a6 6 0 1 1 9.4 0zM8 9.5l2.5-3.5M4.5 9h.1M8 5v.1' },
  shield: {
    label: 'Security',
    path: 'M8 1.8 13 3.6v4.2c0 3.2-2.2 5.2-5 6.4-2.8-1.2-5-3.2-5-6.4V3.6zM5.8 7.8l1.6 1.6 2.9-3',
  },
  lock: { label: 'Privacy', path: 'M3.5 7h9v6.5h-9zM5.5 7V5a2.5 2.5 0 0 1 5 0v2M8 9.7V11' },
  bug: {
    label: 'Bugs',
    path: 'M5 7.5a3 3 0 0 1 6 0V10a3 3 0 0 1-6 0zM8 4.5V13M5 8.5H2.5M13.5 8.5H11M5.3 6 3 4.2M10.7 6 13 4.2M5.3 11 3 13M10.7 11 13 13M6.5 4.5l-1-2M9.5 4.5l1-2',
  },
  checklist: { label: 'QA', path: 'M3.5 3h9v11h-9zM6 1.8h4v2.4H6zM5.8 9l1.6 1.6L10.5 7.3' },
  flask: {
    label: 'Experiments',
    path: 'M6 2h4M6.8 2v4L3 12.5c-.3.7 0 1.3.8 1.3h8.4c.8 0 1.1-.6.8-1.3L9.2 6V2M4.8 10h6.4',
  },
  robot: {
    label: 'AI',
    path: 'M3.5 5.5h9V13h-9zM8 5.5V2.8M6 8v.8M10 8v.8M6.3 11h3.4M1.8 8v2.5M14.2 8v2.5',
  },
  chart: { label: 'Data', path: 'M2.5 2.5v11h11M5.5 11V8M8.3 11V5M11.1 11V6.8' },
  lens: { label: 'Research', path: 'M7 2.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9M10.3 10.3l3.4 3.4' },
  bulb: {
    label: 'Product',
    path: 'M5.8 11C4.5 10 3.7 8.7 3.7 6.3a4.3 4.3 0 0 1 8.6 0c0 2.4-.8 3.7-2.1 4.7zM6.2 13h3.6M7 14.5h2',
  },
  target: {
    label: 'Strategy',
    path: 'M8 2a6 6 0 1 0 0 12A6 6 0 0 0 8 2M8 5a3 3 0 1 0 0 6 3 3 0 0 0 0-6M8 8v.1',
  },
  calendar: {
    label: 'Planning',
    path: 'M2.5 3.5h11v10h-11zM2.5 6.5h11M5.3 1.8v3M10.7 1.8v3M5.5 9h.1M8 9h.1M10.5 9h.1M5.5 11.3h.1M8 11.3h.1',
  },
  book: {
    label: 'Documentation',
    path: 'M8 4C6.5 3 4.5 2.8 2 3v9.5c2.5-.2 4.5 0 6 1 1.5-1 3.5-1.2 6-1V3c-2.5-.2-4.5 0-6 1zM8 4v9.5',
  },
  pencil: { label: 'Content', path: 'M3 13l.8-3L10.8 3l2.2 2.2-7 7zM9.5 4.3l2.2 2.2' },
  globe: {
    label: 'Localisation',
    path: 'M8 2a6 6 0 1 0 0 12A6 6 0 0 0 8 2M2 8h12M8 2c-3.3 3.5-3.3 8.5 0 12M8 2c3.3 3.5 3.3 8.5 0 12',
  },
  access: {
    label: 'Accessibility',
    path: 'M8 2a6 6 0 1 0 0 12A6 6 0 0 0 8 2M8 4.3v.1M4.8 6.5 8 7.2l3.2-.7M8 7.2v2M8 9.2 6.3 12M8 9.2 9.7 12',
  },
  headset: {
    label: 'Support',
    path: 'M3 9.5V8a5 5 0 0 1 10 0v1.5M3 8.5h2v4H3zM11 8.5h2v4h-2zM13 12.5c0 1.2-1.5 1.7-3.5 1.7',
  },
  chat: { label: 'Community', path: 'M2.5 3h11v7.5H7.5L4.5 13.5v-3h-2zM5.3 6h5.4M5.3 8h3.4' },
  megaphone: {
    label: 'Marketing',
    path: 'M2.5 6.3v3.4h2.3L12 13V3L4.8 6.3zM5 9.7l1 3.8h1.7l-.8-3M14 7v2',
  },
  cart: { label: 'Sales', path: 'M1.5 2.5h2L5.3 10h6.9L13.8 4.8H4M6.2 12.8v.1M11.3 12.8v.1' },
  card: { label: 'Finance', path: 'M1.8 3.5h12.4v9H1.8zM1.8 6.5h12.4M4.3 10h3' },
  scales: {
    label: 'Legal',
    path: 'M8 2v12M5 14h6M3 4h10M3 4 1.5 9h3.3zM13 4l-1.7 5h3.2zM1.5 9c.5 1.5 2.8 1.5 3.3 0M11.3 9c.4 1.5 2.8 1.5 3.2 0',
  },
  people: {
    label: 'People',
    path: 'M5.8 3a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4M1.8 13c0-2.5 1.7-3.8 4-3.8s4 1.3 4 3.8M10.5 3.3a2.1 2.1 0 0 1 0 4M11.5 9.4c1.7.4 2.7 1.6 2.7 3.6',
  },
  crown: {
    label: 'Leadership',
    path: 'M2.5 13h11M2.5 10.5 2 4.5l3.2 2.7L8 3l2.8 4.2L14 4.5l-.5 6z',
  },
}

export const badge = name =>
  Object.hasOwn(BADGES, name ?? '') &&
  `<svg class="badge" viewBox="0 0 16 16" aria-hidden="true"><path d="${BADGES[name].path}"/></svg>`

export const crest = (name, label) => {
  const mark = badge(name)
  return mark ? `${mark}<span>${escape(label)}</span>` : escape(label)
}

export const teamChip = (name, label, href) =>
  html`<a class="team-chip" href="#${href}" title="${escape(label)}">${badge(name)}<span>${escape(label)}</span></a>`

const choice = name => {
  const label = name ? BADGES[name].label : 'None'
  return html`<button type="button" data-badge="${name}" aria-pressed="false">${badge(name)}<span>${label}</span></button>`
}

export const badgeChoices = () => html`
  <div class="badges" role="group" aria-label="Badges">${['', ...Object.keys(BADGES)].map(choice)}</div>
`
