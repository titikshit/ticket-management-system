// Stub — coder replaces with real bcrypt implementation in Phase 1.

export async function hashPassword(_password: string): Promise<string> {
  throw new Error("Not implemented: hashPassword");
}

export async function verifyPassword(_password: string, _hash: string): Promise<boolean> {
  throw new Error("Not implemented: verifyPassword");
}