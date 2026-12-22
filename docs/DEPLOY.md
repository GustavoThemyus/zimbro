# Deploy do Zimbro

Três peças, todas no plano gratuito:

| Peça | Serviço | O que roda |
|---|---|---|
| Banco | Neon (Postgres) | dados |
| API | Render (Docker) | `backend/`, Spring Boot |
| App | Cloudflare (Workers com arquivos estáticos) | `frontend/`, e um proxy em `frontend/worker/` que encaminha `/api/*` para a API |

O app e a API ficam no mesmo endereço (o proxy do Worker). Isso é necessário: o Safari do iPhone bloqueia cookie entre sites diferentes, e o login usa um cookie de renovação.

## Ordem

1. Neon: crie o projeto e copie a conexão.
2. Gere as chaves de notificação (VAPID).
3. Render: crie o serviço pelo `render.yaml` e preencha as variáveis.
4. Cloudflare: conecte o repositório e confira o endereço da API em `frontend/wrangler.jsonc`.
5. Cron externo chamando `/internal/tick`.
6. Confira.

## Variáveis da API (Render)

| Variável | Valor |
|---|---|
| `DATABASE_URL` | `jdbc:postgresql://HOST/BANCO?sslmode=require`, com o host **direto** do Neon (sem `-pooler`) |
| `DATABASE_USER` / `DATABASE_PASSWORD` | usuário e senha do Neon |
| `JWT_SECRET`, `TICK_SECRET` | gerados pelo Render |
| `COOKIE_SECURE` / `COOKIE_SAMESITE` | `true` / `Lax` (já no `render.yaml`) |
| `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` / `VAPID_SUBJECT` | par novo de produção e `mailto:` seu |
| `GEMINI_API_KEY` | opcional; sem ela a IA avisa que não está configurada |
| `GEMINI_MODEL` | opcional; padrão `gemini-2.5-flash` |
| `AI_DAILY_LIMIT` | usos de IA por dia por usuário (padrão 20) |

## App (Cloudflare)

Crie um projeto em Workers & Pages a partir do repositório, com nome `zimbro`:

| Campo | Valor |
|---|---|
| Diretório raiz | `/frontend` |
| Comando de build | `npm run build` |
| Comando de deploy | `npx wrangler deploy` |
| Variável de build | `NODE_VERSION` = `22` |

O endereço da API fica em `frontend/wrangler.jsonc`, em `vars.API_ORIGIN`. Se o endereço do Render for diferente de `https://zimbro-api.onrender.com`, edite esse valor e envie ao GitHub: o Cloudflare publica de novo sozinho.

O aviso de token sem `artifacts_read` e `artifacts_write` pode ser ignorado.

## Limites do plano gratuito

- O Render dorme após 15 minutos sem uso e a primeira chamada leva cerca de 1 minuto. O cron de 5 em 5 minutos mantém a API acordada.
- O Neon pausa o banco quando ocioso e acorda em cerca de 1 segundo.
- O Worker gratuito permite 100 mil chamadas por dia. Só `/api/*` passa por ele; os arquivos do app não contam.
