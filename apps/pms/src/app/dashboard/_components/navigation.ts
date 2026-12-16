import { ADMIN_NAV_ITEMS } from "@hotel/shared";

export type NavLink = { href: string; label: string };
export type NavGroup = { id: string; label: string | null; items: NavLink[] };

/** Rotas de entrada que não são módulos do catálogo compartilhado. */
const SHELL_LINKS: NavLink[] = [
  { href: "/dashboard", label: "Início" },
  { href: "/dashboard/pending", label: "Pendências" },
  { href: "/dashboard/training", label: "Treinamento" },
];

/** Agrupa os módulos pela área de trabalho de quem usa, não pela estrutura do sistema. */
const GROUPS: { id: string; label: string | null; hrefs: string[] }[] = [
  { id: "inicio", label: null, hrefs: ["/dashboard", "/dashboard/pending"] },
  {
    id: "operacao",
    label: "Operação",
    hrefs: [
      "/dashboard/reservations",
      "/dashboard/governance",
      "/dashboard/maintenance",
      "/dashboard/consumption",
      "/dashboard/inventory",
    ],
  },
  {
    id: "financeiro",
    label: "Financeiro",
    hrefs: [
      "/dashboard/transactions",
      "/dashboard/cash",
      "/dashboard/procurement",
    ],
  },
  {
    id: "cadastros",
    label: "Cadastros",
    hrefs: [
      "/dashboard/hotels",
      "/dashboard/rooms",
      "/dashboard/customers",
      "/dashboard/products",
      "/dashboard/organizations",
      "/dashboard/seasons",
      "/dashboard/season-room-rates",
    ],
  },
  {
    id: "administracao",
    label: "Administração",
    hrefs: [
      "/dashboard/users",
      "/dashboard/roles",
      "/dashboard/permissions",
      "/dashboard/training",
    ],
  },
];

const LABELS = new Map<string, string>(
  [...SHELL_LINKS, ...ADMIN_NAV_ITEMS].map((item) => [item.href, item.label]),
);

/**
 * Monta o menu só com as rotas liberadas. Grupo sem item some. Um módulo novo do catálogo que
 * ainda não foi encaixado num grupo vai para "Outros", para nunca sumir do menu por esquecimento.
 */
export function buildNavigation(access: Record<string, boolean>): NavGroup[] {
  const grouped = new Set(GROUPS.flatMap((group) => group.hrefs));
  const ungrouped = ADMIN_NAV_ITEMS.map((item) => item.href).filter(
    (href) => !grouped.has(href),
  );
  const groups = [
    ...GROUPS,
    { id: "outros", label: "Outros", hrefs: ungrouped },
  ];

  return groups
    .map((group) => ({
      id: group.id,
      label: group.label,
      items: group.hrefs
        .filter((href) => access[href])
        .map((href) => ({ href, label: LABELS.get(href) ?? href })),
    }))
    .filter((group) => group.items.length > 0);
}

/** O item mais específico que contém a rota atual. "Início" só vale na própria página. */
export function findActiveHref(
  pathname: string,
  groups: NavGroup[],
): string | null {
  let best: string | null = null;
  for (const { href } of groups.flatMap((group) => group.items)) {
    const matches =
      pathname === href ||
      (href !== "/dashboard" && pathname.startsWith(`${href}/`));
    if (matches && (!best || href.length > best.length)) best = href;
  }
  return best;
}

export const SIDEBAR_COOKIE = "pms_sidebar";
export const SIDEBAR_COLLAPSED = "collapsed";
