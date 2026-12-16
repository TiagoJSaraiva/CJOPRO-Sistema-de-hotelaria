# 0020: Refatoração visual do PMS durante o congelamento

- **Status:** aceita
- **Data:** 2026-12-16
- **Origem:** decisão do usuário, que adiou a passada manual por falta de tempo
- **Áreas:** PMS, interface, processo

## Decisão

A refatoração visual do PMS fica fora do congelamento da [decisão 0001](0001-depurar-no-sistema-real.md).
Ela muda só apresentação, organização e responsividade: regras de negócio, contratos, rotas e textos
operacionais continuam iguais.

A direção escolhida é **operacional sóbria**: fundo neutro, uma cor de marca, densidade alta e números
tabulares. O guia é a skill oficial `frontend-design` da Anthropic, copiada sem alterações em
`.claude/skills/frontend-design`, e o design system é próprio, sobre o Tailwind já instalado, sem
shadcn/ui e sem dependência nova. A fonte Atkinson Hyperlegible Next (OFL) é servida localmente.

A navegação passa do cabeçalho para um menu lateral agrupado por área, recolhível no desktop e em gaveta
no celular, mostrando só os módulos permitidos. Blocos sem permissão somem sem deixar buraco: as
primitivas de layout reorganizam o que sobra.

A entrega é por etapas, com Reservas como módulo piloto antes dos demais. Os snapshots visuais são
regenerados só depois da revisão do usuário em cada etapa.

## Motivo

O usuário não tem tempo agora para a passada manual, que exige reproduzir cada lição. A interface tinha
cores fixas espalhadas por 470 pontos, navegação que quebrava em várias linhas e nenhum padrão de
layout para lidar com blocos que dependem de permissão.

## Alternativas recusadas

- Esperar a passada manual: atrasaria a refatoração sem prazo.
- shadcn/ui puro: é a estética mais associada a interfaces geradas por IA e exigiria Tailwind 4.
- Direção "hotelaria elegante", com serifas e mais respiro: cabe menos informação por tela.
- Fonte via `next/font/google`: o build passaria a depender de rede.

## Consequências

A passada manual continua pendente e vai acontecer sobre a interface nova. Os baselines visuais mudam
em todas as superfícies. As jornadas e os testes que localizam a navegação por
"Navegação principal do PMS" continuam válidos, porque o menu lateral mantém esse nome acessível.

## Prova

- [Agrupamento do menu por permissão](../../apps/pms/__tests__/unit/dashboard/navigation.test.ts)
- [Classes do design system definidas](../../apps/pms/__tests__/unit/pmsCssClasses.test.ts)
- [Qualidade visual e acessibilidade](../ui-quality.md)
