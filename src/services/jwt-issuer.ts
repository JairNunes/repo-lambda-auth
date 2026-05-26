import jwt from "jsonwebtoken";
import { CustomerRecord, JwtPayload } from "../types";

export function issueJwt(
  customer: CustomerRecord,
  secret: string,
  expiresIn: string,
): string {
  const payload: Omit<JwtPayload, "iat" | "exp"> = {
    sub: customer.id,
    cpf: customer.document,
    type: "customer",
  };
  return jwt.sign(payload, secret, { expiresIn } as jwt.SignOptions);
}

export function verifyJwt(token: string, secret: string): JwtPayload {
  return jwt.verify(token, secret) as JwtPayload;
}
