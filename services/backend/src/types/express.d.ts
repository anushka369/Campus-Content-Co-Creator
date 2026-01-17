import type { UserAttributes } from '../models/User';
import type { JWTPayload } from '../utils/jwt';

declare global {
  namespace Express {
    interface User extends UserAttributes {
      hasRole(role: string): boolean;
      hasAnyRole(roles: string[]): boolean;
      updateLastLogin(): Promise<any>;
    }
    
    interface Request {
      user?: User;
      tokenPayload?: JWTPayload;
    }
  }
}

export {};