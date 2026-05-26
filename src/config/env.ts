interface Env {
  DATABASE_URL: string;
  JWT_SECRET: string;
  JWT_EXPIRES_IN: string;
  JWT_EXPIRES_SECONDS: number;
  SNS_TOPIC_ARN: string;
  AWS_REGION: string;
}

function required(key: string): string {
  const value = process.env[key];
  if (!value) {
    throw new Error(`Missing required env var: ${key}`);
  }
  return value;
}

export function loadEnv(): Env {
  return {
    DATABASE_URL: required("DATABASE_URL"),
    JWT_SECRET: required("JWT_SECRET"),
    JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN ?? "24h",
    JWT_EXPIRES_SECONDS: Number(process.env.JWT_EXPIRES_SECONDS ?? 86400),
    SNS_TOPIC_ARN: process.env.SNS_TOPIC_ARN ?? "",
    AWS_REGION: process.env.AWS_REGION ?? "us-east-1",
  };
}
