import { Client } from "pg";
import { CustomerRecord } from "../types";

let cachedClient: Client | null = null;

async function getClient(databaseUrl: string): Promise<Client> {
  if (cachedClient) return cachedClient;
  const client = new Client({
    connectionString: databaseUrl,
    ssl: { rejectUnauthorized: false },
    connectionTimeoutMillis: 5000,
  });
  await client.connect();
  cachedClient = client;
  return client;
}

export async function findCustomerByCpf(
  cpf: string,
  databaseUrl: string,
): Promise<CustomerRecord | null> {
  const client = await getClient(databaseUrl);
  const result = await client.query<CustomerRecord>(
    'SELECT id, name, document, "createdAt" FROM "Customer" WHERE document = $1 LIMIT 1',
    [cpf],
  );
  return result.rows[0] ?? null;
}

export async function resetConnection(): Promise<void> {
  if (cachedClient) {
    await cachedClient.end();
    cachedClient = null;
  }
}
