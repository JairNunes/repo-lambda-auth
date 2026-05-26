import { APIGatewayProxyEvent, APIGatewayProxyResult } from "aws-lambda";
import { loadEnv } from "../config/env";
import { publishNotification } from "../services/notification";
import { NotifyEvent } from "../types";

function response(statusCode: number, body: unknown): APIGatewayProxyResult {
  return {
    statusCode,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  };
}

const REQUIRED_FIELDS: (keyof NotifyEvent)[] = [
  "serviceOrderId",
  "customerId",
  "customerName",
  "customerEmail",
  "previousStatus",
  "newStatus",
  "vehiclePlate",
];

export const handler = async (
  event: APIGatewayProxyEvent,
): Promise<APIGatewayProxyResult> => {
  try {
    if (!event.body) {
      return response(400, { error: "Body obrigatório" });
    }

    let parsed: NotifyEvent;
    try {
      parsed = JSON.parse(event.body) as NotifyEvent;
    } catch {
      return response(400, { error: "Body inválido (JSON malformado)" });
    }

    const missing = REQUIRED_FIELDS.filter((f) => !parsed[f]);
    if (missing.length) {
      return response(400, {
        error: `Campos obrigatórios faltando: ${missing.join(", ")}`,
      });
    }

    const env = loadEnv();
    const messageId = await publishNotification(
      parsed,
      env.SNS_TOPIC_ARN,
      env.AWS_REGION,
    );

    return response(200, { sent: true, messageId });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Erro interno";
    console.error("[notify] error:", message);
    return response(500, { error: "Erro interno", details: message });
  }
};
