export interface CustomerRecord {
  id: string;
  name: string;
  document: string;
  createdAt: Date;
}

export interface AuthRequest {
  cpf: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: "Bearer";
  expires_in: number;
}

export interface JwtPayload {
  sub: string;
  cpf: string;
  type: "customer";
  iat: number;
  exp: number;
}

export interface NotifyEvent {
  serviceOrderId: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  previousStatus: string;
  newStatus: string;
  vehiclePlate: string;
}

export interface NotifyResponse {
  sent: boolean;
  messageId?: string;
}

export interface ApiError {
  error: string;
  details?: string;
}
