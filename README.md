# repo-lambda-auth

Two AWS Lambda functions packaged with AWS SAM: one authenticates a customer by Brazilian national ID (CPF) and issues a JWT, the other publishes service order notifications to SNS.

[![CI](https://github.com/JairNunes/repo-lambda-auth/actions/workflows/ci-cd.yml/badge.svg)](https://github.com/JairNunes/repo-lambda-auth/actions/workflows/ci-cd.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue?style=flat-square)](LICENSE)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-20-5FA04E?style=flat-square&logo=nodedotjs&logoColor=white)
![AWS SAM](https://img.shields.io/badge/AWS-SAM-FF9900?style=flat-square)
![Jest](https://img.shields.io/badge/Jest-29-C21325?style=flat-square&logo=jest&logoColor=white)

## What this project shows

- **Thin handlers over small services.** [`src/handlers/auth.ts`](src/handlers/auth.ts) only parses the input and maps outcomes to HTTP status codes. CPF check-digit validation, the customer lookup and token signing are separate functions in [`src/services/`](src/services).
- **Direct SQL, no ORM, one reused connection.** The lookup is a single parameterized query through `pg`. The client is kept at module scope, so warm invocations skip the connect ([`src/services/customer-lookup.ts`](src/services/customer-lookup.ts)).
- **All infrastructure in one SAM template.** The HTTP API, both functions, the SNS topic and its email subscription are declared in [`template.yaml`](template.yaml). The notify function gets publish rights on that one topic only.
- **Tests that need no AWS account and no database.** The six spec files run offline, with `pg` and the service layer mocked where needed. [`jest.config.ts`](jest.config.ts) fails the run below 80% lines, functions and statements or 70% branches.
- **Deploy is a deliberate action.** CI tests and builds every push; `sam deploy` runs only when the workflow is started by hand ([`ci-cd.yml`](.github/workflows/ci-cd.yml)).

## Architecture

```mermaid
flowchart LR
    client["Customer client"]
    app["NestJS API on EKS<br/>repo-app"]
    db[("RDS PostgreSQL<br/>repo-infra-db")]
    inbox["Email inbox"]

    subgraph stack["SAM stack created by this repository"]
        gw["API Gateway HTTP API"]
        auth["Auth function<br/>POST /auth/cpf"]
        notify["Notify function<br/>POST /notify/status-change"]
        topic["SNS topic"]
    end

    client -->|"CPF"| gw
    gw --> auth
    auth -->|"SQL lookup on port 5432"| db
    client -->|"Bearer JWT"| app
    app -->|"status change event"| gw
    gw --> notify
    notify -->|"Publish"| topic
    topic -->|"email subscription"| inbox
```

CPF authentication flow:

```mermaid
sequenceDiagram
    participant C as Client
    participant G as API Gateway
    participant L as Auth function
    participant D as RDS PostgreSQL
    participant A as NestJS API

    C->>G: POST /auth/cpf with the CPF in a JSON body
    G->>L: Invoke
    L->>L: Parse body, validate CPF check digits
    alt Missing body, malformed JSON or invalid CPF
        L-->>C: 400
    else CPF is valid
        L->>D: SELECT from Customer WHERE document = $1
        alt No customer with this CPF
            L-->>C: 404
        else Customer found
            L->>L: Sign JWT with sub, cpf and type customer
            L-->>C: 200 with access_token, token_type, expires_in
            C->>A: Request with Authorization Bearer token
            A->>A: Verify signature and expiry with the same secret
        end
    end
```

- The auth function reads the `Customer` table that [repo-app](https://github.com/JairNunes/repo-app/blob/main/prisma/schema.prisma) owns through its Prisma schema. This repository has no migrations.
- The token carries `sub` (customer ID), `cpf` and `type: "customer"`, and lasts 24 hours by default ([`template.yaml`](template.yaml)). The NestJS API verifies it with the same `JWT_SECRET`.
- `repo-app` calls `POST /notify/status-change` when a service order is finalized or delivered. The notify function builds the message and publishes it to the SNS topic.
- The functions are not attached to a VPC. They reach the database from [repo-infra-db](https://github.com/JairNunes/repo-infra-db) on its public endpoint.

## API

| Route | Request body | Responses |
|---|---|---|
| `POST /auth/cpf` | `{ "cpf": "111.444.777-35" }`, with or without punctuation | `200` with `access_token`, `token_type` and `expires_in`; `400` invalid input; `404` customer not found; `500` |
| `POST /notify/status-change` | `serviceOrderId`, `customerId`, `customerName`, `customerEmail`, `previousStatus`, `newStatus`, `vehiclePlate` (all required) | `200` with `sent` and `messageId`; `400` missing fields; `500` |

The full contract is in [`docs/openapi.yaml`](docs/openapi.yaml), and a Postman collection is in [`docs/postman-collection.json`](docs/postman-collection.json). Error messages and the notification text are in Portuguese, the language of the product's users.

## Tech stack

- Node.js 20 (Lambda runtime `nodejs20.x`), TypeScript 5
- AWS SAM: Lambda, API Gateway HTTP API, SNS, X-Ray tracing
- `pg`, `jsonwebtoken`, AWS SDK for JavaScript v3 (`@aws-sdk/client-sns`)
- Jest 29 with `ts-jest`, ESLint
- GitHub Actions

## Run it locally

```bash
npm install
npm run lint
npm test
npm run build        # compiles src/ to dist/ with tsc
```

None of these commands needs AWS. The repository has no sample event files and no local database setup, so `sam local invoke` is not supported out of the box; the handlers are exercised by the tests.

To package and deploy you need the AWS SAM CLI and AWS credentials. **This creates AWS resources in your account.**

```bash
cp samconfig.toml.example samconfig.toml   # fill in parameter_overrides; the copy is git-ignored
npm run sam:build                          # npm run build && sam build
sam deploy
aws cloudformation describe-stacks --stack-name oficina-mecanica-lambda-auth --query "Stacks[0].Outputs"
```

### Inputs (stack parameters)

| Name | Description | Default |
|---|---|---|
| `DatabaseUrl` | PostgreSQL connection URL (`NoEcho`) | none, required |
| `JwtSecret` | JWT signing secret, the same one the API uses (`NoEcho`) | none, required |
| `NotificationEmail` | Address subscribed to the SNS topic | set in `template.yaml` |
| `StageName` | API Gateway stage | `prod` |

### Outputs

| Name | Description |
|---|---|
| `ApiBaseUrl` | Base URL of the HTTP API |
| `AuthEndpoint` | Full URL of `POST /auth/cpf` |
| `NotifyEndpoint` | Full URL of `POST /notify/status-change` |
| `NotificationTopicArn` | ARN of the SNS topic |
| `AuthFunctionArn`, `NotifyFunctionArn` | ARNs of the two functions |

## Tests

`npm test` runs all specs; `npm run test:coverage` adds the coverage report and enforces the thresholds.

All tests are unit tests under [`tests/`](tests): both handlers with mocked services (status code mapping), the CPF validator, JWT issue and verify, the customer lookup with a mocked `pg` client, and the notification message builder. There are no integration tests against PostgreSQL, SNS or API Gateway.

## Project structure

```
.
├── src/
│   ├── handlers/           # Lambda entry points: auth.ts, notify.ts
│   ├── services/           # cpf-validator, customer-lookup, jwt-issuer, notification
│   ├── config/             # environment variable loading
│   └── types/              # shared interfaces
├── tests/                  # Jest specs, one per handler and service
├── docs/                   # openapi.yaml, postman-collection.json
├── template.yaml           # SAM template: HTTP API, two functions, SNS topic
├── samconfig.toml.example  # sample deploy configuration
└── .github/workflows/
    └── ci-cd.yml           # test and build on push, manual deploy
```

## Design decisions and trade-offs

- **CPF is the only credential.** The product identifies customers by CPF, so `POST /auth/cpf` asks for nothing else ([`src/handlers/auth.ts`](src/handlers/auth.ts)). Anyone who knows a registered CPF gets a token. There is no second factor and the template sets no rate limit, so the API must check the `type: "customer"` claim before it trusts the token on staff routes.
- **One shared signing secret.** The functions and the NestJS API use the same symmetric secret ([`src/services/jwt-issuer.ts`](src/services/jwt-issuer.ts)). Verification needs no key distribution. The cost: either side can mint tokens, and rotation means redeploying both together.
- **Secrets as stack parameters.** `DatabaseUrl` and `JwtSecret` are `NoEcho` parameters that become plain Lambda environment variables ([`template.yaml`](template.yaml)). They are not read from Secrets Manager at run time, although `repo-infra-db` stores the URL there. The notify function also receives both values without using them, because [`src/config/env.ts`](src/config/env.ts) requires them for every handler.
- **No VPC, public database endpoint.** The functions connect to RDS over the internet. TLS is on, but the server certificate is not verified (`rejectUnauthorized: false` in [`src/services/customer-lookup.ts`](src/services/customer-lookup.ts)). This avoids VPC networking for the functions and requires a publicly reachable database.
- **One cached connection, no pool.** Each warm function instance keeps a single `pg` client. There is no reconnect logic if the connection drops and no RDS Proxy, so many concurrent instances mean many database connections.
- **Notifications are a demo path.** `/notify/status-change` has no authorizer, so anyone with the URL can publish. Every message goes to the single address subscribed to the topic; `customerEmail` is validated but not used for delivery ([`src/services/notification.ts`](src/services/notification.ts)). Responses with status 500 include the internal error message.

## CI/CD

- **On push and pull request:** [`ci-cd.yml`](.github/workflows/ci-cd.yml) runs lint and tests with coverage, then the TypeScript build. These jobs do not touch AWS and need no credentials.
- **Manual only:** `sam deploy` runs when the workflow is started by hand (`workflow_dispatch` with the `deploy` input set to `true`). It needs the repository secrets `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `DATABASE_URL`, `JWT_SECRET` and `NOTIFICATION_EMAIL`.
- Nothing is deployed automatically on push, because the AWS environment is not kept running.

## Related repositories

- [repo-app](https://github.com/JairNunes/repo-app): NestJS REST API for the auto repair shop, deployed to EKS
- [repo-lambda-auth](https://github.com/JairNunes/repo-lambda-auth): Lambda functions for customer authentication by national ID (CPF) and notifications (this repository)
- [repo-infra-k8s](https://github.com/JairNunes/repo-infra-k8s): Terraform for the VPC, EKS cluster, ECR and Kubernetes resources
- [repo-infra-db](https://github.com/JairNunes/repo-infra-db): Terraform for the RDS PostgreSQL instance and its connection secret

Deploy order: `repo-infra-db`, `repo-lambda-auth`, `repo-infra-k8s`, then `repo-app`.

## Context

Started as a capstone project for a postgraduate program in software architecture (FIAP, 2026). I keep it public as a sample of how I design and build.

## License

MIT. See [LICENSE](LICENSE).
