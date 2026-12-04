export interface AuthUser {
  id: string;
  email: string;
}

export type SignInResult =
  | { ok: true; user: AuthUser }
  | { ok: false; reason: 'auth.invalidCredentials' | 'auth.rateLimited' | 'auth.unavailable' };

/**
 * Admin authentication port (ADR 0009). Being signed in is not enough to write:
 * the database also requires the user to be in the `admins` allowlist.
 */
export interface AuthGateway {
  signIn(email: string, password: string): Promise<SignInResult>;
  signOut(): Promise<void>;
  currentUser(): Promise<AuthUser | null>;
  /** True only if the signed-in user is in the admins allowlist. */
  isAdmin(): Promise<boolean>;
}
