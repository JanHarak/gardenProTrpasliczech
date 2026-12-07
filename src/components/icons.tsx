import type { SVGProps } from "react";

/**
 * Line icons (stroke 1.8–2 px, no emoji), drawn after the design canvas.
 * Usage: <Icon name="calendar" size={20} />. Decorative by default
 * (aria-hidden); pass `label` to expose it as an image.
 */
const PATHS = {
  home: <path d="M3 11l9-7 9 7v9H3z" />,
  journal: (
    <>
      <path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z" />
      <path d="M5 17a3 3 0 0 1 3-3h11M9 8h6" />
    </>
  ),
  map: (
    <>
      <path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z" />
      <path d="M9 4v14M15 6v14" />
    </>
  ),
  sprout: <path d="M12 21V9M12 9c-4 0-7-2-7-6 4 0 7 2 7 6zM12 13c4 0 7-2 7-6-4 0-7 2-7 6z" />,
  more: (
    <>
      <circle cx="5" cy="12" r="1.5" />
      <circle cx="12" cy="12" r="1.5" />
      <circle cx="19" cy="12" r="1.5" />
    </>
  ),
  calendar: (
    <>
      <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" />
      <path d="M3.5 10h17M8 3v4M16 3v4" />
    </>
  ),
  cloud: <path d="M7 18h10a4 4 0 0 0 0-8 5.5 5.5 0 0 0-10.5 1.5A3.25 3.25 0 0 0 7 18z" />,
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </>
  ),
  partly: (
    <>
      <path d="M8 4.5V3M3.6 6.6l-1-1M3 11H1.5M12.4 6.6l1-1" />
      <path d="M5 11a3 3 0 0 1 5.6-1.5" />
      <path d="M9 20h8a3.5 3.5 0 0 0 0-7 4.5 4.5 0 0 0-8.6 1.2A2.9 2.9 0 0 0 9 20z" />
    </>
  ),
  rain: (
    <>
      <path d="M7 15h10a4 4 0 0 0 0-8 5.5 5.5 0 0 0-10.5 1.5A3.25 3.25 0 0 0 7 15z" />
      <path d="M8 18l-1 2.5M12 18l-1 2.5M16 18l-1 2.5" />
    </>
  ),
  snow: (
    <>
      <path d="M7 15h10a4 4 0 0 0 0-8 5.5 5.5 0 0 0-10.5 1.5A3.25 3.25 0 0 0 7 15z" />
      <path d="M8 19h.01M12 20h.01M16 19h.01M10 22h.01M14 22h.01" />
    </>
  ),
  storm: (
    <>
      <path d="M7 15h10a4 4 0 0 0 0-8 5.5 5.5 0 0 0-10.5 1.5A3.25 3.25 0 0 0 7 15z" />
      <path d="M12.5 15l-2 3.5h3L11.5 22" />
    </>
  ),
  fog: <path d="M4 9h16M3 13h18M5 17h14" />,
  wind: <path d="M3 8h11a3 3 0 1 0-3-3M3 12h15a3 3 0 1 1-3 3M3 16h8" />,
  drop: <path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z" />,
  thermometer: (
    <>
      <path d="M14 14.8V5a2 2 0 0 0-4 0v9.8a4 4 0 1 0 4 0z" />
      <path d="M12 9v7" />
    </>
  ),
  snowflake: <path d="M12 2v20M4.9 7l14.2 10M4.9 17L19.1 7M9 4l3 2 3-2M9 20l3-2 3 2" />,
  sunrise: (
    <>
      <path d="M3 18h18M7 18a5 5 0 0 1 10 0M12 4v5M9 7l3-3 3 3" />
    </>
  ),
  sunset: (
    <>
      <path d="M3 18h18M7 18a5 5 0 0 1 10 0M12 9V4M9 6l3 3 3-3" />
    </>
  ),
  bulb: (
    <>
      <path d="M9 18h6M10 21h4" />
      <path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z" />
    </>
  ),
  settings: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 0 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 0 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 0 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 0 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21a8 8 0 0 1 16 0" />
    </>
  ),
  bell: (
    <>
      <path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z" />
      <path d="M10 21h4" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-3.5-3.5" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  check: <path d="M5 12.5l4.5 4.5L19 7" />,
  x: <path d="M6 6l12 12M18 6L6 18" />,
  chevronLeft: <path d="M15 5l-7 7 7 7" />,
  chevronRight: <path d="M9 5l7 7-7 7" />,
  chevronDown: <path d="M5 9l7 7 7-7" />,
  arrowLeft: <path d="M19 12H5M11 6l-6 6 6 6" />,
  arrowRight: <path d="M5 12h14M13 6l6 6-6 6" />,
  heart: <path d="M12 20s-7.5-4.6-9.2-9.2A4.8 4.8 0 0 1 12 6.5a4.8 4.8 0 0 1 9.2 4.3C19.5 15.4 12 20 12 20z" />,
  warning: (
    <>
      <path d="M12 3l9.5 17h-19z" />
      <path d="M12 10v4M12 17.5v.5" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5M12 8v.5" />
    </>
  ),
  camera: (
    <>
      <path d="M4 8h3l2-3h6l2 3h3v11H4z" />
      <circle cx="12" cy="13" r="3.5" />
    </>
  ),
  image: (
    <>
      <rect x="3.5" y="4.5" width="17" height="15" rx="2.5" />
      <circle cx="9" cy="10" r="1.8" />
      <path d="M20.5 16l-5-5L5 19.5" />
    </>
  ),
  trash: <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6" />,
  edit: <path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" />,
  rotate: (
    <>
      <path d="M20 12a8 8 0 1 1-2.3-5.7" />
      <path d="M20 4v5h-5" />
    </>
  ),
  download: <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />,
  share: (
    <>
      <circle cx="18" cy="5" r="2.5" />
      <circle cx="6" cy="12" r="2.5" />
      <circle cx="18" cy="19" r="2.5" />
      <path d="M8.2 10.8l7.6-4.4M8.2 13.2l7.6 4.4" />
    </>
  ),
  logout: <path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10" />,
  lock: (
    <>
      <rect x="5" y="11" width="14" height="9.5" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </>
  ),
  eye: (
    <>
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  eyeOff: (
    <>
      <path d="M3 3l18 18M10.6 5.1A10.6 10.6 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-2.9 3.8M6.6 6.6A16.6 16.6 0 0 0 2 12s3.5 7 10 7a9.9 9.9 0 0 0 4.4-1" />
      <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
    </>
  ),
  mail: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2.5" />
      <path d="M3.5 6.5l8.5 6.5 8.5-6.5" />
    </>
  ),
  phone: (
    <>
      <rect x="6.5" y="2.5" width="11" height="19" rx="2.5" />
      <path d="M11 18.5h2" />
    </>
  ),
  pin: (
    <>
      <path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z" />
      <circle cx="12" cy="9.5" r="2.5" />
    </>
  ),
  locate: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
    </>
  ),
  layers: <path d="M12 3l9 5-9 5-9-5zM3 13l9 5 9-5M3 17.5l9 5 9-5" />,
  cursor: <path d="M5 3l14 8-6 2-2 6z" />,
  square: <rect x="4" y="4" width="16" height="16" rx="2" />,
  ruler: <path d="M3 17L17 3l4 4L7 21zM7 13l2 2M10 10l2 2M13 7l2 2" />,
  shade: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor" stroke="none" />
    </>
  ),
  path: <path d="M6 21c0-6 12-6 12-12V3" strokeDasharray="3 3" />,
  compass: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M15.5 8.5l-2 5-5 2 2-5z" />
    </>
  ),
  cube: (
    <>
      <path d="M12 2.5l8.5 4.8v9.4L12 21.5l-8.5-4.8V7.3z" />
      <path d="M3.5 7.3L12 12l8.5-4.7M12 12v9.5" />
    </>
  ),
  leaf: (
    <>
      <path d="M5 20c0-9 6-15 15-15 0 9-6 15-15 15z" />
      <path d="M5 20l8-8" />
    </>
  ),
  garlic: <path d="M12 3c0 3-1 4-1 4M12 7c4 0 6 3 6 7a6 6 0 0 1-12 0c0-4 2-7 6-7z" />,
  carrot: (
    <>
      <path d="M15 9L4 20l-.5-.5C6 13 9 10 15 9zM14 10l3 3" />
      <path d="M15 9c0-3 1-5 3-6M15 9c3 0 5-1 6-3M15 9c1.5-2 3.5-3 5.5-3" />
    </>
  ),
  tomato: (
    <>
      <circle cx="12" cy="14" r="7" />
      <path d="M12 7V4M9 7.5l3 1.5 3-1.5M8.5 6l3.5 1.5L15.5 6" />
    </>
  ),
  apple: (
    <>
      <path d="M12 8c-2-2-6-1.5-6 3.5 0 4 3 8.5 6 8.5s6-4.5 6-8.5c0-5-4-5.5-6-3.5z" />
      <path d="M12 8c0-2 1-4 3-5" />
    </>
  ),
  flower: (
    <>
      <circle cx="12" cy="9" r="2.5" />
      <path d="M12 6.5c0-3 3-3 3-.5M14.5 9c3 0 3 3 .5 3M12 11.5c0 3-3 3-3 .5M9.5 9c-3 0-3-3-.5-3M12 11.5V21M12 17c-2-2-4-2-5-1M12 18c2-2 4-2 5-1" />
    </>
  ),
  herb: <path d="M12 21V8M12 12c-3 0-5-2-5-5 3 0 5 2 5 5zM12 16c3 0 5-2 5-5-3 0-5 2-5 5zM12 8c0-2 1-4 3-5" />,
  bean: <path d="M7 4c5 0 4 6 9 8s2 8-3 8C7 20 3 15 3 10c0-3 1.5-6 4-6z" />,
  onion: (
    <>
      <path d="M12 6c-4 3-6 6-6 9a6 6 0 0 0 12 0c0-3-2-6-6-9z" />
      <path d="M12 6V2M12 21v1M9.5 20l-1 2M14.5 20l1 2" />
    </>
  ),
  cabbage: (
    <>
      <circle cx="12" cy="13" r="8" />
      <path d="M12 5c-2 3-2 13 0 16M12 5c2 3 2 13 0 16M5 10c4 1 10 1 14 0" />
    </>
  ),
  leek: <path d="M10 21V11c0-4 1-8 2-8s2 4 2 8v10M8 21h8" />,
  potato: <path d="M6 9c2-4 9-5 12-2s2 9-3 11-10 1-11-3 0-4 2-6zM10 11h.01M14 14h.01M12 9h.01" />,
  pepper: (
    <>
      <path d="M8 10c0-2 2-3 4-3s4 1 4 3c0 6-2 11-4 11s-4-5-4-11z" />
      <path d="M12 7c0-2 1-3 3-4" />
    </>
  ),
  cucumber: <path d="M5 17c-2-2 0-6 4-10s8-6 10-4-0 6-4 10-8 6-10 4zM9 12h.01M12 9h.01M12 14h.01M15 11h.01" />,
  pumpkin: (
    <>
      <path d="M12 7c-5 0-8 3-8 7s3 6 8 6 8-2 8-6-3-7-8-7z" />
      <path d="M12 7c-2 2-2 11 0 13M12 7c2 2 2 11 0 13M12 7c0-2 1-3 2-4" />
    </>
  ),
  strawberry: (
    <>
      <path d="M12 7c-4 0-7 2-7 5 0 5 4 9 7 9s7-4 7-9c0-3-3-5-7-5z" />
      <path d="M9 4l3 3 3-3M12 3v4M10 12h.01M14 12h.01M12 15h.01M10 17h.01M14 17h.01" />
    </>
  ),
  tree: (
    <>
      <circle cx="12" cy="9" r="6" />
      <path d="M12 15v6M9 21h6" />
    </>
  ),
  greenhouse: <path d="M3 20V11l9-7 9 7v9zM3 20h18M12 4v16M7.5 7.5V20M16.5 7.5V20" />,
  shed: <path d="M4 20V10l8-6 8 6v10zM9 20v-6h6v6" />,
  pond: <path d="M3 14c0-3 4-6 9-6s9 3 9 6-4 6-9 6-9-3-9-6zM7 14c1-1 2-1 3 0s2 1 3 0 2-1 3 0" />,
  barrel: (
    <>
      <path d="M6 4h12l1 8-1 8H6l-1-8z" />
      <path d="M5.5 8h13M5.5 16h13" />
    </>
  ),
  fire: (
    <>
      <path d="M12 3c1 3 4 4.5 4 8.5a4 4 0 0 1-8 0c0-2 1-3 2-4 0 1.5.8 2.5 1.6 2.5C12.5 8 11 6 12 3z" />
      <path d="M4 20l16-3M20 20L4 17" />
    </>
  ),
  shapes: (
    <>
      <rect x="3" y="3" width="8" height="8" rx="1.5" />
      <circle cx="17" cy="7" r="4" />
      <path d="M7 14l4 7H3z" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" strokeDasharray="2 2" />
    </>
  ),
  compost: <path d="M4 20l2-12h12l2 12zM9 8l1-4h4l1 4M8 13h8M7.5 17h9" />,
  sandpit: (
    <>
      <rect x="3" y="9" width="18" height="11" rx="1.5" />
      <path d="M7 15c1-2 3-3 5-1s3 1 5-1" />
    </>
  ),
  terrace: <path d="M3 18h18M3 14h18M5 18v3M19 18v3M7 10h10l-1-4H8z" />,
  gazebo: <path d="M3 9l9-5 9 5M5 9v11M19 9v11M3 20h18M9 20v-5h6v5" />,
  pool: (
    <>
      <rect x="3" y="6" width="18" height="12" rx="3" />
      <path d="M6 13c1.5-1 3-1 4.5 0s3 1 4.5 0 3-1 3 0" />
    </>
  ),
  bed: (
    <>
      <rect x="3" y="7" width="18" height="10" rx="1.5" />
      <path d="M7 12h.01M12 12h.01M17 12h.01" />
    </>
  ),
  raisedBed: (
    <>
      <path d="M3 10h18v8H3z" />
      <path d="M3 14h18M6 10V7M12 10V6M18 10V7" />
    </>
  ),
  coldFrame: <path d="M3 18h18V12L3 9zM3 9l18 3M8 10v8M14 11v7" />,
  house: <path d="M3 11l9-7 9 7v9h-6v-6H9v6H3z" />,
  moonNew: <circle cx="12" cy="12" r="8" />,
  moonFull: <circle cx="12" cy="12" r="8" fill="currentColor" />,
  moonFirst: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor" />
    </>
  ),
  moonLast: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 4a8 8 0 0 0 0 16z" fill="currentColor" />
    </>
  ),
  google: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="4" strokeDasharray="3 2" />
    </>
  ),
  filter: <path d="M4 5h16l-6 8v6l-4-2v-4z" />,
  list: <path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01" />,
  grid: <path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" />,
  bookmark: <path d="M6 3h12v18l-6-4-6 4z" />,
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  scale: <path d="M12 3v18M5 21h14M4 9l3-5 3 5a3 3 0 0 1-6 0zM14 9l3-5 3 5a3 3 0 0 1-6 0zM7 4h10" />,
  upload: <path d="M12 20V9M7 14l5-5 5 5M5 4h14" />,
  device: (
    <>
      <rect x="3" y="4" width="18" height="12" rx="2" />
      <path d="M8 20h8M12 16v4" />
    </>
  ),
  shield: <path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" />,
  palette: (
    <>
      <path d="M12 3a9 9 0 0 0 0 18c1.5 0 2-1 2-2s-1-2 0-3 2 0 3.5 0A3.5 3.5 0 0 0 21 12.5 9 9 0 0 0 12 3z" />
      <path d="M7.5 11h.01M10 7.5h.01M14.5 7.5h.01M17 11h.01" />
    </>
  ),
  database: (
    <>
      <ellipse cx="12" cy="6" rx="8" ry="3" />
      <path d="M4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3" />
    </>
  ),
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({
  name,
  size = 20,
  strokeWidth = 2,
  label,
  ...rest
}: { name: IconName; size?: number; strokeWidth?: number; label?: string } & Omit<SVGProps<SVGSVGElement>, "name">) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
      focusable="false"
      {...rest}
    >
      {PATHS[name]}
    </svg>
  );
}

/** Logo tile + wordmark (design: 32 px tile, 21–22 px 800 wordmark). */
export function LogoMark({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true" focusable="false">
      <rect width="32" height="32" rx="9" fill="var(--color-primary)" />
      <path d="M10 22c0-7 5-12 13-12 0 8-5 13-12 13" stroke="var(--color-on-primary)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M10 23l7-7" stroke="var(--color-on-primary)" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
