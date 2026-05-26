import { issueJwt, verifyJwt } from "../src/services/jwt-issuer";
import { CustomerRecord } from "../src/types";

describe("jwt-issuer", () => {
  const customer: CustomerRecord = {
    id: "uuid-customer-123",
    name: "João Silva",
    document: "12345678909",
    createdAt: new Date("2025-01-01"),
  };
  const secret = "test-secret-key-32-chars-long-xx";

  it("gera token assinado e decodificável", () => {
    const token = issueJwt(customer, secret, "1h");
    expect(token).toMatch(/^[\w-]+\.[\w-]+\.[\w-]+$/);
    const payload = verifyJwt(token, secret);
    expect(payload.sub).toBe(customer.id);
    expect(payload.cpf).toBe(customer.document);
    expect(payload.type).toBe("customer");
    expect(payload.exp).toBeGreaterThan(payload.iat);
  });

  it("token expira no tempo correto", () => {
    const token = issueJwt(customer, secret, "1h");
    const payload = verifyJwt(token, secret);
    expect(payload.exp - payload.iat).toBe(3600);
  });

  it("rejeita assinatura inválida", () => {
    const token = issueJwt(customer, secret, "1h");
    expect(() => verifyJwt(token, "outro-secret")).toThrow();
  });
});
