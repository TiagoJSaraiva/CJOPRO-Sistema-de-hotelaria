import { resolve } from "node:path";
import type { BrowserContext, Page } from "@playwright/test";
import { expect, test } from "./axe-test";
import { closeMainNavigation, openMainNavigation } from "./navigation";

const REFERENCE_TIME = new Date("2026-05-12T15:00:00.000Z");
const TEST_TAGS = ["@visual", "@a11y"];
const MOCK_BACKEND_URL = `http://127.0.0.1:${process.env.PMS_E2E_BACKEND_PORT || "4334"}`;

async function authenticate(
  context: BrowserContext,
  baseURL: string,
  token = "e2e-token",
) {
  await context.addCookies([
    {
      name: "pms_session_token",
      value: token,
      url: baseURL,
      httpOnly: true,
      sameSite: "Lax",
    },
    {
      name: "pms_active_hotel",
      value: "hotel-e2e",
      url: baseURL,
      httpOnly: true,
      sameSite: "Lax",
    },
  ]);
}

async function preparePage(page: Page) {
  await page.clock.setFixedTime(REFERENCE_TIME);
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
}

async function stabilizeVisualState(page: Page) {
  await page.addStyleTag({ content: "* { cursor: none !important; }" });
  await page.evaluate(() => document.fonts.ready);
  // Uma imagem que não carregou não pode virar referência visual (QA-031).
  await expect
    .poll(() =>
      page.evaluate(() =>
        Array.from(document.images)
          .filter((image) => image.complete && image.naturalWidth === 0)
          .map((image) => image.currentSrc || image.src),
      ),
    )
    .toEqual([]);
}

test.describe("PMS UI quality", () => {
  test(
    "consulta compras, organizações, lotes e caixa da etapa 5",
    { tag: TEST_TAGS },
    async ({ page, context, baseURL, auditAccessibility }) => {
      test.setTimeout(90_000);
      await authenticate(context, baseURL!, "operations-e2e-token");
      await preparePage(page);

      await page.goto("/dashboard/procurement");
      await expect(
        page.getByRole("heading", { name: "Compras e reposição" }),
      ).toBeVisible();
      await expect(
        page.getByText("Configure antes de submeter compras."),
      ).toBeVisible();
      await auditAccessibility("compras-e-reposicao");

      await page.goto("/dashboard/organizations");
      await expect(
        page.getByText("Fornecedor Hotelaria").first(),
      ).toBeVisible();
      await auditAccessibility("organizacoes");

      await page.goto("/dashboard/inventory/lots");
      await expect(
        page.getByRole("heading", { name: "Lotes e validade" }),
      ).toBeVisible();
      await auditAccessibility("estoque-lotes");

      await page.request.post(`${MOCK_BACKEND_URL}/test/reset-cash`);
      await page.goto("/dashboard/cash");
      await expect(
        page.getByRole("heading", { name: "Caixa e fechamento" }),
      ).toBeVisible();
      await expect(page.getByText("Caixa da recepção").first()).toBeVisible();
      await expect(page.getByText("Dia sem movimentação.")).toBeVisible();
      await expect(
        page.getByText(/Cadastrar caixa → abrir sessão/),
      ).toBeVisible();
      await expect(
        page.getByText(/valor esperado protegido até a contagem/),
      ).toBeVisible();
      await expect(page.getByText(/Esperado: R\$\s*150/)).toBeVisible();
      await expect(page.getByText(/Contado: R\$\s*149/)).toBeVisible();
      await expect(
        page.getByText(/encerrado por Bruno Supervisor/),
      ).toBeVisible();
      await page.getByLabel("Valor contado").fill("150");
      await page.getByRole("button", { name: "Enviar contagem cega" }).click();
      await expect(page).toHaveURL(/status=counted/);
      await expect(page.getByText(/esperado R\$\s*150/)).toBeVisible();
      await auditAccessibility("caixa-e-fechamento");
      await page.getByTestId("daily-cash-sessions").scrollIntoViewIfNeeded();
      await stabilizeVisualState(page);
      await expect(page).toHaveScreenshot("cash-daily-reconciliation.png");
    },
  );

  test("consulta pré-chegada, tarifas, canais e indicadores da etapa 6", async ({
    page,
    context,
    baseURL,
    auditAccessibility,
  }) => {
    test.setTimeout(90_000);
    await authenticate(context, baseURL!, "operations-e2e-token");
    await preparePage(page);

    await page.goto("/dashboard/reservations/prearrival");
    await expect(page.getByText(/1 chegada\(s\) próxima\(s\)/)).toBeVisible();
    await auditAccessibility("reservas-pre-chegada");

    await page.goto("/dashboard/reservations/rates");
    await expect(
      page.getByRole("heading", { name: "Planos cadastrados" }),
    ).toBeVisible();
    await auditAccessibility("reservas-tarifas");

    await page.goto("/dashboard/reservations/channels");
    await expect(
      page.getByRole("heading", { name: "Venda direta" }),
    ).toBeVisible();
    await expect(page.getByText("HospedaLink Sandbox").first()).toBeVisible();
    await expect(
      page.getByRole("option", { name: "Standard (12 quarto(s))" }),
    ).toBeAttached();
    await auditAccessibility("reservas-canais");

    await page.goto(
      "/dashboard/reservations/analytics?from=2026-05-12&to=2026-05-12",
    );
    await expect(page.getByRole("heading", { name: "Previsão" })).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Realizado" }),
    ).toBeVisible();
    await auditAccessibility("reservas-indicadores");
  });

  test(
    "controla o relógio operacional somente no treinamento local",
    { tag: TEST_TAGS },
    async ({ page, context, baseURL, auditAccessibility }) => {
      await authenticate(context, baseURL!, "operations-e2e-token");
      await preparePage(page);

      await page.goto("/dashboard/training");
      await expect(
        page.getByRole("heading", { name: "Treinamento local" }),
      ).toBeVisible();
      await expect(page.getByText("Congelado", { exact: true })).toBeVisible();
      await expect(page.getByText("America/Sao_Paulo")).toBeVisible();
      await expect(
        page.getByText(
          /Sessões e controles de segurança continuam usando o tempo real/,
        ),
      ).toBeVisible();
      await expect(
        page.getByText(
          /restauração destrutiva de cenários existe somente no comando/,
        ),
      ).toBeVisible();
      await auditAccessibility("treinamento-local");
      await page
        .locator('[data-usage-guide="training-clock-status"]')
        .scrollIntoViewIfNeeded();
      await stabilizeVisualState(page);
      await expect(page).toHaveScreenshot("training-operational-clock.png");
    },
  );

  test(
    "organiza cobranças incompatíveis e preserva os dois recibos",
    { tag: TEST_TAGS },
    async ({ page, context, baseURL, auditAccessibility }) => {
      await authenticate(context, baseURL!, "consumption-e2e-token");
      await preparePage(page);
      await page.request.post(`${MOCK_BACKEND_URL}/test/split-consumption`);
      await page.goto("/dashboard/consumption/launch?stay_id=stay-2");
      await page
        .getByRole("spinbutton", { name: "Quantidade de Café espresso" })
        .fill("1");
      await page
        .getByRole("spinbutton", { name: "Quantidade de Massagem relaxante" })
        .fill("1");
      await page
        .getByRole("button", { name: "Organizar cobranças", exact: true })
        .click();
      await expect(
        page.getByRole("button", { name: "Confirmar este grupo" }),
      ).toHaveCount(2);
      await auditAccessibility("consumption-split-queue");
      await stabilizeVisualState(page);
      await expect(page).toHaveScreenshot("consumption-split-queue.png");
      await page
        .getByRole("button", { name: "Confirmar este grupo" })
        .first()
        .click();
      await expect(
        page.getByText("Comanda lançada", { exact: true }),
      ).toHaveCount(1);
      await page
        .getByLabel("Referência", { exact: true })
        .fill("PIX-SEGUNDO-GRUPO");
      await page.getByRole("button", { name: "Confirmar este grupo" }).click();
      await expect(
        page.getByText("Comanda lançada", { exact: true }),
      ).toHaveCount(2);
      await expect(
        page.getByText(/Todos os grupos foram tratados/),
      ).toBeVisible();
      await auditAccessibility("consumption-split-receipts");
    },
  );
  test(
    "central de pendências: leitura e responsabilidade",
    { tag: TEST_TAGS },
    async ({ page, context, baseURL, auditAccessibility }) => {
      await authenticate(context, baseURL!, "management-e2e-token");
      await preparePage(page);
      await page.goto("/dashboard/pending");
      await expect(
        page.getByRole("heading", { name: "Pendências", exact: true }),
      ).toBeVisible();
      await page
        .getByRole("button", { name: "Marcar lida", exact: true })
        .click();
      await expect(page.getByText(/Lida por você/)).toBeVisible();
      await page.getByRole("button", { name: "Assumir", exact: true }).click();
      await expect(page.getByText("Responsável: Marina Costa")).toBeVisible();
      await page.getByRole("button", { name: "Devolver à fila" }).click();
      await expect(
        page.getByText("Responsável: Sem responsável"),
      ).toBeVisible();
      await page.getByRole("button", { name: "Guia desta página" }).click();
      await expect(
        page.getByText("Confira os totais do hotel", { exact: true }),
      ).toBeVisible();
      await page.keyboard.press("Escape");
      await auditAccessibility("operational-pending");
      await stabilizeVisualState(page);
      await expect(page).toHaveScreenshot("operational-pending.png");
    },
  );
  test(
    "orientação abre o saldo assumido no hotel ativo",
    { tag: "@a11y" },
    async ({ page, context, request, baseURL, auditAccessibility }) => {
      await request.post(`${MOCK_BACKEND_URL}/test/orientation`);
      await authenticate(context, baseURL!, "management-e2e-token");
      await preparePage(page);
      await page.goto("/dashboard/pending");

      await expect(
        page.locator("header").getByText(/Hotel ativo:/),
      ).toBeVisible();
      await expect(
        page.getByText("Saldo pendente no quarto 102", { exact: true }),
      ).toBeVisible();
      await page.getByRole("button", { name: "Marcar lida" }).click();
      await page.getByRole("button", { name: "Assumir" }).click();
      await expect(page.getByText("Responsável: Marina Costa")).toBeVisible();
      await page.getByRole("button", { name: "Abrir contexto" }).click();

      await expect(page).toHaveURL(
        /\/dashboard\/reservations\/account\?stay_id=stay-2$/,
      );
      await expect(
        page.getByRole("heading", { name: "Conta da estadia", exact: true }),
      ).toBeVisible();
      await expect(
        page.getByRole("heading", { name: "Quarto 102", exact: true }),
      ).toBeVisible();
      await expect(
        page.getByText("R$ 360,00", { exact: true }).first(),
      ).toBeVisible();
      await auditAccessibility("orientation-stay-account");
      await request.post(`${MOCK_BACKEND_URL}/test/reset-state`);
    },
  );
  test(
    "filas de pendências preservam totais ao assumir, devolver e navegar",
    { tag: TEST_TAGS },
    async ({ page, context, request, baseURL, auditAccessibility }) => {
      test.setTimeout(90_000);
      await request.post(`${MOCK_BACKEND_URL}/test/orientation`);
      try {
        for (const query of [
          "status=claimed",
          "source=inventory",
          "kind=critical_stock",
          "severity=critical",
          "read=read",
          "assignee=me",
          "page=2",
        ]) {
          const response = await request.get(
            `${MOCK_BACKEND_URL}/admin/operational-pending?${query}`,
          );
          expect(await response.json()).toMatchObject({
            items: [],
            summary: { open: 1, claimed: 0, resolved: 0, unread: 1 },
          });
        }
        await authenticate(context, baseURL!, "management-e2e-token");
        await preparePage(page);
        const cards = page.getByRole("region", {
          name: "Resumo de pendências do hotel ativo",
        });
        const assertCounts = async (
          open: number,
          claimed: number,
          unread: number,
        ) => {
          await expect(
            cards.getByRole("link", { name: /^Aberta/ }).locator("strong"),
          ).toHaveText(String(open));
          await expect(
            cards.getByRole("link", { name: /^Assumida/ }).locator("strong"),
          ).toHaveText(String(claimed));
          await expect(
            cards.getByRole("link", { name: /^Resolvida/ }).locator("strong"),
          ).toHaveText("0");
          await expect(
            cards.getByRole("link", { name: /^Não lidas/ }).locator("strong"),
          ).toHaveText(String(unread));
        };
        await page.goto("/dashboard/pending");
        await assertCounts(1, 0, 1);
        await page
          .getByRole("button", { name: "Marcar lida", exact: true })
          .click();
        await assertCounts(1, 0, 0);
        await page
          .getByRole("button", { name: "Assumir", exact: true })
          .click();
        await assertCounts(0, 1, 0);
        await expect(page.getByText("Responsável: Marina Costa")).toBeVisible();
        await page.reload();
        await expect(page.getByLabel("Situação")).toHaveValue("");
        await assertCounts(0, 1, 0);
        await page.getByRole("button", { name: "Devolver à fila" }).click();
        await assertCounts(1, 0, 0);

        await cards.getByRole("link", { name: /^Aberta/ }).click();
        await expect(page).toHaveURL(/status=open$/);
        await expect(page.getByLabel("Situação")).toHaveValue("open");
        await page
          .getByRole("button", { name: "Assumir", exact: true })
          .click();
        await assertCounts(0, 1, 0);
        await expect(
          page.getByText("Nenhuma pendência neste filtro."),
        ).toBeVisible();
        await expect(
          page.getByRole("link", { name: "Abrir fila de destino" }),
        ).toHaveAttribute("href", "/dashboard/pending?status=claimed");
        await auditAccessibility("pending-open-after-claim");
        await expect(page.getByRole("status")).toBeFocused();
        await page.evaluate(() => window.scrollTo(0, 0));
        await stabilizeVisualState(page);
        await expect(page).toHaveScreenshot("operational-pending-filtered.png");
        await page.reload();
        await assertCounts(0, 1, 0);
        await expect(
          page.getByText("Nenhuma pendência neste filtro."),
        ).toBeVisible();
        await cards.getByRole("link", { name: /^Assumida/ }).click();
        await expect(page.getByLabel("Situação")).toHaveValue("claimed");
        await expect(page.getByText("Responsável: Marina Costa")).toBeVisible();
        await page.goBack();
        await expect(page.getByLabel("Situação")).toHaveValue("open");
        await expect(
          page.getByText("Nenhuma pendência neste filtro."),
        ).toBeVisible();
        await page.goForward();
        await expect(page.getByLabel("Situação")).toHaveValue("claimed");
        await page.getByRole("button", { name: "Devolver à fila" }).click();
        await assertCounts(1, 0, 0);
        await expect(
          page.getByText("Nenhuma pendência neste filtro."),
        ).toBeVisible();
        await cards.getByRole("link", { name: /^Aberta/ }).click();
        await expect(
          page.getByText("Responsável: Sem responsável"),
        ).toBeVisible();
        await expect(page.getByText(/Lida por você/)).toBeVisible();
        await page.getByLabel("Minha leitura").selectOption("unread");
        await page.getByRole("button", { name: "Aplicar filtros" }).click();
        await expect(page).toHaveURL(/status=open&read=unread$/);
        await expect(
          page.getByText("Nenhuma pendência neste filtro."),
        ).toBeVisible();
        await assertCounts(1, 0, 0);
        await cards.getByRole("link", { name: /^Aberta/ }).click();
        await expect(page.getByLabel("Minha leitura")).toHaveValue("");
        await expect(
          page.getByText("Saldo pendente no quarto 102", { exact: true }),
        ).toBeVisible();
      } finally {
        await request.post(`${MOCK_BACKEND_URL}/test/reset-state`);
      }
    },
  );
  test(
    "governança prioriza, orienta e sincroniza o responsável",
    { tag: TEST_TAGS },
    async ({ page, context, baseURL, auditAccessibility }) => {
      await authenticate(context, baseURL!, "management-e2e-token");
      await preparePage(page);
      await page.goto("/dashboard/governance");
      await expect(
        page.getByRole("heading", { name: "Governança", exact: true }),
      ).toBeVisible();
      await expect(
        page.getByText(/Próxima chegada: 12\/05\/2026,? 15:00:00/),
      ).toBeVisible();
      await page.getByRole("button", { name: "Assumir" }).click();
      await expect(page.getByText("Responsável: Marina Costa")).toBeVisible();
      await page.getByRole("button", { name: "Guia desta página" }).click();
      await expect(
        page.getByText("Priorize pela próxima chegada", { exact: true }),
      ).toBeVisible();
      await page.keyboard.press("Escape");
      await auditAccessibility("governance-board");
      await stabilizeVisualState(page);
      await expect(page).toHaveScreenshot("governance-board.png");
    },
  );
  test(
    "recepção solicita vistoria pré-saída durante a hospedagem",
    { tag: "@a11y" },
    async ({ page, context, baseURL, auditAccessibility }) => {
      await authenticate(context, baseURL!, "management-e2e-token");
      await preparePage(page);
      await page.goto("/dashboard/reservations/view?start_date=2026-05-12");
      await page
        .getByRole("button", { name: /Abrir reserva RES-1002/ })
        .click();
      const cycleRequest = page.waitForRequest(
        (request) =>
          request.method() === "POST" &&
          request.url().endsWith("/api/governance/cycles"),
      );
      await page
        .getByRole("button", { name: "Solicitar vistoria pré-saída" })
        .click();
      expect((await cycleRequest).postDataJSON()).toMatchObject({
        source: "pre_departure",
        stay_id: "stay-2",
      });
      await auditAccessibility("pre-departure-review");
    },
  );
  test.beforeEach(async ({ page }) => {
    const response = await page.request.post(
      `${MOCK_BACKEND_URL}/test/reset-state`,
    );
    expect(response.ok()).toBe(true);
  });

  test("login", { tag: TEST_TAGS }, async ({ page, auditAccessibility }) => {
    await preparePage(page);
    await page.goto("/login");

    await expect(
      page.getByRole("heading", { name: "Entrar no PMS" }),
    ).toBeVisible();
    await page.keyboard.press("Tab");
    await expect(page.getByLabel("Email")).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(page.getByLabel("Senha")).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: "Entrar" })).toBeFocused();

    await auditAccessibility("login");
    await stabilizeVisualState(page);
    await expect(page).toHaveScreenshot("login.png");
  });

  test(
    "calendário com painel de reserva aberto",
    { tag: TEST_TAGS },
    async ({ page, context, baseURL, auditAccessibility }) => {
      test.setTimeout(90_000);
      await page.route("**/_next/image?*", async (route) => {
        if (
          new URL(route.request().url()).searchParams.get("url") ===
          "/img/logo.png"
        ) {
          await route.fulfill({
            path: resolve("public/img/logo.png"),
            contentType: "image/png",
          });
        } else await route.continue();
      });
      await preparePage(page);
      await authenticate(
        context,
        baseURL || "http://127.0.0.1:3001",
        "operations-e2e-token",
      );
      await page.goto("/dashboard/reservations/view?start_date=2026-05-12");

      await expect(page).toHaveTitle(/PMS/);
      await expect(
        page.getByRole("heading", { name: "Calendário de Reservas" }),
      ).toBeVisible();
      await expect(
        page.getByTestId("reservation-summary-metrics"),
      ).toContainText("Ocupação do recorte");
      await expect(
        page.getByTestId("reservation-summary-metrics"),
      ).toContainText("Estadias ativas");
      await expect(
        page.getByTestId("reservation-summary-metrics"),
      ).toContainText("Bloqueios");
      await expect(page.getByTestId("reservation-calendar-grid")).toBeVisible();
      await expect(page.getByTestId("reservation-side-panel")).toContainText(
        "Painel operacional",
      );

      await page.getByLabel("Selecionar 102 em 12/05/2026").click();
      await expect(page.getByTestId("reservation-side-panel")).toContainText(
        "Em seleção",
      );
      await page.getByRole("button", { name: "Simular" }).click();
      await expect(page.getByTestId("reservation-side-panel")).toContainText(
        "Resultado da simulação",
      );
      await expect(page.getByTestId("reservation-side-panel")).toContainText(
        "R$ 180,00",
      );

      await page
        .getByRole("button", { name: /Abrir reserva RES-1001/ })
        .click();
      await expect(page.getByTestId("reservation-side-panel")).toContainText(
        "Dados da estadia",
      );
      await expect(page.getByTestId("reservation-side-panel")).toContainText(
        "Ana Paula Ribeiro",
      );
      await expect(
        page.getByRole("button", { name: "Registrar pagamento" }),
      ).toBeDisabled();

      await auditAccessibility("calendario-painel-reserva");
      await stabilizeVisualState(page);
      await expect(
        page.getByText("Quantidade de hóspedes", { exact: true }),
      ).toBeVisible();
      await page.getByRole("button", { name: "Guia desta página" }).click();
      await expect(
        page.getByRole("heading", { name: "Entenda os bloqueios" }),
      ).toBeVisible();
      await page.getByRole("button", { name: "Próximo", exact: true }).click();
      await expect(
        page.getByRole("heading", { name: "Confira quem ficará hospedado" }),
      ).toBeVisible();
      await page.getByRole("button", { name: "Fechar", exact: true }).click();
      await page.getByLabel("Valor efetivamente recebido (R$)").fill("250");
      await page
        .getByRole("button", { name: "Registrar adiantamento recebido" })
        .click();
      await expect(
        page.getByText(/registrado como adiantamento/),
      ).toBeVisible();
      await expect(page.getByText("R$ 390,00")).toBeVisible();
      await page
        .getByRole("button", { name: "Gerar link de pré-chegada" })
        .click();
      await expect(
        page.getByRole("link", { name: "Abrir formulário público" }),
      ).toHaveAttribute("href", /pre-chegada\/access$/);
      await expect(page.getByText(/Horário operacional:/)).toContainText(
        "14:00:00",
      );
      await auditAccessibility("calendario-pre-chegada-link");
      await page.addStyleTag({
        content:
          'nextjs-portal { display: none !important; } a[href="#pms-main-content"] { visibility: hidden !important; }',
      });
      const arrivalPanel = page
        .locator("section")
        .filter({
          has: page.getByRole("heading", { name: "Chegada e adiantamento" }),
        })
        .last();
      await arrivalPanel.scrollIntoViewIfNeeded();
      await stabilizeVisualState(page);
      await expect(arrivalPanel).toHaveScreenshot(
        "reservations-arrival-panel.png",
      );
      await page.evaluate(() => window.scrollTo(0, 0));
      await stabilizeVisualState(page);
      await expect
        .poll(async () =>
          page
            .getByRole("img", { name: "PMS Hotelaria" })
            .evaluate((image) => (image as HTMLImageElement).naturalWidth),
        )
        .toBeGreaterThan(0);
      await expect(page).toHaveScreenshot("reservations-calendar.png");
    },
  );

  test(
    "checkout concluído",
    { tag: TEST_TAGS },
    async ({ page, context, baseURL, auditAccessibility }) => {
      await preparePage(page);
      await authenticate(context, baseURL || "http://127.0.0.1:3001");
      await page.request.post(`${MOCK_BACKEND_URL}/test/reset-stay-account`);
      await page.goto("/dashboard/reservations/checkout");

      await expect(
        page.getByRole("heading", { level: 2, name: "Checkout", exact: true }),
      ).toBeVisible();
      await page.getByLabel("Número do quarto").fill("102");
      await page.getByRole("button", { name: "Buscar" }).click();

      await expect(page.getByTestId("checkout-by-room-workflow")).toContainText(
        "Bruno Lima",
      );
      await expect(page.getByTestId("checkout-by-room-workflow")).toContainText(
        "RES-1002",
      );
      await expect(page.getByLabel("Valor", { exact: true })).toHaveValue(
        "360.00",
      );

      await page.getByRole("button", { name: "Registrar pagamento" }).click();
      await expect(page.getByTestId("checkout-by-room-workflow")).toContainText(
        "Pagamento registrado.",
      );
      await expect(page.getByLabel("Valor", { exact: true })).toHaveValue("");

      await page.getByRole("button", { name: "Confirmar checkout" }).click();
      await expect(page.getByTestId("checkout-by-room-workflow")).toContainText(
        "Checkout confirmado para o quarto 102.",
      );
      await expect(page.getByTestId("checkout-by-room-workflow")).toContainText(
        "Checked-out",
      );

      await auditAccessibility("checkout-concluido");
      await stabilizeVisualState(page);
      await expect(page).toHaveScreenshot("reservations-checkout.png");
    },
  );

  test(
    "financeiro após aplicação de filtro",
    { tag: TEST_TAGS },
    async ({ page, context, baseURL, auditAccessibility }) => {
      await preparePage(page);
      await authenticate(context, baseURL || "http://127.0.0.1:3001");
      await page.goto("/dashboard/transactions/view");

      await expect(
        page.getByRole("heading", { name: "Painel Financeiro" }),
      ).toBeVisible();
      await expect(page.getByText("Resultado realizado")).toBeVisible();
      await expect(page.getByText("Gastos pendentes")).toBeVisible();

      const reportTrigger = page.getByRole("button", {
        name: "Gerar relatório",
      });
      await reportTrigger.focus();
      await page.keyboard.press("ArrowDown");
      const filteredReportItem = page.getByRole("menuitem", {
        name: "Recorte filtrado",
      });
      const allReportItem = page.getByRole("menuitem", {
        name: "Todas do hotel",
      });
      await expect(filteredReportItem).toBeFocused();
      await auditAccessibility("financeiro-menu-relatorios");
      await page.keyboard.press("ArrowDown");
      await expect(allReportItem).toBeFocused();
      await page.keyboard.press("Escape");
      await expect(reportTrigger).toBeFocused();
      await expect(
        page.getByRole("menu", { name: "Opções de relatório financeiro" }),
      ).toBeHidden();

      const filterTrigger = page.getByRole("button", { name: "Filtrar dados" });
      await filterTrigger.focus();
      await page.keyboard.press("Enter");
      const dialog = page.getByRole("dialog", { name: "Filtros financeiros" });
      const closeDialog = page.getByRole("button", { name: "Fechar" });
      const applyFilters = page.getByRole("button", {
        name: "Aplicar filtros",
      });
      await expect(dialog).toBeVisible();
      await expect(closeDialog).toBeFocused();
      await auditAccessibility("financeiro-modal-filtros");
      await page.keyboard.press("Shift+Tab");
      await expect(applyFilters).toBeFocused();
      await page.keyboard.press("Tab");
      await expect(closeDialog).toBeFocused();
      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
      await expect(filterTrigger).toBeFocused();

      await filterTrigger.click();
      await page
        .getByPlaceholder("Categoria, fornecedor, descrição ou referência")
        .fill("Energia");
      await applyFilters.click();

      await expect(
        page.getByRole("heading", { name: "Energia elétrica" }),
      ).toBeVisible();
      await expect(
        page.getByRole("heading", { name: "Hospedagem" }),
      ).toBeHidden();
      await expect(
        page.getByText("Exibindo 1 de 3 lançamentos financeiros."),
      ).toBeVisible();

      await auditAccessibility("financeiro-filtrado");
      await stabilizeVisualState(page);
      await expect(page).toHaveScreenshot("transactions-filtered.png");
    },
  );

  test(
    "catálogo próprio e categorias",
    { tag: TEST_TAGS },
    async ({ page, context, baseURL, auditAccessibility }) => {
      const browserErrors: string[] = [];
      page.on("console", (message) => {
        if (message.type() === "error") browserErrors.push(message.text());
      });
      page.on("pageerror", (error) => browserErrors.push(error.message));
      await preparePage(page);
      await authenticate(context, baseURL || "http://127.0.0.1:3001");
      await page.goto(
        "/dashboard/products/view?productId=product-coffee&mode=view",
      );

      await expect(
        page.getByRole("heading", { name: "Produtos" }),
      ).toBeVisible();
      await expect(
        page.getByText("Café espresso", { exact: true }).last(),
      ).toBeVisible();
      await expect(page.getByText(/CAF-001/)).toBeVisible();
      await page.getByRole("tab", { name: "Informações" }).focus();
      await page.keyboard.press("ArrowRight");
      await expect(page.getByRole("tab", { name: "Preço" })).toBeFocused();
      await page.keyboard.press("ArrowRight");
      await expect(page.getByRole("tab", { name: "Histórico" })).toBeFocused();
      await expect(
        page.getByRole("listitem").filter({ hasText: "Marina Costa" }),
      ).toBeVisible();

      const filterTrigger = page.getByRole("button", { name: "Filtrar dados" });
      await filterTrigger.focus();
      await page.keyboard.press("Enter");
      const dialog = page.getByRole("dialog", { name: "Filtros de produtos" });
      await expect(dialog).toBeVisible();
      await dialog.locator("select").nth(1).selectOption("service");
      await page.getByRole("button", { name: "Aplicar filtros" }).click();
      await expect(page.getByText("Massagem relaxante")).toBeVisible();
      await expect(page.getByText("Café espresso")).toBeHidden();

      await auditAccessibility("catalogo-proprio");
      await stabilizeVisualState(page);
      await expect(page).toHaveScreenshot("products-catalog.png");

      await page.getByRole("link", { name: "Categorias" }).click();
      await expect(
        page.getByRole("heading", { name: "Categorias de produtos" }),
      ).toBeVisible();
      await expect(
        page.locator('input[name="name"][value="Frigobar"]'),
      ).toBeVisible();
      await auditAccessibility("categorias-produtos");
      expect(browserErrors).toEqual([]);
      await stabilizeVisualState(page);
      await expect(page).toHaveScreenshot("product-categories.png");
    },
  );

  test(
    "configura pontos e ofertas de consumo",
    { tag: TEST_TAGS },
    async ({ page, context, baseURL, auditAccessibility }) => {
      test.setTimeout(90_000);
      await preparePage(page);
      await authenticate(
        context,
        baseURL || "http://127.0.0.1:3001",
        "consumption-e2e-token",
      );
      await page.goto("/dashboard/consumption/points");

      await expect(
        page.getByRole("heading", { name: "Vendas e consumo" }),
      ).toBeVisible();
      await expect(
        (await openMainNavigation(page)).getByRole("link", {
          name: "Vendas e consumo",
        }),
      ).toBeVisible();
      await closeMainNavigation(page);
      await expect(page.getByText("Recepção").first()).toBeVisible();
      await page.getByRole("button", { name: "Guia desta página" }).click();
      await expect(
        page.getByRole("dialog", { name: "Organize os canais do hotel" }),
      ).toBeVisible();
      await page.keyboard.press("Escape");
      await auditAccessibility("pontos-de-consumo");
      await stabilizeVisualState(page);
      await expect(page).toHaveScreenshot("consumption-points.png");

      await page.getByLabel("Nome").first().fill("Restaurante");
      await page.getByLabel("Código interno").first().fill("REST");
      await page
        .getByRole("button", { name: "Criar ponto de consumo" })
        .click();
      await expect(page.getByText("Restaurante").first()).toBeVisible();
      const restaurant = page
        .getByRole("article")
        .filter({ hasText: "Restaurante" });
      await restaurant.getByRole("button", { name: "Arquivar" }).click();
      await expect(
        page
          .getByRole("article")
          .filter({ hasText: "Restaurante" })
          .getByRole("button", { name: "Restaurar" }),
      ).toBeVisible();
      await page
        .getByRole("article")
        .filter({ hasText: "Restaurante" })
        .getByRole("button", { name: "Restaurar" })
        .click();

      await page.getByRole("link", { name: "Ofertas" }).click();
      // Next compiles this route on its first visit in the local test server.
      await expect(page).toHaveURL(/\/consumption\/offers/, {
        timeout: 30_000,
      });
      await expect(page.getByText("Café espresso").first()).toBeVisible();
      const newPointId = await page
        .getByLabel("Ponto de consumo")
        .locator("option")
        .last()
        .getAttribute("value");
      expect(newPointId).not.toBeNull();
      await page
        .getByLabel("Ponto de consumo")
        .selectOption(newPointId as string);
      await page.getByText("Massagem relaxante").first().click();
      await page
        .getByRole("button", { name: "Vincular produtos selecionados" })
        .click();
      await expect(
        page.getByText("Configuração criada com sucesso."),
      ).toBeVisible();
      await page.getByLabel("Categoria").selectOption("category-wellness");
      await expect(page.getByText("Café espresso").last()).toBeHidden();
      await page.getByLabel("Categoria").selectOption("all");
      await page
        .getByRole("combobox", { name: "Ponto", exact: true })
        .selectOption("point-reception");
      await expect(page.getByText(/oferta\(s\) encontrada\(s\)/)).toBeVisible();
      await auditAccessibility("ofertas-de-consumo");
      await page.evaluate(() => window.scrollTo(0, 0));
      await stabilizeVisualState(page);
      await expect(page).toHaveScreenshot("consumption-offers.png");
    },
  );

  test(
    "opera o estoque básico do hotel",
    { tag: TEST_TAGS },
    async ({ page, context, baseURL, auditAccessibility }) => {
      test.setTimeout(90_000);
      await preparePage(page);
      await authenticate(
        context,
        baseURL || "http://127.0.0.1:3001",
        "inventory-e2e-token",
      );
      await page.request.post(`${MOCK_BACKEND_URL}/test/reset-inventory`);
      await page.goto("/dashboard/inventory/settings");

      await expect(
        page.getByRole("heading", { name: "Estoque" }),
      ).toBeVisible();
      await expect(
        page.getByRole("article").filter({ hasText: "Estoque central" }),
      ).toBeVisible();
      await page.getByLabel("Saldo inicial").fill("8");
      await page.getByLabel("Mínimo").fill("3");
      await page.getByLabel("Ideal").fill("12");
      await page.getByLabel("Custo médio inicial").fill("2.50");
      await page.getByRole("button", { name: "Ativar controle" }).click();
      await expect(page.getByRole("status")).toContainText("Controle ativado");

      await page.getByRole("link", { name: "Visão geral" }).click();
      await expect(page.getByText("Café espresso").first()).toBeVisible();
      await expect(page.getByText("8 em saldo")).toBeVisible();

      await page.getByRole("link", { name: "Movimentações" }).click();
      await page.getByLabel("Quantidade").first().fill("2");
      await page.getByLabel("Custo unitário").fill("3.00");
      await page.getByLabel("Motivo").first().fill("Reposição diária");
      await page.getByRole("button", { name: "Registrar" }).click();
      await expect(page.getByRole("status")).toContainText(
        "Movimento registrado",
      );
      await expect(page.getByText(/saldo 8 → 10/)).toBeVisible();

      await page.getByRole("link", { name: "Visão geral" }).click();
      await expect(page.getByText("10 em saldo")).toBeVisible();
      await page.getByRole("button", { name: "Guia desta página" }).click();
      await expect(
        page.getByRole("dialog", { name: "Acompanhe saldos" }),
      ).toBeVisible();
      await page.keyboard.press("Escape");
      await auditAccessibility("estoque-visao-geral");
      await stabilizeVisualState(page);
      await expect(page).toHaveScreenshot("inventory-overview.png");
    },
  );

  test(
    "lança consumo no fólio e consulta o recibo",
    { tag: TEST_TAGS },
    async ({ page, context, baseURL, auditAccessibility }) => {
      await preparePage(page);
      await authenticate(
        context,
        baseURL || "http://127.0.0.1:3001",
        "consumption-e2e-token",
      );
      await page.goto("/dashboard/reservations/view?start_date=2026-05-12");
      await page
        .getByRole("button", { name: /Abrir reserva RES-1002/ })
        .click();
      await page
        .getByRole("link", { name: "Lançar consumo", exact: true })
        .click();
      await expect(page).toHaveURL(/consumption\/launch\?stay_id=stay-2/);

      await expect(
        page.getByRole("heading", { name: "1. Localize a estadia" }),
      ).toBeVisible();
      await stabilizeVisualState(page);
      await expect(page).toHaveScreenshot("consumption-order-launch.png");
      await page
        .getByRole("textbox", {
          name: "Buscar estadia por quarto, reserva ou hóspede",
        })
        .fill("Quarto 102");
      await page.getByRole("button", { name: "Buscar" }).click();
      await page.getByRole("link", { name: /Quarto 102/ }).click();
      await expect(
        page.getByRole("spinbutton", { name: "Quantidade de Café espresso" }),
      ).toBeVisible();
      await page.getByRole("button", { name: "Guia desta página" }).click();
      await expect(
        page.getByRole("dialog", { name: "Localize a estadia" }),
      ).toBeVisible();
      await page.keyboard.press("Escape");
      await page
        .getByRole("spinbutton", { name: "Quantidade de Café espresso" })
        .fill("2");
      await expect(
        page.getByRole("radio", { name: "Lançamento no fólio" }),
      ).toBeChecked();
      await page.getByRole("button", { name: "Revisar comanda" }).click();
      await expect(
        page.getByRole("dialog", { name: "Confirmar comanda" }),
      ).toBeVisible();
      await auditAccessibility("confirmacao-consumo");
      await stabilizeVisualState(page);
      await expect(page).toHaveScreenshot("consumption-order-confirmation.png");
      await page.getByRole("button", { name: "Confirmar lançamento" }).click();
      await expect(page.getByText("Comanda lançada")).toBeVisible();
      await auditAccessibility("recibo-consumo");
      await stabilizeVisualState(page);
      await expect(page).toHaveScreenshot("consumption-order-receipt.png");

      await page.getByRole("link", { name: "Abrir ficha completa" }).click();
      await expect(
        page.getByText("Café espresso", { exact: true }).last(),
      ).toBeVisible();
      await expect(page.getByText("Lançamento no fólio").first()).toBeVisible();
      await expect(
        page.getByRole("button", { name: "Guia desta página" }),
      ).toBeVisible();
      await auditAccessibility("historico-consumo");
      await stabilizeVisualState(page);
      await page.evaluate(() => window.scrollTo(0, 0));
      await expect(page).toHaveScreenshot("consumption-order-history.png");
    },
  );

  test(
    "painel gerencial e revisão da apuração",
    { tag: TEST_TAGS },
    async ({ page, context, baseURL, auditAccessibility }) => {
      test.setTimeout(90_000);
      await preparePage(page);
      await authenticate(
        context,
        baseURL || "http://127.0.0.1:3001",
        "management-e2e-token",
      );
      await page.goto(
        "/dashboard/consumption/analytics?from=2026-08-01&to=2026-08-31&dimension=point",
      );
      await expect(page.getByText("Venda líquida").first()).toBeVisible();
      await expect(page.getByText("Recepção", { exact: true })).toBeVisible();
      await expect(page.getByText("Alertas gerenciais")).toBeVisible();
      await page.getByRole("button", { name: "Guia desta página" }).click();
      await expect(
        page.getByRole("dialog", { name: "Defina o recorte" }),
      ).toBeVisible();
      await page.keyboard.press("Escape");
      await auditAccessibility("painel-gerencial-consumo");
      await stabilizeVisualState(page);
      await expect(page).toHaveScreenshot(
        "consumption-management-dashboard.png",
      );

      await page.getByRole("link", { name: "Apurações" }).click();
      await expect(page).toHaveURL(/\/dashboard\/consumption\/settlements/, {
        timeout: 30_000,
      });
      await page
        .getByRole("link", { name: "Abrir", exact: true })
        .first()
        .click();
      await expect(
        page.getByText("Demonstrativo gerencial — não fiscal"),
      ).toBeVisible();
      await expect(page.getByText("Repasse ao parceiro").first()).toBeVisible();
      page.once("dialog", (dialog) => dialog.accept());
      const submitForReview = page.getByRole("button", {
        name: "Enviar para revisão",
      });
      await submitForReview.focus();
      await page.keyboard.press("Enter");
      await expect(
        page
          .locator("strong")
          .filter({ hasText: /^Em revisão$/ })
          .first(),
      ).toBeVisible();
      await auditAccessibility("apuracao-parceiro");
      await stabilizeVisualState(page);
      await expect(page).toHaveScreenshot("partner-settlement-review.png");
    },
  );

  test(
    "configura parceiro, acordo e oferta terceirizada",
    { tag: TEST_TAGS },
    async ({ page, context, baseURL, auditAccessibility }) => {
      test.setTimeout(120_000);
      await preparePage(page);
      await authenticate(
        context,
        baseURL || "http://127.0.0.1:3001",
        "consumption-e2e-token",
      );
      await page.request.post(`${MOCK_BACKEND_URL}/test/reset-commercial`);
      await page.goto("/dashboard/consumption/partners");

      await page.getByLabel("Nome comercial").first().fill("Spa Azul E2E");
      await page.getByLabel("Razão social").first().fill("Spa Azul Ltda");
      await page.getByLabel("E-mail").first().fill("spa@example.com");
      await page.getByRole("button", { name: "Criar parceiro" }).click();
      const partnerCard = page
        .getByRole("article")
        .filter({ hasText: "Spa Azul E2E" })
        .last();
      await expect(partnerCard).toBeVisible();
      await partnerCard.locator("details").first().locator("summary").click();
      const contactForm = partnerCard.locator("form").filter({
        has: page.getByRole("button", { name: "Adicionar contato" }),
      });
      await contactForm
        .getByLabel("Nome", { exact: true })
        .fill("Ana Financeiro");
      await contactForm
        .getByLabel("E-mail", { exact: true })
        .fill("ana@spa.example");
      await contactForm
        .getByRole("button", { name: "Adicionar contato" })
        .click();
      await expect(page).toHaveURL(/status=contact-created/);

      await page.getByRole("link", { name: "Acordos" }).click();
      await page
        .locator('select[name="partner_id"]')
        .selectOption({ label: "Spa Azul E2E" });
      await page.getByLabel("Número interno").fill("AC-E2E");
      await page.locator('input[name="starts_on"]').first().fill("2026-05-01");
      await page
        .locator('select[name="commercial_model"]')
        .first()
        .selectOption("hybrid");
      await page.locator('input[name="fixed_rent"]').first().fill("500");
      await page
        .locator('select[name="rent_frequency"]')
        .first()
        .selectOption("monthly");
      await page
        .locator('input[name="commission_percentage"]')
        .first()
        .fill("8");
      await page.locator('input[name="minimum_guarantee"]').first().fill("900");
      await page
        .locator('select[name="payment_recipient"]')
        .first()
        .selectOption("both");
      await page
        .locator('input[name="point_ids"][value="point-reception"]')
        .first()
        .check();
      await page
        .getByRole("button", { name: "Criar rascunho do acordo" })
        .click();
      const agreementCard = page
        .getByRole("article")
        .filter({ hasText: "AC-E2E" })
        .last();
      await expect(agreementCard).toContainText("Rascunho");
      await agreementCard.getByText("Ativar", { exact: true }).click();
      await agreementCard
        .getByRole("button", { name: "Confirmar ativação" })
        .click();
      await expect(
        page.getByRole("article").filter({ hasText: "AC-E2E" }).last(),
      ).toContainText("Vigente");

      await page.goto("/dashboard/products/create");
      await page.getByLabel("Nome").fill("Massagem parceira E2E");
      await page.getByLabel("Categoria").selectOption("category-wellness");
      await page.getByLabel("Fornecedor").selectOption("partner");
      await page
        .getByLabel("Empresa parceira")
        .selectOption({ label: "Spa Azul E2E" });
      await page.getByLabel("Tipo").selectOption("service");
      await page.getByLabel("Unidade de venda").selectOption("service");
      await page.getByLabel("Preço unitário").fill("220");
      await page.getByRole("button", { name: "Criar item" }).click();
      await expect(page.getByText("Produto criado com sucesso.")).toBeVisible();

      await page.goto("/dashboard/consumption/offers");
      await page.getByLabel("Ponto de consumo").selectOption("point-reception");
      await page
        .locator("fieldset")
        .filter({ hasText: "Produtos do catálogo" })
        .locator("label")
        .filter({ hasText: "Massagem parceira E2E" })
        .last()
        .getByRole("checkbox")
        .check();
      await page
        .getByLabel("Acordo comercial para produtos de parceiro")
        .selectOption({ label: "AC-E2E · Spa Azul E2E" });
      await page.getByText("Sobrescrever para estas ofertas").click();
      await page
        .locator('input[name="allowed_modes"][value="partner_direct"]')
        .check();
      await page
        .locator('select[name="default_mode"]')
        .first()
        .selectOption("partner_direct");
      await page
        .getByRole("button", { name: "Vincular produtos selecionados" })
        .click();
      await expect(
        page.getByText("Massagem parceira E2E").last(),
      ).toBeVisible();
      await expect(page.getByText(/Acordo AC-E2E/).last()).toBeVisible();

      await auditAccessibility("parceiros-e-acordos-comerciais");
      await page.evaluate(() => window.scrollTo(0, 0));
      await stabilizeVisualState(page);
      await expect(page).toHaveScreenshot("commercial-partners-agreements.png");
      await page.request.post(`${MOCK_BACKEND_URL}/test/reset-commercial`);
    },
  );

  test(
    "central de manutenção",
    { tag: TEST_TAGS },
    async ({ page, context, baseURL, auditAccessibility }) => {
      test.setTimeout(90_000);
      await preparePage(page);
      await authenticate(
        context,
        baseURL || "http://127.0.0.1:3001",
        "maintenance-e2e-token",
      );
      await page.goto("/dashboard/maintenance/view");
      await expect(
        page.getByRole("heading", { name: "Manutenção" }),
      ).toBeVisible();
      await expect(page.getByLabel("Resumo de manutenção")).toContainText(
        "Quartos bloqueados",
      );
      await expect(
        page.getByRole("link", { name: /OCO-001001/ }),
      ).toContainText("Aguardando inspeção");
      await page.getByLabel("Situação").selectOption("triaged");
      await page.getByRole("button", { name: "Filtrar" }).click();
      await expect(page).toHaveURL(/status=triaged/);

      const guideTrigger = page.getByRole("button", {
        name: "Guia desta página",
      });
      await guideTrigger.click();
      const guide = page.getByRole("dialog", {
        name: "Navegue pela manutenção",
      });
      await expect(guide).toBeVisible();
      await expect(page.getByRole("button", { name: "Fechar" })).toBeFocused();
      await auditAccessibility("central-manutencao-guia");
      await stabilizeVisualState(page);
      await expect(page).toHaveScreenshot("maintenance-guide.png");
      await page.getByRole("button", { name: "Fechar" }).click();
      await expect(guide).toBeHidden();
      await expect(guideTrigger).toBeFocused();

      await auditAccessibility("central-manutencao");
      await stabilizeVisualState(page);
      await expect(page).toHaveScreenshot("maintenance-center.png");
      await page.getByRole("link", { name: /OCO-001002/ }).click();
      const duplicate = page.getByRole("button", {
        name: "Marcar como duplicada",
      });
      await duplicate.click();
      await expect(
        page.getByRole("dialog", { name: "Vincular ocorrência duplicada" }),
      ).toBeVisible();
      await page.getByLabel("Buscar código ou descrição").fill("Televisor");
      const searchResponse = page.waitForResponse(
        (response) =>
          response.url().includes("/api/maintenance/occurrences?") &&
          response.request().method() === "GET",
      );
      await page.getByRole("button", { name: "Buscar ocorrências" }).click();
      expect((await searchResponse).ok()).toBe(true);
      await expect(page.getByRole("radio")).toHaveCount(1);
      await page.getByRole("radio").check();
      await page
        .getByLabel("Justificativa / observação")
        .fill("Relatos do mesmo defeito");
      await auditAccessibility("maintenance-duplicate-dialog");
      await stabilizeVisualState(page);
      await expect(page).toHaveScreenshot("maintenance-duplicate-dialog.png");
      await page.keyboard.press("Escape");
      await expect(duplicate).toBeFocused();
    },
  );

  test(
    "financeiro de manutenção",
    { tag: TEST_TAGS },
    async ({ page, context, baseURL, auditAccessibility }) => {
      await preparePage(page);
      await authenticate(
        context,
        baseURL || "http://127.0.0.1:3001",
        "maintenance-e2e-token",
      );
      await page.goto("/dashboard/maintenance/finance?queue=approval");
      await expect(
        page.getByRole("heading", { name: "Financeiro de manutenção" }),
      ).toBeVisible();
      await expect(
        page.getByText("Substituição do televisor danificado"),
      ).toBeVisible();
      await expect(page.getByRole("button", { name: "Aprovar" })).toBeEnabled();
      await auditAccessibility("financeiro-manutencao");
      await stabilizeVisualState(page);
      await expect(page).toHaveScreenshot("maintenance-finance.png");
    },
  );

  test(
    "abre o deep link e corrige a decisão de garantia",
    { tag: TEST_TAGS },
    async ({ page, context, baseURL, auditAccessibility }) => {
      await preparePage(page);
      await authenticate(
        context,
        baseURL || "http://127.0.0.1:3001",
        "operations-e2e-token",
      );
      await page.request.post(`${MOCK_BACKEND_URL}/test/reset-warranty`);
      await page.goto(
        "/dashboard/maintenance/settings?location=location-equipment",
      );

      const equipment = page.locator('[data-location-id="location-equipment"]');
      await expect(equipment).toBeFocused();
      await expect(
        page.getByText(/Esta decisão corrigirá a decisão vigente/),
      ).toBeVisible();
      await page.getByLabel("Decisão").selectOption("claim_submitted");
      await expect(
        page.getByRole("option", {
          name: "OCO-001099 · Falha na partida do gerador",
        }),
      ).toBeAttached();
      await page
        .getByLabel("Ocorrência ativa vinculada")
        .selectOption("occurrence-warranty-e2e");
      await page
        .getByLabel("Justificativa")
        .fill("Falha confirmada em inspeção");
      await auditAccessibility("correcao-garantia");
      await stabilizeVisualState(page);
      await expect(page).toHaveScreenshot(
        "maintenance-warranty-correction.png",
      );
      await page
        .getByRole("button", { name: "Corrigir decisão vigente" })
        .click();
      await expect(page.getByRole("status")).toContainText(
        "Decisão de garantia registrada",
      );
    },
  );

  test(
    "gestão preventiva, alertas e indicadores",
    { tag: ["@a11y"] },
    async ({ page, context, baseURL, auditAccessibility }) => {
      test.setTimeout(90_000); // Three routes and audits share the compilation server.
      await preparePage(page);
      await authenticate(
        context,
        baseURL || "http://127.0.0.1:3001",
        "maintenance-e2e-token",
      );
      await page.goto("/dashboard/maintenance/preventive");
      await expect(
        page.getByRole("heading", { name: "Manutenção preventiva" }),
      ).toBeVisible();
      await expect(
        page.getByRole("heading", { name: "Revisão mensal do gerador" }),
      ).toBeVisible();
      await expect(
        page.getByRole("heading", { name: "Competências adiadas" }),
      ).toBeVisible();
      await auditAccessibility("gestao-preventiva");

      await page.goto("/dashboard/maintenance/notifications");
      await expect(page.getByText("SLA de resolução violado")).toBeVisible();
      await auditAccessibility("notificacoes-manutencao");

      await page.goto("/dashboard/maintenance/analytics");
      await expect(
        page.getByRole("heading", { name: "Indicadores de manutenção" }),
      ).toBeVisible();
      await expect(page.getByText("80%")).toBeVisible();
      await expect(
        page.getByRole("button", { name: "Exportar CSV detalhado" }),
      ).toBeEnabled();
      await auditAccessibility("indicadores-manutencao");
    },
  );

  test(
    "guias em todas as páginas de manutenção",
    { tag: ["@a11y"] },
    async ({ page, context, baseURL, auditAccessibility }) => {
      test.setTimeout(120_000);
      await preparePage(page);
      await authenticate(
        context,
        baseURL || "http://127.0.0.1:3001",
        "maintenance-e2e-token",
      );

      const pages = [
        ["/dashboard/maintenance/view", "Navegue pela manutenção"],
        ["/dashboard/maintenance/report", "Registre o problema"],
        [
          "/dashboard/maintenance/occurrences/97000000-0000-4000-8000-000000000001",
          "Acompanhe uma ocorrência",
        ],
        [
          "/dashboard/maintenance/finance?queue=approval",
          "Trabalhe pelas filas financeiras",
        ],
        ["/dashboard/maintenance/agenda", "Compare carga e capacidade"],
        ["/dashboard/maintenance/preventive", "Antecipe manutenções"],
        ["/dashboard/maintenance/suppliers", "Organize o atendimento externo"],
        ["/dashboard/maintenance/settings", "Prepare os dados operacionais"],
        ["/dashboard/maintenance/sla", "Defina compromissos de atendimento"],
        [
          "/dashboard/maintenance/notifications",
          "Acompanhe exceções e vencimentos",
        ],
        ["/dashboard/maintenance/analytics", "Analise o desempenho"],
        ["/dashboard/reservations/checkout", "Revise a saída por quarto"],
      ] as const;

      for (const [path, firstStep] of pages) {
        await page.goto(path);
        const trigger = page.getByRole("button", {
          name: "Guia desta página",
        });
        await expect(trigger).toBeVisible();
        await trigger.click();
        const dialog = page.getByRole("dialog", { name: firstStep });
        await expect(dialog).toBeVisible();
        await auditAccessibility(`guia-${path.replaceAll(/[^a-z]+/gi, "-")}`);
        await page.keyboard.press("Escape");
        await expect(dialog).toBeHidden();
        await expect(trigger).toBeFocused();
      }

      await page.goto(
        "/dashboard/maintenance/occurrences/97000000-0000-4000-8000-000000000001",
      );
      const contextualHelp = page.getByRole("button", {
        name: "Ajuda: Bloqueio do quarto",
      });
      await contextualHelp.focus();
      await expect(page.getByRole("tooltip")).toContainText(
        "não libera o quarto automaticamente",
      );
      await auditAccessibility("ajuda-contextual-manutencao");
      await page.keyboard.press("Escape");
      await expect(page.getByRole("tooltip")).toBeHidden();
      await expect(contextualHelp).toBeFocused();
    },
  );
});
