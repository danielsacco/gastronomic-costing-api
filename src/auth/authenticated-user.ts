import type { Request } from 'express';

export type AuthenticatedUser = {
  subject: string;
  email?: string;
};

export type AuthenticatedRequest = Request & {
  user?: AuthenticatedUser;
};
