export type UserRole = 'user' | 'admin';

export interface AuthUser {
  user_id: number;
  username: string;
  email: string;
  role: UserRole;
}

export interface JwtPayload extends AuthUser {
  iat?: number;
  exp?: number;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}
