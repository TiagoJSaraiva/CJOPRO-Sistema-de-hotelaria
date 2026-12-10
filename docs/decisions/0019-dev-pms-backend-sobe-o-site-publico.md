# 0019: `pnpm dev:pms-backend` sobe também o site público e o booking engine

- **Status:** aceita
- **Data:** 2026-12-09
- **Origem:** escolha do usuário depois que o link de pré-chegada da lição 2 não abriu (anotação de 09/11)
- **Áreas:** ambiente, curso

## Decisão

`pnpm dev:pms-backend` inicia site público (3000), PMS (3001), booking engine (3333) e backend
(3334). Ele valida as quatro portas, espera as quatro responderem e encerra todas com um único
`Ctrl+C`. O booking engine recebe a URL e a chave do Supabase já validadas do backend, porque não lê
arquivos `.env` próprios e precisa ler o mesmo banco onde o PMS gerou o token.

## Motivo

O link de pré-chegada abre `http://localhost:3000/pre-chegada/<token>`, e essa página chama o booking
engine. Com só PMS e backend no ar, o link recusava a conexão. A lição mandava usar `pnpm dev`, que
também não fornecia o Supabase ao booking engine.

## Alternativas recusadas

- Manter o escopo e orientar `pnpm dev` na lição 2: o booking engine não sobe sem exportar as chaves.
- Flag opcional `--with-public`: dois jeitos de subir o ambiente, e a lição dependeria de lembrar dela.
- Subir os serviços à mão só nesta sessão: o problema voltaria na próxima passada.

## Consequências

O comando passa a exigir as portas 3000 e 3333 livres e a compilar dois apps Next na primeira
visita. O nome do comando foi mantido para não mudar o curso nem o README. Executado isoladamente, o
booking engine continua exigindo `SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY` no ambiente.

## Prova

- [Serviços iniciados e ambiente do booking engine](../../apps/backend-service/__tests__/unit/devPmsBackendScript.test.ts)
