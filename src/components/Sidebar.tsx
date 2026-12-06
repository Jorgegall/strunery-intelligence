"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV_ITEMS } from "@/lib/navigation";

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="border-b border-graphite-800 md:fixed md:inset-y-0 md:left-0 md:w-60 md:border-r md:border-b-0">
      <div className="flex h-full flex-col gap-6 px-6 py-5 md:gap-14 md:py-10">
        <Link href="/" className="block">
          <span className="block text-[11px] font-medium tracking-[0.32em] text-ink-100">
            STRUNERY
          </span>
          <span className="block text-[11px] tracking-[0.32em] text-ink-500">
            INTELLIGENCE
          </span>
        </Link>

        <nav aria-label="Main">
          <ul className="flex gap-5 overflow-x-auto md:flex-col md:gap-1">
            {NAV_ITEMS.map((item) => {
              const active = isActive(pathname, item.href);
              return (
                <li key={item.href} className="shrink-0">
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={`group flex items-center gap-3 py-1.5 text-sm transition-colors md:py-2 ${
                      active
                        ? "text-ink-100"
                        : "text-ink-500 hover:text-ink-300"
                    }`}
                  >
                    <span
                      aria-hidden
                      className={`hidden h-px w-3 transition-all md:block ${
                        active
                          ? "w-5 bg-accent"
                          : "bg-graphite-700 group-hover:w-4"
                      }`}
                    />
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <p className="mt-auto hidden text-xs leading-relaxed text-ink-500 md:block">
          Discover. Analyze. Decide.
        </p>
      </div>
    </aside>
  );
}
