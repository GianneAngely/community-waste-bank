// One set of line icons on a 24 by 24 grid.
const PATHS = {
  overview: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 12l4-5M12 5.5v1M5.5 12h1M17.5 12h1',
  weigh: 'M4 6h16M12 6v4M7 10h10a1.5 1.5 0 0 1 1.5 1.3l1 7.7a1.8 1.8 0 0 1-1.8 2H6.3a1.8 1.8 0 0 1-1.8-2l1-7.7A1.5 1.5 0 0 1 7 10ZM12 17.5l2-3',
  passbooks: 'M6 3h12a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM8.5 3v18M12 8h4M12 12h4',
  pickups: 'M2.5 6.5h11v10h-11zM13.5 10h4l4 3.5v3h-8M7 19.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM17 19.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z',
  more: 'M5 7h14M5 12h14M5 17h14',
  reports: 'M4 20h16M7 16v-5M12 16V5M17 16V9',
  settings: 'M4 7h8M18 7h2M15 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM4 17h2M12 17h8M9 20a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',
  back: 'M19 12H5M11 5.5 4.5 12l6.5 6.5',
  close: 'M6 6l12 12M18 6 6 18',
  plus: 'M12 5v14M5 12h14',
  next: 'M9.5 6l6 6-6 6',
  previous: 'M14.5 6l-6 6 6 6',
  search: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13ZM15.5 15.5 20 20',
  dots: 'M12 5.5v.01M12 12v.01M12 18.5v.01',
  erase: 'M9 5h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-6-7 6-7ZM11.5 9.5l5 5M16.5 9.5l-5 5',
  print: 'M7 9V3.5h10V9M7 17H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2M7 14h10v6.5H7z',
  edit: 'M4 20l1-4.5L16 4.5 19.5 8l-11 11L4 20ZM13.5 7l3.5 3.5',
  save: 'M12 4v11M7.5 10.5 12 15l4.5-4.5M4 19.5h16',
  restore: 'M12 15V4M7.5 8.5 12 4l4.5 4.5M4 19.5h16',
  offline: 'M3 3l18 18M9.5 6.5A6 6 0 0 1 17 10a4 4 0 0 1 3 6.5M16 18.5H7a4.5 4.5 0 0 1-1-8.9',
  install: 'M8 2.5h8A1.5 1.5 0 0 1 17.5 4v16a1.5 1.5 0 0 1-1.5 1.5H8A1.5 1.5 0 0 1 6.5 20V4A1.5 1.5 0 0 1 8 2.5ZM12 7v7M9 11.5l3 3 3-3',
  done: 'M5 12.5l4.5 4.5L19 7.5',
} as const

export type IconName = keyof typeof PATHS
export const Icon = ({ name }: { name: IconName }) => (
  <svg className={`icon icon-${name}`} viewBox="0 0 24 24" aria-hidden="true"><path d={PATHS[name]} /></svg>
)
