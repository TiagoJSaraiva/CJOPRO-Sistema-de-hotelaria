"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useState, type ReactNode } from "react";
import {
  findActiveHref,
  SIDEBAR_COLLAPSED,
  SIDEBAR_COOKIE,
  type NavGroup,
} from "./navigation";
import { useModalFocus } from "./useModalFocus";

type DashboardShellProps = {
  navigation: NavGroup[];
  /** Conteúdo do cabeçalho renderizado no servidor: alertas, hotel ativo e conta. */
  headerContent: ReactNode;
  initialCollapsed?: boolean;
  children: ReactNode;
};

const SIDEBAR_ID = "menu-lateral";

function MenuIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" className="h-5 w-5">
      <path
        d="M3 5.5h14M3 10h14M3 14.5h14"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" className="h-5 w-5">
      <path
        d="M5 5l10 10M15 5L5 15"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function DashboardShell({
  navigation,
  headerContent,
  initialCollapsed = false,
  children,
}: DashboardShellProps) {
  const pathname = usePathname();
  const activeHref = findActiveHref(pathname ?? "", navigation);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(initialCollapsed);
  const closeDrawer = useCallback(() => setDrawerOpen(false), []);
  const drawerRef = useModalFocus<HTMLElement>(drawerOpen, closeDrawer);

  const toggleCollapsed = () => {
    const next = !collapsed;
    setCollapsed(next);
    document.cookie = next
      ? `${SIDEBAR_COOKIE}=${SIDEBAR_COLLAPSED}; path=/; max-age=31536000; samesite=lax`
      : `${SIDEBAR_COOKIE}=; path=/; max-age=0; samesite=lax`;
  };

  // No celular o menu é uma gaveta modal; no desktop fica fixo ao lado, a menos que recolhido.
  const sidebarVisibility = drawerOpen
    ? "flex"
    : collapsed
      ? "hidden"
      : "hidden lg:flex";

  return (
    <div className="min-h-screen lg:flex">
      <a
        href="#pms-main-content"
        className="fixed left-4 top-4 z-[2000] -translate-y-24 rounded-control bg-lobby-strong px-4 py-3 font-semibold text-white transition-transform focus:translate-y-0"
      >
        Pular para o conteúdo
      </a>

      {drawerOpen ? (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-40 bg-ink/40 lg:hidden"
          onClick={closeDrawer}
        />
      ) : null}

      <aside
        id={SIDEBAR_ID}
        ref={drawerRef}
        tabIndex={-1}
        role={drawerOpen ? "dialog" : undefined}
        aria-modal={drawerOpen ? true : undefined}
        aria-label={drawerOpen ? "Menu do PMS" : undefined}
        className={`${sidebarVisibility} fixed inset-y-0 left-0 z-50 w-[17rem] max-w-[85vw] flex-col bg-sidebar text-sidebar-text lg:sticky lg:top-0 lg:z-auto lg:h-screen lg:max-w-none lg:shrink-0`}
      >
        <div className="flex items-center justify-between gap-2 px-5 pb-4 pt-5">
          <Link
            href="/dashboard"
            aria-label="Voltar para início"
            className="group inline-flex items-baseline gap-2 rounded-control text-sidebar-text no-underline focus-visible:outline-brass-light"
            onClick={closeDrawer}
          >
            <span className="text-[1.0625rem] font-bold tracking-[-0.01em]">
              Hotelaria
            </span>
            <span className="rounded-[3px] bg-brass px-1.5 py-px text-[0.6875rem] font-bold text-sidebar">
              PMS
            </span>
          </Link>
          {drawerOpen ? (
            <button
              type="button"
              onClick={closeDrawer}
              aria-label="Fechar menu"
              className="inline-flex h-10 w-10 items-center justify-center rounded-control text-sidebar-text hover:bg-white/10 focus-visible:outline-brass-light lg:hidden"
            >
              <CloseIcon />
            </button>
          ) : null}
        </div>

        <nav
          aria-label="Navegação principal do PMS"
          className="flex-1 overflow-y-auto px-3 pb-6 [scrollbar-color:rgba(169,189,181,0.4)_transparent] [scrollbar-width:thin]"
        >
          {navigation.map((group) => (
            <div key={group.id} className="mt-4 first:mt-0">
              {group.label ? (
                <p
                  id={`menu-grupo-${group.id}`}
                  className="mb-1 px-3 text-[0.8125rem] font-medium text-sidebar-muted"
                >
                  {group.label}
                </p>
              ) : null}
              <ul
                aria-labelledby={
                  group.label ? `menu-grupo-${group.id}` : undefined
                }
                className="m-0 grid list-none gap-px p-0"
              >
                {group.items.map((item) => {
                  const isActive = item.href === activeHref;
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        aria-current={isActive ? "page" : undefined}
                        onClick={closeDrawer}
                        className={`relative flex min-h-[2.375rem] items-center rounded-control px-3 py-1.5 no-underline transition-colors focus-visible:outline-brass-light ${
                          isActive
                            ? "bg-white/10 font-semibold text-white before:absolute before:inset-y-1.5 before:left-0 before:w-[3px] before:rounded-full before:bg-brass-light"
                            : "text-sidebar-text/90 hover:bg-white/5 hover:text-white"
                        }`}
                      >
                        {item.label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex min-h-[3.5rem] flex-wrap items-center gap-x-3 gap-y-2 border-b border-line bg-paper px-3 py-2 sm:px-5 lg:px-8">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Abrir menu"
            aria-controls={SIDEBAR_ID}
            aria-expanded={drawerOpen}
            className="pms-button-quiet -ml-1 px-2 lg:hidden"
          >
            <MenuIcon />
          </button>
          <button
            type="button"
            onClick={toggleCollapsed}
            aria-label={collapsed ? "Mostrar menu" : "Recolher menu"}
            aria-controls={SIDEBAR_ID}
            aria-expanded={!collapsed}
            className="pms-button-quiet -ml-2 hidden px-2 lg:inline-flex"
          >
            <MenuIcon />
          </button>
          <div className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-x-4 gap-y-2">
            {headerContent}
          </div>
        </header>

        <main
          id="pms-main-content"
          tabIndex={-1}
          className="w-full min-w-0 flex-1 px-3 py-5 outline-none sm:px-5 lg:px-8 lg:py-7"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
