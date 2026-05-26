jest.mock("pg", () => {
  const mockClient = {
    connect: jest.fn().mockResolvedValue(undefined),
    query: jest.fn(),
    end: jest.fn().mockResolvedValue(undefined),
  };
  return {
    Client: jest.fn(() => mockClient),
    __mockClient: mockClient,
  };
});

import {
  findCustomerByCpf,
  resetConnection,
} from "../src/services/customer-lookup";

const pg = jest.requireMock("pg") as { __mockClient: { query: jest.Mock } };

describe("customer-lookup.findCustomerByCpf", () => {
  beforeEach(async () => {
    await resetConnection();
    pg.__mockClient.query.mockReset();
  });

  it("retorna cliente quando encontrado", async () => {
    const row = {
      id: "uuid-1",
      name: "Joao",
      document: "11144477735",
      createdAt: new Date(),
    };
    pg.__mockClient.query.mockResolvedValueOnce({ rows: [row] });
    const result = await findCustomerByCpf(
      "11144477735",
      "postgresql://localhost/test",
    );
    expect(result).toEqual(row);
  });

  it("retorna null quando não encontrado", async () => {
    pg.__mockClient.query.mockResolvedValueOnce({ rows: [] });
    const result = await findCustomerByCpf(
      "11144477735",
      "postgresql://localhost/test",
    );
    expect(result).toBeNull();
  });
});
