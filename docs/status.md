# Status do projeto

Onde o trabalho está agora. Este arquivo é sobrescrito a cada etapa; o histórico fica no
Git. Leia também o [plano em andamento](plans/2026-11-debug-real-stack.md) e as
[decisões](decisions/README.md) da área antes de planejar.

**Atualizado em:** 2026-12-16

## Etapa atual

Fase 4 da depuração no sistema real, com novas features congeladas. Os defeitos com decisão
tomada foram corrigidos, o Next foi atualizado para a 16.4.5 e a auditoria de segurança passa.
As três rodadas finais passaram em 2026-11-08, a última só com reset real: 33 jornadas em dev e 14 em
produção por rodada, varredura sem achados, invariantes sem violação, `pnpm check:ci` e `pnpm test:db`.
Faltam o aceite dos S4 restantes e a passada manual.

Na passada manual da lição 2, o link de pré-chegada não abria: `pnpm dev:pms-backend` subia só PMS e
backend. Agora ele sobe também o site público e o booking engine
([decisão 0019](decisions/0019-dev-pms-backend-sobe-o-site-publico.md)).

Em paralelo, a refatoração visual do PMS ficou fora do congelamento
([decisão 0020](decisions/0020-refatoracao-visual-do-pms.md)). Já foram entregues o design system
(tokens, fonte local e primitivas de layout), o menu lateral, o login, os componentes compartilhados e
o piloto de Reservas. Os snapshots visuais regenerados esperam a revisão do usuário e ainda não foram
versionados, então `pnpm test:visual` falha até essa aprovação.

## Próximos passos

1. Revisão do piloto de Reservas pelo usuário; depois, versionar os snapshots e seguir módulo a
   módulo ([design system](design-system.md)).
2. Aceite dos S4 restantes pelo usuário.
3. Passada manual do usuário, procurando o que está confuso, não o que está quebrado.
4. Primeira feature depois da depuração: editor de versões de tarifa ([decisão](decisions/0009-tarifas-so-consulta.md)).

## Decisões pendentes

Nenhuma.

## Defeitos abertos

| ID     | Sev | Situação                                                                   |
| ------ | --- | -------------------------------------------------------------------------- |
| QA-098 | S4  | Regras do React Compiler desligadas no lint; avaliar depois da depuração   |
| QA-092 | S4  | [Limite aceito](decisions/0015-datas-em-utc-limite-aceito.md)              |
| QA-093 | S4  | Observar nas três rodadas: falha única de `db reset`, sem causa confirmada |
| QA-097 | S4  | Observar nas três rodadas: login da primeira jornada falhou uma vez        |
| QA-008 | S4  | Observar: tempos limite do E2E com a máquina sob carga                     |
| QA-028 | S4  | Observar: erro único de JSON no servidor Next                              |

Detalhes no [registro de bugs](qa/bug-ledger.md).

## Como validar

Consulte [quando rodar cada suíte](testing-strategy.md#quando-rodar-cada-suíte).

## Limites conhecidos

- As migrations de novembro existem só no banco local: o Supabase hospedado não foi alterado.
- O caminho completo da reserva retida do site não tem jornada (RES-12 parcial).
