import { ADMIN_NAV_ITEMS } from "@hotel/shared";
import { describe, expect, it } from "vitest";
import {
  buildNavigation,
  findActiveHref,
} from "../../../src/app/dashboard/_components/navigation";

const everything = Object.fromEntries(
  [
    "/dashboard",
    "/dashboard/pending",
    "/dashboard/training",
    ...ADMIN_NAV_ITEMS.map((item) => item.href),
  ].map((href) => [href, true]),
);

const hrefs = (groups: ReturnType<typeof buildNavigation>) =>
  groups.flatMap((group) => group.items.map((item) => item.href));

describe("menu lateral", () => {
  it("mostra só as rotas liberadas e esconde o grupo que ficou vazio", () => {
    const groups = buildNavigation({
      "/dashboard": true,
      "/dashboard/reservations": true,
      "/dashboard/cash": false,
      "/dashboard/users": false,
    });

    expect(groups.map((group) => group.id)).toEqual(["inicio", "operacao"]);
    expect(hrefs(groups)).toEqual(["/dashboard", "/dashboard/reservations"]);
  });

  it("sem nenhuma permissão de módulo, sobra só o início", () => {
    expect(hrefs(buildNavigation({ "/dashboard": true }))).toEqual([
      "/dashboard",
    ]);
  });

  it("todo módulo do catálogo aparece uma vez, com o rótulo do catálogo", () => {
    const groups = buildNavigation(everything);
    const links = groups.flatMap((group) => group.items);

    for (const item of ADMIN_NAV_ITEMS) {
      expect(links.filter((link) => link.href === item.href)).toEqual([
        { href: item.href, label: item.label },
      ]);
    }
    expect(new Set(hrefs(groups)).size).toBe(hrefs(groups).length);
    expect(groups.some((group) => group.id === "outros")).toBe(false);
  });

  it("agrupa por área de trabalho", () => {
    const groups = Object.fromEntries(
      buildNavigation(everything).map((group) => [
        group.label ?? "",
        group.items.map((item) => item.label),
      ]),
    );

    expect(groups[""]).toEqual(["Início", "Pendências"]);
    expect(groups["Operação"]).toContain("Reservas");
    expect(groups["Financeiro"]).toContain("Caixa e fechamento");
    expect(groups["Cadastros"]).toContain("Quartos");
    expect(groups["Administração"]).toEqual([
      "Usuários",
      "Roles",
      "Permissões",
      "Treinamento",
    ]);
  });
});

describe("item ativo do menu", () => {
  const groups = buildNavigation(everything);

  it("marca o módulo nas subpáginas", () => {
    expect(findActiveHref("/dashboard/reservations/view", groups)).toBe(
      "/dashboard/reservations",
    );
  });

  it("não confunde módulos com prefixo parecido", () => {
    expect(findActiveHref("/dashboard/season-room-rates/view", groups)).toBe(
      "/dashboard/season-room-rates",
    );
    expect(findActiveHref("/dashboard/seasons/create", groups)).toBe(
      "/dashboard/seasons",
    );
  });

  it("início só fica ativo na própria página", () => {
    expect(findActiveHref("/dashboard", groups)).toBe("/dashboard");
    expect(findActiveHref("/dashboard/sem-modulo", groups)).toBeNull();
  });

  it("rota de módulo escondido não ativa nada", () => {
    const limited = buildNavigation({ "/dashboard": true });
    expect(findActiveHref("/dashboard/users/view", limited)).toBeNull();
  });
});
