import { APIGatewayProxyEvent } from "aws-lambda";

jest.mock("../src/services/customer-lookup", () => ({
  findCustomerByCpf: jest.fn(),
}));

import { handler } from "../src/handlers/auth";
import { findCustomerByCpf } from "../src/services/customer-lookup";

const findMock = findCustomerByCpf as jest.MockedFunction<typeof findCustomerByCpf>;

function buildEvent(body: unknown): APIGatewayProxyEvent {
  return {
    body: body ? JSON.stringify(body) : null,
    headers: {},
    multiValueHeaders: {},
    httpMethod: "POST",
    isBase64Encoded: false,
    path: "/auth/cpf",
    pathParameters: null,
    queryStringParameters: null,
    multiValueQueryStringParameters: null,
    stageVariables: null,
    requestContext: {} as APIGatewayProxyEvent["requestContext"],
    resource: "/auth/cpf",
  };
}

describe("auth handler", () => {
  const ORIGINAL_ENV = process.env;

  beforeEach(() => {
    jest.resetAllMocks();
    process.env = {
      ...ORIGINAL_ENV,
      DATABASE_URL: "postgresql://test:test@localhost:5432/test",
      JWT_SECRET: "test-secret-key-32-chars-long-xx",
      JWT_EXPIRES_IN: "1h",
      JWT_EXPIRES_SECONDS: "3600",
    };
  });

  afterAll(() => {
    process.env = ORIGINAL_ENV;
  });

  it("400 quando body ausente", async () => {
    const res = await handler(buildEvent(null));
    expect(res.statusCode).toBe(400);
  });

  it("400 quando CPF ausente", async () => {
    const res = await handler(buildEvent({ outro: "x" }));
    expect(res.statusCode).toBe(400);
    expect(JSON.parse(res.body).error).toMatch(/cpf/);
  });

  it("400 quando CPF inválido", async () => {
    const res = await handler(buildEvent({ cpf: "11111111111" }));
    expect(res.statusCode).toBe(400);
  });

  it("404 quando cliente não encontrado", async () => {
    findMock.mockResolvedValueOnce(null);
    const res = await handler(buildEvent({ cpf: "11144477735" }));
    expect(res.statusCode).toBe(404);
  });

  it("200 + JWT quando cliente válido", async () => {
    findMock.mockResolvedValueOnce({
      id: "uuid-1",
      name: "Joao",
      document: "11144477735",
      createdAt: new Date(),
    });
    const res = await handler(buildEvent({ cpf: "111.444.777-35" }));
    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body);
    expect(body.access_token).toMatch(/^[\w-]+\.[\w-]+\.[\w-]+$/);
    expect(body.token_type).toBe("Bearer");
    expect(body.expires_in).toBe(3600);
  });

  it("500 quando lookup explode", async () => {
    findMock.mockRejectedValueOnce(new Error("DB conn refused"));
    const res = await handler(buildEvent({ cpf: "11144477735" }));
    expect(res.statusCode).toBe(500);
  });
});
