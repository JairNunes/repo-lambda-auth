import { APIGatewayProxyEvent, APIGatewayProxyResult } from "aws-lambda";
import { loadEnv } from "../config/env";
import { isValidCpf, sanitizeCpf } from "../services/cpf-validator";
import { findCustomerByCpf } from "../services/customer-lookup";
import { issueJwt } from "../services/jwt-issuer";
import { AuthRequest } from "../types";

function response(statusCode: number, body: unknown): APIGatewayProxyResult {
  return {
    statusCode,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST,OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    },
    body: JSON.stringify(body),
  };
}

export const handler = async (
  event: APIGatewayProxyEvent,
): Promise<APIGatewayProxyResult> => {
  try {
    if (!event.body) {
      return response(400, { error: "Body obrigatório" });
    }

    let parsed: AuthRequest;
    try {
      parsed = JSON.parse(event.body) as AuthRequest;
    } catch {
      return response(400, { error: "Body inválido (JSON malformado)" });
    }

    if (!parsed.cpf) {
      return response(400, { error: "Campo 'cpf' obrigatório" });
    }

    if (!isValidCpf(parsed.cpf)) {
      return response(400, { error: "CPF inválido" });
    }

    const env = loadEnv();
    const cpf = sanitizeCpf(parsed.cpf);
    const customer = await findCustomerByCpf(cpf, env.DATABASE_URL);

    if (!customer) {
      return response(404, { error: "Cliente não cadastrado" });
    }

    const token = issueJwt(customer, env.JWT_SECRET, env.JWT_EXPIRES_IN);

    return response(200, {
      access_token: token,
      token_type: "Bearer",
      expires_in: env.JWT_EXPIRES_SECONDS,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Erro interno";
    console.error("[auth] error:", message);
    return response(500, { error: "Erro interno", details: message });
  }
};
