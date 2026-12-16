# Documentação técnica

Use este índice para localizar a fonte de verdade adequada à tarefa.

| Preciso...                                   | Documento                                                  |
| -------------------------------------------- | ---------------------------------------------------------- |
| saber onde o trabalho está e o próximo passo | [Status do projeto](status.md)                             |
| saber o que já foi decidido e por quê        | [Decisões](decisions/README.md)                            |
| consultar o plano de depuração em andamento  | [Plano de depuração](plans/2026-11-debug-real-stack.md)    |
| preparar o ambiente ou executar um serviço   | [Ambiente e desenvolvimento](development-guide.md)         |
| escolher ou diagnosticar um comando          | [Catálogo de comandos](commands.md)                        |
| contribuir e preparar uma revisão            | [Guia de contribuição](../CONTRIBUTING.md)                 |
| entender componentes e fluxos                | [Arquitetura](architecture.md)                             |
| escolher testes e interpretar relatórios     | [Estratégia de testes](testing-strategy.md)                |
| consultar defeitos em depuração              | [Registro de bugs](qa/bug-ledger.md)                       |
| consultar regras dos fluxos sem lição        | [Regras dos fluxos](qa/rules-flows.md)                     |
| consultar regras do domínio financeiro       | [Regras financeiras](qa/rules-finance.md)                  |
| alterar migrations, seed ou tipos Supabase   | [Workflow do banco](database-workflow.md)                  |
| revisar snapshots ou acessibilidade          | [Qualidade de UI](ui-quality.md)                           |
| usar cores, layout e componentes do PMS      | [Design system](design-system.md)                          |
| planejar orientação de uma nova feature      | [Guias de uso no PMS](usage-guides.md)                     |
| consultar o contrato HTTP                    | [OpenAPI versionado](openapi.json)                         |
| operar preventivas, SLA e automação          | [Gestão avançada de manutenção](maintenance-management.md) |
| analisar consumo e fechar parceiros          | [Fechamento gerencial](consumption-management.md)          |
| fechar estoque, compras, caixa e parceiros   | [Operações financeiras](operations-finance.md)             |
| operar giro, inspeção e prontidão de quartos | [Governança e prontidão](governance-operations.md)         |
| operar reservas, pré-chegada e venda direta  | [Reservas e booking](reservations-booking.md)              |
| aprender os fluxos no Hotel Aurora           | [Curso operacional](training/README.md)                    |
| auditar relógio real e operacional           | [Contrato temporal](training/time-contract.md)             |

## Fontes de verdade

- Runtime e gerenciador: `.nvmrc` e `package.json`.
- Dependências resolvidas: manifests dos workspaces e `pnpm-lock.yaml`.
- Schema: `supabase/migrations`.
- Dados sintéticos locais: `supabase/seed.sql`.
- Contratos HTTP: schemas TypeBox em `packages/shared`, `docs/openapi.json` e
  `docs/booking-openapi.json` gerados.
- Banco tipado: `packages/shared/src/database.types.ts` gerado do ambiente local.
- Pipeline: `.github/workflows/ci.yml`.
- Regressão visual: snapshots versionados em `apps/pms/__tests__/e2e/__screenshots__`.

`notes/` contém anotações históricas e não é documentação canônica. Quando uma
decisão ali se tornar vigente, transfira-a para o guia técnico correspondente.
