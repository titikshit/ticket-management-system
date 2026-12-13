declare global {
  namespace Express {
    interface Request {
      user?: {
        userId: string;
        userRole: "USER" | "ADMIN";
      };
    }
  }
}

export {};