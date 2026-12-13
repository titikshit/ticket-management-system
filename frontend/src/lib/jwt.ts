export interface AccessClaims {
  sub: string;
  role: "USER" | "ADMIN";
  exp?: number;
}

export function decodeAccessToken(token: string): AccessClaims | null {
  const part = token.split(".")[1];
  if (!part) return null;

  try {
    const json = atob(part.replace(/-/g, "+").replace(/_/g, "/"));
    const payload = JSON.parse(json) as Partial<AccessClaims>;

    if (typeof payload.sub !== "string" || (payload.role !== "USER" && payload.role !== "ADMIN")) {
      return null;
    }

    return { sub: payload.sub, role: payload.role, exp: payload.exp };
  } catch {
    return null;
  }
}
