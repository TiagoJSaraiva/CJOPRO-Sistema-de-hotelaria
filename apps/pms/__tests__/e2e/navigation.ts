import type { Locator, Page } from "@playwright/test";

const MAIN_NAVIGATION = "Navegação principal do PMS";

/** No celular o menu fica numa gaveta; no desktop já está aberto ao lado. */
export async function openMainNavigation(page: Page): Promise<Locator> {
  const toggle = page.getByRole("button", { name: "Abrir menu" });
  if (await toggle.isVisible()) await toggle.click();
  return page.getByRole("navigation", { name: MAIN_NAVIGATION });
}

export async function closeMainNavigation(page: Page): Promise<void> {
  if (await page.getByRole("button", { name: "Fechar menu" }).isVisible()) {
    await page.keyboard.press("Escape");
  }
}
