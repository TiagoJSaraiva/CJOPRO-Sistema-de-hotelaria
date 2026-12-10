# Ambiente e desenvolvimento

## Mapa do monorepo

| Área                          | Responsabilidade                         | Entrada principal               |
| ----------------------------- | ---------------------------------------- | ------------------------------- |
| `apps/pms`                    | PMS web em Next.js                       | `src/app`                       |
| `apps/backend-service`        | API Fastify, autenticação e persistência | `src/app.ts`                    |
| `apps/booking-engine-service` | API pública de reservas e hub de canais  | `src/index.ts`                  |
| `apps/public`                 | site direto e pré-chegada em Next.js     | `src/app`                       |
| `packages/shared`             | tipos, utilitários e schemas TypeBox     | `src/index.ts`                  |
| `supabase`                    | schema, seed e pgTAP                     | `migrations` e `tests/database` |
| `scripts`                     | orquestradores portáveis da raiz         | arquivos `.mjs`                 |

`apps/public` é o site multi-hotel de venda direta na porta `3000`. O PMS segue
servindo seus próprios assets por `apps/pms/public`.

Os limites e fluxos estão nos [diagramas de arquitetura](architecture.md).

## Ambiente fixado

- Node.js `22.23.2`, declarado em `.nvmrc` e `package.json`.
- pnpm `9.12.3`, declarado em `packageManager` e `engines`.
- Docker Desktop e Supabase CLI `2.115.0` somente para fluxos reais de banco.

Prepare o workspace com `pnpm bootstrap`. Esse comando instala exatamente o
lockfile e executa o diagnóstico do ambiente. Para repetir apenas o diagnóstico,
use `pnpm run doctor`; no pnpm 9, `pnpm doctor` é um comando interno diferente.

## Aplicações e variáveis

| Serviço            | Porta padrão | Arquivo de exemplo                            |
| ------------------ | ------------ | --------------------------------------------- |
| PMS                | `3001`       | `apps/pms/.env.example`                       |
| Site direto        | `3000`       | `NEXT_PUBLIC_BOOKING_API_URL` em `.env.local` |
| Booking engine     | `3333`       | `apps/booking-engine-service/.env.example`    |
| Backend            | `3334`       | `apps/backend-service/.env.example`           |
| Supabase API local | `54321`      | gerenciada pelo Supabase CLI                  |

Use arquivos `.env` ou `.env.local` ignorados pelo Git. O backend exige URL e
chave do Supabase local, segredo de sessão com pelo menos 32 caracteres e origens
CORS. Obtenha credenciais exclusivamente locais com `pnpm db:status`; não copie
chaves para código, documentação ou logs.

Para trabalhar no fluxo principal, execute `pnpm dev:pms-backend` na raiz. O
comando valida as configurações do backend e as portas `3000`/`3001`/`3333`/`3334`,
compila `@hotel/shared` uma vez e só anuncia as URLs depois que o site público, o
`/login` do PMS e os `/health` do booking engine e do backend respondem. Os quatro
serviços permanecem vinculados ao terminal; um único `Ctrl+C` encerra toda a árvore
e libera as portas. Ele não inicia nem encerra o Supabase.

O site público e o booking engine sobem junto porque o link de pré-chegada da
lesson-02 abre o site na porta `3000`, que chama o booking engine na `3333`. O
booking engine não lê arquivos `.env`: o comando entrega a ele a URL e a chave do
Supabase já validadas do backend, para que os dois usem o mesmo banco.
`PUBLIC_SITE_URL=http://localhost:3000` só funciona no mesmo computador que
executa o app; para abrir o link em outro dispositivo, configure uma origem
acessível por ele.

Use `pnpm dev` quando precisar de todos os workspaces em modo watch, inclusive
o booking engine e a recompilação contínua de `@hotel/shared`. Para executar um
serviço isoladamente, use, por exemplo, `pnpm --filter @hotel/pms dev`. O Swagger
do backend fica em `/docs` e `/docs/json` somente em desenvolvimento.

## Fluxos comuns

### Alterar uma rota HTTP

1. Atualize ou crie o schema TypeBox em `@hotel/shared/api-contract`.
2. Aplique o schema à rota e preserve autenticação e escopo de hotel.
3. Atualize testes unitários e de integração.
4. Execute `pnpm api:openapi`, revise `docs/openapi.json` e rode `pnpm check`.

### Alterar schema ou acesso ao banco

Leia primeiro o [workflow do banco](database-workflow.md). Crie uma migration
incremental, regenere os tipos com `pnpm db:types` e valide com `pnpm test:db`.
Esses comandos recusam alvos remotos e nunca devem ser substituídos por um reset vinculado.

### Alterar uma superfície do PMS

Preserve os limites entre componentes de servidor e cliente, use os tipos
públicos compartilhados e cubra comportamento com Testing Library. Mudanças de
layout, conteúdo ou interação também exigem os fluxos de regressão visual e
acessibilidade descritos em [qualidade de UI](ui-quality.md).

## Artefatos gerados

| Artefato                                          | Fonte                   | Comando de atualização                |
| ------------------------------------------------- | ----------------------- | ------------------------------------- |
| `pnpm-lock.yaml`                                  | manifests               | `pnpm install` com as versões fixadas |
| `docs/openapi.json` e `docs/booking-openapi.json` | schemas e rotas TypeBox | `pnpm api:openapi`                    |
| `packages/shared/src/database.types.ts`           | schema Supabase local   | `pnpm db:types`                       |
| snapshots Playwright                              | UI determinística       | `pnpm test:visual:update`             |

Não edite esses arquivos manualmente. Um diff gerado deve acompanhar a mudança
de sua fonte e ser revisado antes do commit.

## Diagnóstico

### Login de gerentes sem acesso às telas

O crescimento das permissões dos gerentes locais fez o token antigo ultrapassar
o limite de um cookie: aproximadamente 8 KB. O navegador podia rejeitar o novo
cookie e manter uma sessão anterior. O backend agora emite tokens `v2` com payload
compactado e assinado; o conteúdo e o escopo das permissões são preservados.
Tokens antigos válidos continuam aceitos até sua expiração, de até oito horas.

Após atualizar, reinicie `pnpm dev:pms-backend` e faça login novamente com a conta
de gerente do hotel. Não é necessário resetar o banco nem conceder permissões
adicionais. O administrador global local continua restrito às operações de sistema.

O PMS recusa tokens acima de 3.800 bytes, remove a sessão e o hotel ativo e mostra
uma mensagem de falha ao iniciar a sessão. Essa condição exige revisar o tamanho
dos vínculos de acesso; não deve ser contornada removendo as verificações de
permissão. Tokens e credenciais nunca devem ser registrados no diagnóstico.

- Runtime ou CLI ausente: execute `pnpm run doctor` e siga a correção indicada.
- Instalação divergente: confirme Node/pnpm e rode `pnpm bootstrap`.
- Porta `3001` ou `3334` ocupada: encerre o processo indicado pelo diagnóstico
  de `pnpm dev:pms-backend` e execute o comando novamente.
- Portas `54321` ou `54322` ocupadas: use `pnpm db:status` e, se a instância for do projeto, `pnpm db:stop` antes de `pnpm db:start`.
- Drift OpenAPI: regenere com `pnpm api:openapi` e revise o contrato.
- Drift de tipos: execute `pnpm db:types` contra o Supabase exclusivamente local.
- Falha visual ou axe: consulte os artefatos descritos em [qualidade de UI](ui-quality.md).
