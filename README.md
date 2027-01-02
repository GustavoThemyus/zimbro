# Zimbro

Zimbro é um app de vida pessoal com progressão de jogo. Finanças, rotina, treino, alimentação, metas e um fechamento diário ficam num só lugar, e cada coisa feita rende XP, níveis e tokens que se gastam numa loja de itens visuais.

É um PWA pensado primeiro para o celular (instala na tela inicial, recebe notificações push) e com layout próprio no computador. A interface está em português e inglês.

<p align="center">
  <img src="docs/screenshots/inicio.png" alt="Tela inicial no celular" width="260">
  &nbsp;
  <img src="docs/screenshots/desktop-inicio.png" alt="Tela inicial no computador" width="560">
</p>

## Sumário

- [As partes do app](#as-partes-do-app)
- [Gamificação](#gamificação)
- [Visual](#visual)
- [Personalização](#personalização)
- [Stack](#stack)
- [Arquitetura](#arquitetura)
- [Rodar localmente](#rodar-localmente)
- [Testes](#testes)
- [Deploy](#deploy)
- [Estrutura de pastas](#estrutura-de-pastas)

## As partes do app

Cada parte tem um nome próprio (definido em `frontend/src/lib/modules.ts`); nos menus aparece o nome comum no idioma do usuário.

| Parte | Rota | O que faz |
|---|---|---|
| **Finance** | `/financeiro` | Contas, cartões desenhados como cartões de verdade (fatura, limite, pré-pago), extrato com importação de OFX/CSV, lançamentos recorrentes, assinaturas, orçamento por categoria, metas de economia e um "mês financeiro" que começa no dia do pagamento. |
| **Central** | `/rotina` | Hábitos do dia por período, tarefas em lista ou quadro com projetos, agenda com lembretes, oração, leitura e visão da semana. |
| **Forge** | `/treino` | Registro de musculação e jiu-jitsu, rotinas de treino, técnicas e progresso. Academia e jiu-jitsu sobem de nível separadamente. |
| **Fuel** | `/alimentacao` | Calorias e macros do dia contra uma meta calculada pelo perfil, IMC com faixa da OMS, água e estimativa de refeição por IA (opcional, via Gemini). |
| **Quest** | `/metas` | Metas pessoais, profissionais e financeiras, com etapas ou valor-alvo, prazo e ritmo necessário ("adiantada", "atrasada"). |
| **Vault** | `/conquistas` | Conquistas em níveis (bronze, prata, ouro), loja de itens, inventário e recompensas que o próprio usuário define. |
| **Close** | `/fechamento` | Fechamento do dia: perguntas rápidas sobre rotina, treino, finanças e alimentação. Dias pendentes acumulam e custam tokens com o tempo. |

### Finance

<p>
  <img src="docs/screenshots/financeiro-resumo.png" alt="Finance: resumo" width="200">
  <img src="docs/screenshots/financeiro-extrato.png" alt="Finance: extrato" width="200">
  <img src="docs/screenshots/financeiro-assinaturas.png" alt="Finance: assinaturas" width="200">
  <img src="docs/screenshots/financeiro-contas.png" alt="Finance: contas e cartões" width="200">
</p>

Resumo com saldo, receitas e despesas do mês e gráfico por categoria; extrato filtrável por conta; assinaturas com logo do serviço; contas com seus cartões. No computador o resumo ganha evolução do saldo e orçamento lado a lado:

<img src="docs/screenshots/desktop-financeiro.png" alt="Finance no computador" width="820">

### Central

<p>
  <img src="docs/screenshots/rotina-hoje.png" alt="Central: hoje" width="200">
  <img src="docs/screenshots/rotina-tarefas.png" alt="Central: tarefas" width="200">
  <img src="docs/screenshots/rotina-agenda.png" alt="Central: agenda" width="200">
</p>

Hábitos com "feito" ou "pular" (pular gasta um curinga), tarefas com prioridade e estado, agenda mensal com compromissos.

### Forge, Fuel e Quest

<p>
  <img src="docs/screenshots/treino.png" alt="Forge: treino" width="200">
  <img src="docs/screenshots/alimentacao.png" alt="Fuel: alimentação" width="200">
  <img src="docs/screenshots/metas.png" alt="Quest: metas" width="200">
</p>

### Vault e Close

<p>
  <img src="docs/screenshots/conquistas.png" alt="Vault: conquistas" width="200">
  <img src="docs/screenshots/loja.png" alt="Vault: loja" width="200">
  <img src="docs/screenshots/fechamento.png" alt="Close: fechamento do dia" width="200">
  <img src="docs/screenshots/login.png" alt="Tela de entrada" width="200">
</p>

## Gamificação

- **XP e níveis:** há um nível geral e um por área (finanças, rotina, academia, jiu-jitsu). A curva é lenta de propósito e vai até o nível 200 (`GamificationMath`).
- **Patentes:** uma nova a cada 10 níveis, com ícone próprio (21 no total).
- **Tokens:** a moeda do app. Ganha-se ao concluir hábitos, tarefas, treinos, lançamentos e fechamentos; gasta-se na loja.
- **Loja e inventário:** fundos de tela (gravuras de domínio público em vidro), temas, cores de destaque, títulos, molduras para a foto e efeitos.
- **Conquistas:** cada uma tem três níveis; o Vault mostra quantos já foram alcançados.
- **Sequências e penalidades:** dias seguidos contam (por exemplo, no Finance). Fechamentos pendentes, tarefas atrasadas e sequências quebradas tiram tokens aos poucos, depois de um período de carência e com perda decrescente.
- **Recompensas próprias:** o usuário cadastra prêmios da vida real e os "compra" com tokens.

## Visual

- **Tema:** escuro em vidro por padrão, com tema claro e opção de tom puro (preto ou branco). Os fundos são gravuras de domínio público.
- **Uma cor por significado:**
  - verde para estado (feito, positivo, dentro do limite, receitas) e para o Finance;
  - lima para metas (barra, pílula "N% da meta" e nível do Quest);
  - azul para o que passa de 100% de uma meta;
  - a cor de destaque (laranja por padrão; verde, âmbar, argila e lima grátis; outras na loja) vai em botões, abas e links.
- **Dinheiro em Instrument Sans:** saldos, valores e percentuais usam essa fonte, com algarismos de largura fixa.
- **Cartões:** cada cartão aparece na cor do banco, com chip, bandeira e final do número. A galeria em `/cartoes/desenhos` mostra os desenhos possíveis. Cada cartão ganha uma variação própria, tirada do seu id.

## Personalização

Os prints acima usam o destaque Mármore sem fundo. O mesmo app pode ter outra cara:
- tema claro ou escuro, com tom puro;
- cor de destaque (cinco grátis, outras na loja);
- fundo de tela com gravuras da sua área de trabalho;
- paletas que mudam o tom das superfícies.

Tudo se escolhe em Mais > Aparência e na loja do Vault.

<p>
  <img src="docs/screenshots/personalizar-fundo.png" alt="Laranja com o fundo do Atlas" width="160">
  <img src="docs/screenshots/personalizar-classico.png" alt="Bronze com o fundo clássico" width="160">
  <img src="docs/screenshots/personalizar-floresta.png" alt="Paleta floresta com destaque verde" width="160">
  <img src="docs/screenshots/personalizar-porfiro.png" alt="Paleta pórfiro com destaque púrpura" width="160">
  <img src="docs/screenshots/personalizar-lima.png" alt="Destaque lima no Finance" width="160">
  <img src="docs/screenshots/personalizar-claro.png" alt="Tema claro" width="160">
</p>

Da esquerda para a direita:
1. laranja com o fundo do Atlas;
2. bronze com o fundo clássico;
3. paleta floresta com destaque verde;
4. paleta pórfiro com destaque púrpura;
5. destaque lima no Finance;
6. tema claro.

## Stack

**Frontend** (`frontend/`)
- React 19, TypeScript, Vite
- Panda CSS com preset Park UI, componentes Ark UI, ícones Phosphor
- TanStack Query para dados do servidor, React Router
- i18next (pt-BR e en)
- PWA com service worker próprio (Workbox) e notificações push
- Vitest, oxlint

**Backend** (`backend/`)
- Java 21, Spring Boot 4 (Web MVC, Data JPA, Security, OAuth2 Resource Server para JWT, Validation, Actuator)
- PostgreSQL 16 com migrações Flyway (`backend/src/main/resources/db/migration`)
- Web Push (VAPID) para lembretes
- Gemini (opcional) para os recursos de IA, com limite diário por usuário
- JUnit e Testcontainers nos testes de integração

## Arquitetura

```
Navegador / PWA
      |
      v
Cloudflare Worker  (frontend/worker/index.ts)
  |-- arquivos estáticos do build (dist/), com fallback de SPA
  |-- /api/*  ->  proxy para a API no Render
                      |
                      v
              API Spring Boot (Docker no Render)
                      |
                      v
              Postgres (Neon), esquema via Flyway

Cron externo (a cada 5 min) -> POST /internal/tick na API (cabeçalho X-Tick-Secret)
```

- **Um endereço só.** O Worker serve o app e encaminha `/api/*` para a API. Assim o cookie de renovação de sessão é de primeira parte, o que o Safari do iPhone exige. O destino fica em `vars.API_ORIGIN` em `frontend/wrangler.jsonc`.
- **Autenticação:** token de acesso JWT de curta duração mais cookie de renovação.
- **Tick:** `/internal/tick` limpa tokens vencidos, atualiza câmbio, aplica penalidades (fechamento, sequência do Finance, tarefas atrasadas) e envia lembretes push. A chamada a cada 5 minutos também mantém a API do plano gratuito acordada.
- **Banco:** Postgres no Neon; toda mudança de esquema é uma migração Flyway versionada (`V1__...sql`, `V2__...sql`, ...), aplicada na subida da API.

## Rodar localmente

Requisitos: Docker, Java 21 (o Maven vem pelo wrapper `./mvnw`) e Node 22.

**1. Banco (Postgres na porta 5433)**

Na primeira vez, crie o container:

```bash
docker run -d --name zimbro-pg-dev \
  -e POSTGRES_DB=zimbro -e POSTGRES_USER=zimbro -e POSTGRES_PASSWORD=zimbro \
  -p 5433:5432 postgres:16-alpine
```

Nas próximas vezes, basta iniciá-lo:

```bash
docker start zimbro-pg-dev
```

Usuário e senha `zimbro` são os padrões de desenvolvimento em `application.properties`; em produção vêm de variáveis de ambiente.

**2. API (porta 8080)**

```bash
cd backend
./dev.sh
```

O `dev.sh` aponta para o Postgres em `localhost:5433`, carrega `backend/.env.local` se existir (chaves VAPID, chave do Gemini etc.) e roda `./mvnw spring-boot:run`. O Flyway cria as tabelas na primeira subida. Sem `.env.local` a API funciona; só push e IA ficam desligados.

Para push e IA locais, crie `backend/.env.local` com os nomes abaixo (valores seus, nunca commitados; o arquivo já está no `.gitignore`):

```bash
VAPID_PUBLIC_KEY=...
VAPID_PRIVATE_KEY=...
VAPID_SUBJECT=mailto:...
GEMINI_API_KEY=...
```

**3. App (porta 5173)**

```bash
cd frontend
npm install
npx vite
```

Abra http://localhost:5173 e crie uma conta. Em desenvolvimento o app chama a API em `http://<host>:8080`; para outro endereço, defina `VITE_API_URL` (veja `frontend/.env.example`). Para testar no celular pela rede local, use `npm run dev:lan`.

## Testes

Backend (os testes de integração sobem um Postgres com Testcontainers, então o Docker precisa estar rodando):

```bash
cd backend
./mvnw test
```

Frontend:

```bash
cd frontend
npx tsc -b          # tipos
npx oxlint src      # lint
npx vitest run      # testes unitários
```

## Deploy

O passo a passo completo está em [docs/DEPLOY.md](docs/DEPLOY.md). Resumo:

| Peça | Serviço | Configuração |
|---|---|---|
| Banco | Neon (Postgres) | conexão direta, sem `-pooler` |
| API | Render (Docker) | `render.yaml` na raiz; só reconstrói quando `backend/**` muda |
| App | Cloudflare Workers com assets | raiz `/frontend`, build `npm run build`, deploy `npx wrangler deploy` |
| Tick | cron externo | `POST /internal/tick` a cada 5 minutos com o cabeçalho `X-Tick-Secret` |

Variáveis de ambiente da API (só os nomes; os valores ficam no painel do Render):

| Variável | Uso |
|---|---|
| `DATABASE_URL`, `DATABASE_USER`, `DATABASE_PASSWORD` | conexão com o Postgres |
| `JWT_SECRET` | assinatura dos tokens de acesso |
| `TICK_SECRET` | protege `/internal/tick` |
| `COOKIE_SECURE`, `COOKIE_SAMESITE` | cookie de renovação |
| `CORS_ORIGINS` | opcional; o proxy deixa tudo na mesma origem |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | notificações push |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | IA (opcional) |
| `AI_DAILY_LIMIT` | usos de IA por dia por usuário |
| `PORT` | porta HTTP (o Render define) |

No app, a única configuração é `vars.API_ORIGIN` em `frontend/wrangler.jsonc` (e `VITE_API_URL` só se o app precisar falar com outra origem).

## Estrutura de pastas

```
zimbro/
├── render.yaml              # serviço da API no Render
├── docs/
│   ├── DEPLOY.md            # passo a passo de deploy
│   ├── brand/               # folhas do monograma e ícones
│   └── screenshots/         # imagens deste README
├── backend/                 # API Spring Boot
│   ├── dev.sh               # sobe a API local contra o Postgres na 5433
│   ├── Dockerfile
│   ├── pom.xml
│   └── src/
│       ├── main/java/app/zimbro/
│       │   ├── auth/ user/ settings/ config/      # conta, sessão, preferências, tick
│       │   ├── finance/ fx/                        # Finance e câmbio
│       │   ├── routine/ calendar/ prayer/ reading/ water/
│       │   ├── training/ nutrition/ goals/ closing/
│       │   ├── gamification/ achievements/ shop/ stats/
│       │   └── ai/ photo/ pictures/
│       ├── main/resources/db/migration/            # migrações Flyway
│       └── test/                                   # JUnit + Testcontainers
└── frontend/                # app React
    ├── worker/index.ts      # Cloudflare Worker: assets + proxy /api
    ├── wrangler.jsonc
    ├── panda.config.ts
    ├── scripts/             # geração de ícones da marca e de moedas
    └── src/
        ├── App.tsx          # rotas
        ├── app/             # sessão e preferências (AuthContext)
        ├── components/      # layout (Shell) e componentes de UI
        ├── features/        # uma pasta por área: finance, routine, training, nutrition, goals, achievements, closing, home...
        ├── lib/             # cliente da API, modules.ts e utilitários
        ├── i18n/            # pt-BR e en
        ├── theme/
        └── sw.ts            # service worker (cache e push)
```
