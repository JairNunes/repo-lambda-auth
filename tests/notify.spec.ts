import { APIGatewayProxyEvent } from "aws-lambda";

jest.mock("../src/services/notification", () => ({
  publishNotification: jest.fn(),
  buildMessage: jest.fn(),
}));

import { handler } from "../src/handlers/notify";
import { publishNotification } from "../src/services/notification";

const publishMock = publishNotification as jest.MockedFunction<typeof publishNotification>;

function buildEvent(body: unknown): APIGatewayProxyEvent {
  return {
    body: body ? JSON.stringify(body) : null,
    headers: {},
    multiValueHeaders: {},
    httpMethod: "POST",
    isBase64Encoded: false,
    path: "/notify/status-change",
    pathParameters: null,
    queryStringParameters: null,
    multiValueQueryStringParameters: null,
    stageVariables: null,
    requestContext: {} as APIGatewayProxyEvent["requestContext"],
    resource: "/notify/status-change",
  };
}

describe("notify handler", () => {
  const ORIGINAL_ENV = process.env;

  beforeEach(() => {
    jest.resetAllMocks();
    process.env = {
      ...ORIGINAL_ENV,
      DATABASE_URL: "postgresql://test:test@localhost:5432/test",
      JWT_SECRET: "test-secret",
      SNS_TOPIC_ARN: "arn:aws:sns:us-east-1:123456789012:test-topic",
      AWS_REGION: "us-east-1",
    };
  });

  afterAll(() => {
    process.env = ORIGINAL_ENV;
  });

  it("400 quando body ausente", async () => {
    const res = await handler(buildEvent(null));
    expect(res.statusCode).toBe(400);
  });

  it("400 quando campos obrigatórios faltando", async () => {
    const res = await handler(buildEvent({ serviceOrderId: "x" }));
    expect(res.statusCode).toBe(400);
    expect(JSON.parse(res.body).error).toMatch(/customerId/);
  });

  it("200 quando notification publicada", async () => {
    publishMock.mockResolvedValueOnce("msg-id-123");
    const res = await handler(
      buildEvent({
        serviceOrderId: "os-uuid",
        customerId: "c-uuid",
        customerName: "Joao",
        customerEmail: "j@e.com",
        previousStatus: "InExecution",
        newStatus: "Finalized",
        vehiclePlate: "ABC1234",
      }),
    );
    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body);
    expect(body.sent).toBe(true);
    expect(body.messageId).toBe("msg-id-123");
  });
});
