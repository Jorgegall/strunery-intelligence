export type NavItem = {
  href: string;
  label: string;
  description: string;
};

export const NAV_ITEMS: NavItem[] = [
  {
    href: "/",
    label: "Overview",
    description: "Product summary and data connection status.",
  },
  {
    href: "/discover",
    label: "Discover",
    description: "Surface assets and market movements worth a closer look.",
  },
  {
    href: "/analyze",
    label: "Analyze",
    description: "Study a single asset in depth before forming a view.",
  },
  {
    href: "/decision-log",
    label: "Decision Log",
    description: "Record what you decided, and why, to review later.",
  },
];
