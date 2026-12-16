// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

const { pathname } = vi.hoisted(() => ({
  pathname: vi.fn(() => "/dashboard/reservations/view"),
}));
vi.mock("next/navigation", () => ({ usePathname: pathname }));

import { DashboardShell } from "../../../../src/app/dashboard/_components/DashboardShell";
import type { NavGroup } from "../../../../src/app/dashboard/_components/navigation";

const navigation: NavGroup[] = [
  {
    id: "inicio",
    label: null,
    items: [{ href: "/dashboard", label: "Início" }],
  },
  {
    id: "operacao",
    label: "Operação",
    items: [
      { href: "/dashboard/reservations", label: "Reservas" },
      { href: "/dashboard/governance", label: "Governança" },
    ],
  },
];

function renderShell(initialCollapsed = false) {
  return render(
    <DashboardShell
      navigation={navigation}
      initialCollapsed={initialCollapsed}
      headerContent={<span>Hotel ativo: Aurora</span>}
    >
      <h1>Calendário</h1>
    </DashboardShell>,
  );
}

afterEach(() => {
  cleanup();
  document.cookie = "pms_sidebar=; path=/; max-age=0";
});

describe("DashboardShell", () => {
  it("mantém o nome da navegação principal, os grupos e a página atual", () => {
    renderShell();

    const nav = screen.getByRole("navigation", {
      name: "Navegação principal do PMS",
    });
    expect(nav).toBeTruthy();
    expect(screen.getByRole("list", { name: "Operação" })).toBeTruthy();
    expect(
      screen
        .getByRole("link", { name: "Reservas" })
        .getAttribute("aria-current"),
    ).toBe("page");
    expect(
      screen
        .getByRole("link", { name: "Governança" })
        .getAttribute("aria-current"),
    ).toBeNull();
    expect(screen.getByRole("banner").textContent).toContain("Hotel ativo:");
    expect(screen.getByRole("main").textContent).toContain("Calendário");
  });

  it("no celular abre a gaveta com foco dentro, fecha com Escape e devolve o foco", async () => {
    const user = userEvent.setup();
    renderShell();

    const open = screen.getByRole("button", { name: "Abrir menu" });
    expect(open.getAttribute("aria-expanded")).toBe("false");
    await user.click(open);

    const drawer = screen.getByRole("dialog", { name: "Menu do PMS" });
    expect(open.getAttribute("aria-expanded")).toBe("true");
    expect(drawer.contains(document.activeElement)).toBe(true);

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(open);
  });

  it("fecha a gaveta ao escolher um módulo ou pelo botão de fechar", async () => {
    const user = userEvent.setup();
    renderShell();

    await user.click(screen.getByRole("button", { name: "Abrir menu" }));
    await user.click(screen.getByRole("link", { name: "Governança" }));
    expect(screen.queryByRole("dialog")).toBeNull();

    await user.click(screen.getByRole("button", { name: "Abrir menu" }));
    await user.click(screen.getByRole("button", { name: "Fechar menu" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("no desktop recolhe e mostra o menu e lembra a escolha em cookie", async () => {
    const user = userEvent.setup();
    renderShell();

    const toggle = screen.getByRole("button", { name: "Recolher menu" });
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    await user.click(toggle);

    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(toggle.getAttribute("aria-label")).toBe("Mostrar menu");
    expect(document.cookie).toContain("pms_sidebar=collapsed");

    await user.click(toggle);
    expect(toggle.getAttribute("aria-label")).toBe("Recolher menu");
    expect(document.cookie).not.toContain("pms_sidebar=collapsed");
  });

  it("começa recolhido quando o servidor leu a preferência", () => {
    renderShell(true);
    expect(
      screen
        .getByRole("button", { name: "Mostrar menu" })
        .getAttribute("aria-expanded"),
    ).toBe("false");
  });
});
