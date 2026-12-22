# Deploy do Zimbro

Três peças, todas no plano gratuito:

| Peça | Serviço | O que roda |
|---|---|---|
| Banco | Neon (Postgres) | dados |
| API | Render (Docker) | `backend/`, Spring Boot |
| App | Cloudflare Pages | `frontend/`, e um proxy que encaminha `/api/*` para a API |

O app e a API ficam no mesmo endereço (o proxy do Pages). Isso é necessário: o Safari do iPhone bloqueia cookie entre sites diferentes, e o login usa um cookie de renovação.

## Ordem

1. Neon: crie o projeto e copie a conexão.
2. Gere as chaves de notificação (VAPID).
3. Render: crie o serviço pelo `render.yaml` e preencha as variáveis.
4. Cloudflare Pages: conecte o repositório e informe o endereço da API.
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

## Variáveis do app (Cloudflare Pages)

| Variável | Valor |
|---|---|
| `API_ORIGIN` | endereço da API no Render, sem barra no fim, ex.: `https://zimbro-api.onrender.com` |
| `NODE_VERSION` | `22` |

Configuração de build: pasta raiz `frontend`, comando `npm run build`, saída `dist`.

## Limites do plano gratuito

- O Render dorme após 15 minutos sem uso e a primeira chamada leva cerca de 1 minuto. O cron de 5 em 5 minutos mantém a API acordada.
- O Neon pausa o banco quando ocioso e acorda em cerca de 1 segundo.
- O proxy do Pages permite 100 mil chamadas por dia.
