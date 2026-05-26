# repo-lambda-auth

Duas AWS Lambdas serverless do projeto Oficina Mecânica (Fase 3, FIAP 13SOAT — Grupo 72):

1. **Lambda Auth** — `POST /auth/cpf` — recebe CPF, valida, consulta RDS, emite JWT
2. **Lambda Notify** — `POST /notify/status-change` — publica notificação no SNS quando OS muda de status

Ambas expostas via **AWS API Gateway HTTP API**, provisionado pelo SAM template deste repo.

## Stack

- Node.js 20 + TypeScript 5
- AWS Lambda + API Gateway (via SAM)
- AWS SDK v3 (SNS client)
- `pg` (PostgreSQL driver) — query direta no RDS, sem ORM
- `jsonwebtoken` — emissão e verificação de JWT
- Jest — testes unitários (coverage threshold 80%)
- GitHub Actions — CI/CD com deploy automático

## Endpoints

### `POST /auth/cpf`

```http
POST /auth/cpf
Content-Type: application/json

{ "cpf": "111.444.777-35" }
```

**200 OK**
```json
{
  "access_token": "eyJhbGciOi...",
  "token_type": "Bearer",
  "expires_in": 86400
}
```

**400** CPF inválido · **404** cliente não cadastrado · **500** erro interno

### `POST /notify/status-change`

```http
POST /notify/status-change
Content-Type: application/json

{
  "serviceOrderId": "os-uuid",
  "customerId": "c-uuid",
  "customerName": "João Silva",
  "customerEmail": "joao@example.com",
  "previousStatus": "InExecution",
  "newStatus": "Finalized",
  "vehiclePlate": "ABC1234"
}
```

**200 OK** → `{ "sent": true, "messageId": "..." }`

Coleção Postman: [docs/postman-collection.json](docs/postman-collection.json)
Spec OpenAPI: [docs/openapi.yaml](docs/openapi.yaml)

## Estrutura

```
src/
├── handlers/
│   ├── auth.ts          → entry point Lambda Auth
│   └── notify.ts        → entry point Lambda Notify
├── services/
│   ├── cpf-validator.ts → validação de dígitos verificadores
│   ├── customer-lookup.ts → SELECT na tabela Customer do RDS
│   ├── jwt-issuer.ts    → jsonwebtoken.sign/verify
│   └── notification.ts  → SNSClient.publish
├── config/env.ts        → loader de env vars
└── types/index.ts       → contracts compartilhados
tests/                   → spec files (Jest)
template.yaml            → SAM template (2 Lambdas + API Gateway + SNS)
```

## Como rodar local

```bash
npm install
npm run build
npm test
npm run test:coverage
```

## Deploy via SAM

```bash
# 1. Copiar samconfig.toml.example → samconfig.toml e preencher
cp samconfig.toml.example samconfig.toml

# 2. Build
npm run build
sam build

# 3. Deploy (parâmetros via samconfig.toml)
sam deploy

# 4. Pegar URL
aws cloudformation describe-stacks --stack-name oficina-mecanica-lambda-auth \
  --query "Stacks[0].Outputs"
```

## Deploy via GitHub Actions

Push em `main` → workflow `CI/CD — lambda-auth` → test → build → `sam deploy` automático.

**Secrets necessários** (configurar em Settings → Secrets):

- `AWS_ACCESS_KEY_ID`
- `AWS_SECRET_ACCESS_KEY`
- `DATABASE_URL` — connection URL completa do RDS (vem do `repo-infra-db`)
- `JWT_SECRET` — chave de assinatura (32+ chars random)
- `NOTIFICATION_EMAIL` — email que recebe as notificações via SNS

## Custos estimados

- Lambda free tier: 1M requests + 400.000 GB-s/mês — **suficiente pro projeto**
- API Gateway free tier: 1M chamadas/mês — **suficiente**
- SNS free tier: 1M publicações/mês — **suficiente**
- Total estimado: **US$0/mês** (dentro do free tier)

## Pré-requisito

- `repo-infra-db` provisionado primeiro (precisa do endpoint e da DATABASE_URL)
- Tabela `Customer` deve ter os clientes cadastrados (popular via migration do `repo-app`)

## Diagrama de sequência (Auth CPF)

```mermaid
sequenceDiagram
    participant C as Cliente
    participant GW as API Gateway
    participant L as Lambda Auth
    participant DB as RDS PostgreSQL

    C->>GW: POST /auth/cpf { cpf }
    GW->>L: Invoke
    L->>L: isValidCpf(cpf)
    alt CPF inválido
        L-->>GW: 400 { error: "CPF inválido" }
    end
    L->>DB: SELECT * FROM "Customer" WHERE document = $1
    alt não encontrado
        L-->>GW: 404 { error: "Cliente não cadastrado" }
    end
    L->>L: issueJwt({ sub, cpf, type: "customer" })
    L-->>GW: 200 { access_token, token_type, expires_in }
    GW-->>C: 200
```

## Branch protection

`main` protegida: PR obrigatório, status checks (`test`, `build`), sem commits diretos.
