import type { ReactNode } from "react";

type Icon = "panel" | "systems" | "gestoria" | "asistencia" | "mediacion" | "arrow" | "logout" | "search" | "file" | "inbox" | "review";
const paths: Record<Icon, ReactNode> = {
  panel: <><rect x="3" y="3" width="18" height="18" rx="3" /><path d="M3 9h18M9 9v12" /></>,
  systems: <><rect x="3" y="3" width="7" height="7" rx="1.4" /><rect x="14" y="3" width="7" height="7" rx="1.4" /><rect x="3" y="14" width="7" height="7" rx="1.4" /><rect x="14" y="14" width="7" height="7" rx="1.4" /></>,
  gestoria: <><path d="m5 10 1.6-4.1A2 2 0 0 1 8.5 4.5h7a2 2 0 0 1 1.9 1.4L19 10m-14 8v2m14-2v2M7 14h1m8 0h1" /><rect x="3" y="10" width="18" height="7" rx="2" /></>,
  asistencia: <><path d="M12 22s7-3.6 7-9.8V6l-7-3-7 3v6.2C5 18.4 12 22 12 22Z" /><path d="m9 12 2 2 4-4" /></>,
  mediacion: <><path d="M4 5h16v10H9l-5 4V5Z" /><path d="M8 9h8m-8 3h5" /></>,
  arrow: <path d="M4 12h15m-6-6 6 6-6 6" />,
  logout: <><path d="M9 5H5v14h4m3-7h8m-3-3 3 3-3 3" /></>,
  search: <><circle cx="10.8" cy="10.8" r="5.8" /><path d="m15 15 4 4" /></>,
  file: <><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9Z" /><path d="M14 3v6h6M8 13h8m-8 4h6" /></>,
  inbox: <><path d="M5 5h14l3 8v5a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-5Z" /><path d="M2 13h6l2 3h4l2-3h6" /></>,
  review: <><rect x="4" y="5" width="16" height="16" rx="2" /><path d="M9 5V3h6v2m-7 8 3 3 5-5" /></>,
};

export function WorkspaceIcon({ name, className = "size-5 shrink-0" }: { name: Icon; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"
      aria-hidden="true" className={className}>{paths[name]}</svg>
  );
}
