import { buildMessage } from "../src/services/notification";
import { NotifyEvent } from "../src/types";

describe("notification.buildMessage", () => {
  const baseEvent: NotifyEvent = {
    serviceOrderId: "abcd1234-os-uuid",
    customerId: "customer-uuid",
    customerName: "Maria Santos",
    customerEmail: "maria@example.com",
    previousStatus: "InExecution",
    newStatus: "Finalized",
    vehiclePlate: "ABC1234",
  };

  it("monta subject com prefixo da OS", () => {
    const { subject } = buildMessage(baseEvent);
    expect(subject).toContain("Oficina Mecânica");
    expect(subject).toContain("abcd1234");
  });

  it("traduz status para PT-BR", () => {
    const { body } = buildMessage(baseEvent);
    expect(body).toContain("Em Execução");
    expect(body).toContain("Finalizada");
    expect(body).toContain("Maria Santos");
    expect(body).toContain("ABC1234");
  });

  it("usa status raw quando não tem tradução", () => {
    const { body } = buildMessage({ ...baseEvent, newStatus: "UnknownX" });
    expect(body).toContain("UnknownX");
  });
});
