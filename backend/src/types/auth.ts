export interface JwtPayload {
  sub: string;
  role: "USER" | "ADMIN";
  iat?: number;
  exp?: number;
}

export interface TokenUser {
  id: string;
  role: "USER" | "ADMIN";
}