# Design system do PMS

Volte ao [índice técnico](README.md). A decisão que originou este guia é a
[0020](decisions/0020-refatoracao-visual-do-pms.md); a validação visual e de acessibilidade está em
[qualidade de UI](ui-quality.md).

## Direção

Operacional sóbria: ferramenta de trabalho de recepção, governança e financeiro, lida sob pressão.
Fundo neutro, uma cor de marca, densidade alta, números tabulares e hierarquia por tipografia e
espaço, não por decoração. A ousadia fica num só lugar: o menu lateral verde-garrafa com o marcador
de latão no item ativo, como a etiqueta de uma chave de quarto.

O guia de referência é a skill oficial `frontend-design`, em `.claude/skills/frontend-design`. Evite
os sinais de interface gerada que ela lista: rótulos em caixa alta, a mesma sombra e o mesmo raio em
tudo, gradientes decorativos, numeração 01/02/03 sem sequência real e fontes monoespaçadas em rótulos.

## Tokens

Definidos como variáveis CSS em `apps/pms/src/app/globals.css` e expostos ao Tailwind em
`apps/pms/tailwind.config.ts`. Use os nomes, nunca o hexadecimal.

| Token                          | Uso                                                     |
| ------------------------------ | ------------------------------------------------------- |
| `paper`                        | fundo da aplicação                                      |
| `surface`, `surface-sunken`    | painéis e áreas rebaixadas dentro deles                 |
| `ink`, `ink-muted`             | texto principal e secundário                            |
| `line`, `line-soft`            | bordas de painel e divisórias                           |
| `line-strong`                  | borda de campo (contraste mínimo de 3:1)                |
| `lobby`, `lobby-strong`        | cor de marca: ação principal, aba ativa, links          |
| `lobby-soft`                   | seleção e destaque suave                                |
| `brass`, `brass-light`         | marcador do item ativo e da marca, nunca texto em claro |
| `sidebar`                      | fundo do menu lateral                                   |
| `ok`, `warn`, `danger`, `info` | estados; a variante `-soft` é o fundo                   |

Raios: `rounded-control` (6px) para campos e botões, `rounded-panel` (10px) para painéis e
`rounded-full` só para etiquetas de estado. Sombra (`shadow-overlay`) só em camadas que flutuam:
modais, menus e gaveta.

A fonte é a Atkinson Hyperlegible Next, servida localmente por `next/font/local` e licenciada pela
OFL. Ela diferencia `l`, `I` e `1` e `0` e `O`, o que ajuda na leitura de nomes, quartos e valores.
Tabelas, campos e horários usam números tabulares.

## Primitivas de layout sensíveis a permissão

Um bloco sem permissão não renderiza nada. As primitivas tiram do fluxo o contêiner que ficou vazio,
e os demais ocupam o espaço sem deixar buraco.

| Classe                          | Comportamento                                                                                             |
| ------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `pms-auto-grid`                 | colunas que se ajustam à largura; `--pms-grid-min` define o mínimo                                        |
| `pms-split` + `pms-split-aside` | conteúdo principal e painel lateral; o painel desce quando falta largura e o principal ocupa tudo sem ele |
| `pms-stack`                     | pilha vertical com espaçamento uniforme                                                                   |

As pilhas usam coluna `minmax(0, 1fr)` e os contêineres têm `min-width: 0`: conteúdo largo, como o
calendário, rola dentro do próprio bloco em vez de alargar a página no celular. Parâmetros das
primitivas são variáveis CSS (`[--pms-grid-min:14rem]`), não classes.

Envolva cada bloco protegido em seu próprio elemento dentro da primitiva. Se o componente retornar
`null`, o elemento fica vazio e some.

Use `pms-auto-grid` para um conjunto fixo de blocos, como indicadores e painéis. Numa lista de dados
de tamanho variável, um único item esticaria até a largura toda: prefira colunas fixas por breakpoint.

## Componentes base

`pms-page-header`, `pms-page-title`, `pms-page-lead`, `pms-tabs` e `pms-tab` montam o topo da
página. `pms-surface-card` é o painel; `pms-kpi`, `pms-kpi-label`, `pms-kpi-value` e
`pms-kpi-detail` montam indicadores. Ações usam `pms-button-primary`, `pms-button-secondary` e
`pms-button-quiet`; estados usam `pms-status-*`, `pms-alert-*` e `pms-badge`.

Toda classe `pms-*` usada no código precisa estar definida em `globals.css`; o teste
`apps/pms/__tests__/unit/pmsCssClasses.test.ts` garante isso.

## Navegação

O menu lateral fica em `DashboardShell`, e o agrupamento por área em `navigation.ts`. Só aparecem
as rotas que o layout liberou para o usuário, e grupo sem item some. No desktop ele pode ser
recolhido, e a escolha fica no cookie `pms_sidebar`. No celular vira uma gaveta modal que prende o
foco, fecha com Escape e devolve o foco ao botão. O nome acessível "Navegação principal do PMS" é
usado pelas jornadas e não deve mudar.
