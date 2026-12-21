import type { ReactNode, SVGProps } from "react";

/**
 * The few icons the admin shell draws: one stroke weight, round caps, a 24 px grid, `currentColor`. They are inline
 * SVG, as the console's own are (the project carries no icon package), and decorative: each sits next to a text
 * label, so they are hidden from assistive tech.
 */
export type IconProps = SVGProps<SVGSVGElement>;

const icon = (path: ReactNode) =>
  function Icon(props: IconProps) {
    return (
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" {...props}>
        {path}
      </svg>
    );
  };

export const GridIcon = icon(<><rect x="3.5" y="3.5" width="7" height="7" rx="1.8" /><rect x="13.5" y="3.5" width="7" height="7" rx="1.8" /><rect x="3.5" y="13.5" width="7" height="7" rx="1.8" /><rect x="13.5" y="13.5" width="7" height="7" rx="1.8" /></>);
export const PulseIcon = icon(<path d="M3 12.5h4l2.2-6 4.3 11 2.3-5H21" />);
export const LayersIcon = icon(<><path d="m12 3.5 8.5 4.5-8.5 4.5L3.5 8 12 3.5Z" /><path d="m3.5 12 8.5 4.5 8.5-4.5" /><path d="m3.5 16 8.5 4.5 8.5-4.5" /></>);
export const DatabaseIcon = icon(<><ellipse cx="12" cy="6" rx="7.5" ry="2.8" /><path d="M4.5 6v12c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8V6" /><path d="M4.5 12c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8" /></>);
export const BuildingIcon = icon(<><path d="M4.5 20.5V5.5A1.5 1.5 0 0 1 6 4h7a1.5 1.5 0 0 1 1.5 1.5v15" /><path d="M14.5 9.5h3a2 2 0 0 1 2 2v9" /><path d="M3 20.5h18M8 8.5h3M8 12h3M8 15.5h3" /></>);
export const TicketIcon = icon(<><path d="M3.5 9V6.5A1.5 1.5 0 0 1 5 5h14a1.5 1.5 0 0 1 1.5 1.5V9a2.5 2.5 0 0 0 0 5v3.5A1.5 1.5 0 0 1 19 19H5a1.5 1.5 0 0 1-1.5-1.5V14a2.5 2.5 0 0 0 0-5Z" /><path d="M14 5.5v13" strokeDasharray="2 2.5" /></>);
export const UsersIcon = icon(<><circle cx="9" cy="8.5" r="3.2" /><path d="M3.5 19.5c.6-3 2.8-4.5 5.5-4.5s4.9 1.5 5.5 4.5" /><path d="M15.5 5.6a3.2 3.2 0 0 1 0 5.8M17.8 15.2c1.6.7 2.5 2.1 2.9 4.3" /></>);
export const ShieldCheckIcon = icon(<><path d="M12 3.5 5 6v5c0 4.6 3 7.7 7 9.5 4-1.8 7-4.9 7-9.5V6l-7-2.5Z" /><path d="m9.3 12 2 2 3.6-3.8" /></>);
export const ArrowLeftIcon = icon(<path d="M19.5 12h-15M11 5.5 4.5 12l6.5 6.5" />);
export const LogoutIcon = icon(<><path d="M14 4H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h7" /><path d="M10 12h11M18 8.5 21.5 12 18 15.5" /></>);
export const MenuIcon = icon(<path d="M4 7h16M4 12h16M4 17h16" />);
export const SearchIcon = icon(<><circle cx="11" cy="11" r="6.5" /><path d="m20 20-4.2-4.2" /></>);
export const CloseIcon = icon(<path d="M6 6l12 12M18 6 6 18" />);
export const SidebarIcon = icon(<><rect x="3.5" y="4.5" width="17" height="15" rx="3" /><path d="M9.5 4.5v15" /></>);
export const SunIcon = icon(<><circle cx="12" cy="12" r="3.8" /><path d="M12 3.5v2M12 18.5v2M3.5 12h2M18.5 12h2M6 6l1.4 1.4M16.6 16.6 18 18M18 6l-1.4 1.4M7.4 16.6 6 18" /></>);
export const MoonIcon = icon(<path d="M19.5 14.6A7.6 7.6 0 0 1 9.4 4.5a7.6 7.6 0 1 0 10.1 10.1Z" />);
export const ArrowUpRightIcon = icon(<path d="M7 17 17 7M8.5 7H17v8.5" />);
export const CalendarIcon = icon(<><rect x="3.5" y="5" width="17" height="15.5" rx="2.6" /><path d="M3.5 10h17M8 3v4M16 3v4" /></>);
export const CoinIcon = icon(<><circle cx="12" cy="12" r="8.5" /><path d="M14.8 9.2c-.5-.9-1.5-1.4-2.8-1.4-1.6 0-2.7.8-2.7 2 0 1.3 1.1 1.7 2.7 2.1 1.7.4 2.9.9 2.9 2.2 0 1.2-1.2 2-2.9 2-1.4 0-2.5-.6-3-1.6M12 6.2v1.6M12 16.2v1.6" /></>);
export const TriangleIcon = (props: IconProps) => (
  <svg viewBox="0 0 8 8" width="8" height="8" fill="currentColor" aria-hidden="true" focusable="false" {...props}>
    <path d="M4 1.2 7.4 6.8H.6L4 1.2Z" />
  </svg>
);
export const AlertIcon = icon(<><path d="M12 4.2 3.2 19.3h17.6L12 4.2Z" /><path d="M12 10v4.2M12 16.9v.1" /></>);
export const ClockIcon = icon(<><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></>);
export const CheckIcon = icon(<><circle cx="12" cy="12" r="8.5" /><path d="m8.6 12.2 2.4 2.4 4.4-4.6" /></>);
export const KeyIcon = icon(<><circle cx="8" cy="14" r="3.6" /><path d="m10.6 11.4 8.4-8.4M15.5 6.5l2.5 2.5M13 9l2 2" /></>);
