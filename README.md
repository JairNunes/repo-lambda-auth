# repo-lambda-auth

Duas Lambdas serverless da Oficina Mecânica (Fase 3, FIAP 13SOAT — Grupo 75).

- **Lambda Auth** — `POST /auth/cpf`. Recebe CPF, valida, consulta o RDS e devolve JWT.
- **Lambda Notify** — `POST /notify/status-change`. Publica notificação no SNS quando uma OS muda de status.

As duas ficam expostas pelo AWS API Gateway HTTP API, provisionado pelo SAM template deste repo.

## Arquitetura

![Componentes](https://raw.githubusercontent.com/JairNunes/repo-app/main/diagrams/01-componentes.png)

Esse repo entrega os blocos `AWS API Gateway HTTP API`, `Lambda Auth`, `Lambda Notify`, `SNS Topic` e o `Email Subscription` no diagrama acima. Sequência da autenticação por CPF:

![Sequência Auth CPF](https://raw.githubusercontent.com/JairNunes/repo-app/main/diagrams/02-sequencia-auth-cpf.png)

Fontes editáveis (drawio): https://github.com/JairNunes/repo-app/tree/main/diagrams

## Stack

- Node.js 20 + TypeScript 5
- AWS Lambda + API Gateway via SAM
- AWS SDK v3 (SNS)
- `pg` pra query direta no RDS, sem ORM
- `jsonwebtoken`
- Jest com threshold 80%
- GitHub Actions

## Endpoints

### POST /auth/cpf

```http
POST /auth/cpf
Content-Type: application/json

{ "cpf": "111.444.777-35" }
```

```json
{
  "access_token": "eyJhbGciOi...",
  "token_type": "Bearer",
  "expires_in": 86400
}
```

400 quando o CPF é inválido, 404 quando o cliente não existe no banco, 500 em erro interno.

### POST /notify/status-change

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

Retorna `{ "sent": true, "messageId": "..." }`.

Coleção Postman em `docs/postman-collection.json`. Spec OpenAPI em `docs/openapi.yaml`.

## Estrutura

```
src/
├── handlers/
│   ├── auth.ts        Lambda Auth
│   └── notify.ts      Lambda Notify
├── services/
│   ├── cpf-validator.ts
│   ├── customer-lookup.ts
│   ├── jwt-issuer.ts
│   └── notification.ts
├── config/env.ts
└── types/index.ts
tests/
template.yaml          SAM (2 Lambdas + API Gateway + SNS)
```

## Rodando local

```bash
npm install
npm run build
npm test
npm run test:coverage
```

## Deploy via SAM

```bash
cp samconfig.toml.example samconfig.toml
# preencher parameter_overrides

npm run build
sam build
sam deploy

aws cloudformation describe-stacks --stack-name oficina-mecanica-lambda-auth \
  --query "Stacks[0].Outputs"
```

## Deploy via GitHub Actions

Push em `main` dispara `test` → `build` → `sam deploy`.

Secrets: `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `DATABASE_URL`, `JWT_SECRET`, `NOTIFICATION_EMAIL`.

## Custos

Lambda, API Gateway e SNS ficam dentro do free tier (1M req/mês cada um). Custo estimado: US$0/mês.

## Pré-requisito

`repo-infra-db` provisionado primeiro (precisa do `DATABASE_URL`). A tabela `Customer` precisa estar populada com pelo menos um cliente pra Lambda Auth conseguir autenticar.

## Sequência da Lambda Auth

```mermaid
sequenceDiagram
    participant C as Cliente
    participant GW as API Gateway
    participant L as Lambda Auth
    participant DB as RDS

    C->>GW: POST /auth/cpf { cpf }
    GW->>L: Invoke
    L->>L: isValidCpf
    alt inválido
        L-->>GW: 400
    end
    L->>DB: SELECT FROM "Customer" WHERE document = $1
    alt não encontrado
        L-->>GW: 404
    end
    L->>L: jwt.sign({ sub, cpf, type: "customer" })
    L-->>GW: 200 { access_token, token_type, expires_in }
    GW-->>C: 200
```

## Branch protection

`main` protegida — PR obrigatório, status checks `test` e `build`, sem commit direto.
