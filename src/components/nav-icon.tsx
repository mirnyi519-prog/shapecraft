import type { ReactNode } from "react";
import type { NavIconName } from "@/components/app-nav-config";

const iconPaths: Record<NavIconName, ReactNode> = {
  store: (
    <>
      <path d="M3 9.5 12 4l9 5.5V19a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9.5Z" />
      <path d="M9 20V12h6v8" />
    </>
  ),
  dashboard: (
    <>
      <rect x="3" y="3" width="7" height="9" rx="1.5" />
      <rect x="14" y="3" width="7" height="5" rx="1.5" />
      <rect x="14" y="12" width="7" height="9" rx="1.5" />
      <rect x="3" y="16" width="7" height="5" rx="1.5" />
    </>
  ),
  products: (
    <>
      <path d="M12 3 21 8v8l-9 5-9-5V8l9-5Z" />
      <path d="M12 12 21 8" />
      <path d="M12 12v9" />
      <path d="M12 12 3 8" />
    </>
  ),
  categories: (
    <>
      <path d="M4 6h16" />
      <path d="M4 12h16" />
      <path d="M4 18h10" />
      <circle cx="19" cy="18" r="2" />
    </>
  ),
  banner: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M3 10h18" />
      <path d="M8 14h5" />
    </>
  ),
  sales: (
    <>
      <path d="M6 2h9l3 3v15a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1Z" />
      <path d="M15 2v4h4" />
      <path d="M8 13h8" />
      <path d="M8 17h5" />
    </>
  ),
  "sale-new": (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 8v8" />
      <path d="M8 12h8" />
    </>
  ),
  settlements: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M7 9h4" />
      <path d="M7 13h10" />
      <path d="M7 17h6" />
    </>
  ),
  receipts: (
    <>
      <path d="M12 3v12" />
      <path d="m8 7 4-4 4 4" />
      <path d="M5 21h14" />
      <path d="M7 15h10v6H7z" />
    </>
  ),
  packaging: (
    <>
      <path d="M3 8.5 12 4l9 4.5V18l-9 4.5L3 18V8.5Z" />
      <path d="M12 12.5 21 8.5" />
      <path d="M12 12.5v9.5" />
      <path d="M12 12.5 3 8.5" />
    </>
  ),
  users: (
    <>
      <circle cx="9" cy="8" r="3" />
      <path d="M3 19c0-3 2.5-5 6-5s6 2 6 5" />
      <circle cx="17" cy="9" r="2.5" />
      <path d="M15 19c.3-2 1.6-3.5 4-3.5" />
    </>
  ),
  visits: (
    <>
      <path d="M3 12s3.5-7 9-7 9 7 9 7-3.5 7-9 7-9-7-9-7Z" />
      <circle cx="12" cy="12" r="2.5" />
    </>
  ),
  views: (
    <>
      <path d="M4 6h16" />
      <path d="M4 12h10" />
      <path d="M4 18h13" />
      <circle cx="18" cy="12" r="2" />
    </>
  ),
  print: (
    <>
      <path d="M7 8V4h10v4" />
      <rect x="6" y="13" width="12" height="7" rx="1" />
      <path d="M6 17H4a1 1 0 0 1-1-1v-5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v5a1 1 0 0 1-1 1h-2" />
    </>
  ),
  feedback: (
    <>
      <path d="M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H8l-4 3V6a1 1 0 0 1 1-1Z" />
      <path d="M8 10h8" />
      <path d="M8 13h5" />
    </>
  ),
  security: (
    <>
      <path d="M12 3 20 7v6c0 4.5-3.5 7.5-8 8-4.5-.5-8-3.5-8-8V7l8-4Z" />
      <path d="m9.5 12 1.8 1.8L15 10" />
    </>
  ),
  display: (
    <>
      <rect x="3" y="4" width="18" height="12" rx="2" />
      <path d="M8 20h8" />
      <path d="M12 16v4" />
    </>
  ),
  orders: (
    <>
      <path d="M4 7h16v11a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7Z" />
      <path d="M8 7V5a4 4 0 0 1 8 0v2" />
      <path d="M9 12h6" />
    </>
  ),
  world: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18" />
      <path d="M12 3a14 14 0 0 1 0 18" />
      <path d="M12 3a14 14 0 0 0 0 18" />
    </>
  ),
  settings: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 3v2" />
      <path d="M12 19v2" />
      <path d="M3 12h2" />
      <path d="M19 12h2" />
      <path d="m5.6 5.6 1.4 1.4" />
      <path d="m17 17 1.4 1.4" />
      <path d="m17 7 1.4-1.4" />
      <path d="m5.6 18.4 1.4-1.4" />
    </>
  ),
  hours: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  other: (
    <>
      <circle cx="6" cy="12" r="1.5" />
      <circle cx="12" cy="12" r="1.5" />
      <circle cx="18" cy="12" r="1.5" />
    </>
  ),
  hunting: (
    <>
      <path d="M12 21c-4-3.5-6-6.5-6-9.5a6 6 0 0 1 12 0c0 3-2 6-6 9.5Z" />
      <path d="M9 4 7 2" />
      <path d="m15 4 2-2" />
      <circle cx="12" cy="11" r="2" />
    </>
  ),
  ammo: (
    <>
      <path d="M7 9a2 2 0 0 1 4 0v12H7Z" />
      <path d="M7 17h4" />
      <path d="M13 9a2 2 0 0 1 4 0v12h-4Z" />
      <path d="M13 17h4" />
      <path d="M9 3v2" />
      <path d="M15 3v2" />
    </>
  ),
  law: (
    <>
      <path d="M12 3v18" />
      <path d="M7 21h10" />
      <path d="M4 7h16" />
      <path d="m4 7-2.5 6a3 3 0 0 0 5 0Z" />
      <path d="m20 7-2.5 6a3 3 0 0 0 5 0Z" />
    </>
  ),
  documents: (
    <>
      <path d="M7 3h7l4 4v14H7Z" />
      <path d="M14 3v4h4" />
      <path d="M10 12h5" />
      <path d="M10 16h3" />
    </>
  ),
  "bot-stats": (
    <>
      <path d="M4 20h16" />
      <path d="M7 16v-4" />
      <path d="M12 16V8" />
      <path d="M17 16v-7" />
    </>
  ),
  "basket-prices": (
    <>
      <path d="M6 6h15l-1.5 9h-12z" />
      <path d="M6 6 5 3H2" />
      <circle cx="9" cy="20" r="1" />
      <circle cx="18" cy="20" r="1" />
      <path d="M10 10h6" />
      <path d="M11 13h4" />
    </>
  ),
  news: (
    <>
      <path d="M5 5h11v14H6a1 1 0 0 1-1-1z" />
      <path d="M16 9h3v9a1 1 0 0 1-2 0" />
      <path d="M8 9h5" />
      <path d="M8 12h5" />
      <path d="M8 15h3" />
    </>
  ),
};

export function NavIcon({
  name,
  className = "h-5 w-5",
}: {
  name: NavIconName;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      {iconPaths[name]}
    </svg>
  );
}
