"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

// Link da barra inferior que destaca a página atual (só aparência).
export function NavLink({ href, children }: { href: string; children: ReactNode }) {
  const pathname = usePathname() ?? "";
  const ativo = href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <Link
      href={href}
      className={`nav-item${ativo ? " ativo" : ""}`}
      aria-current={ativo ? "page" : undefined}
    >
      {children}
    </Link>
  );
}
