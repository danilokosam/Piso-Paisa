import type { SupabaseClient } from '@supabase/supabase-js';
import type { AuthGateway, AuthUser, SignInResult } from '../../ports/auth-gateway';

/** Supabase Auth implementation of the `AuthGateway` port (ADR 0009). */
export class SupabaseAuthGateway implements AuthGateway {
  constructor(private readonly client: SupabaseClient) {}

  async signIn(email: string, password: string): Promise<SignInResult> {
    const { data, error } = await this.client.auth.signInWithPassword({ email, password });
    if (error || !data.user) {
      // Generic reasons only: never reveal whether the email exists.
      if (error?.status === 429) return { ok: false, reason: 'auth.rateLimited' };
      if (error?.status === 400) return { ok: false, reason: 'auth.invalidCredentials' };
      return { ok: false, reason: 'auth.unavailable' };
    }
    return { ok: true, user: { id: data.user.id, email: data.user.email ?? email } };
  }

  async signOut(): Promise<void> {
    await this.client.auth.signOut();
  }

  async currentUser(): Promise<AuthUser | null> {
    // getUser() validates the token with the server (getSession() would trust local storage).
    const { data, error } = await this.client.auth.getUser();
    if (error || !data.user) return null;
    return { id: data.user.id, email: data.user.email ?? '' };
  }

  async isAdmin(): Promise<boolean> {
    const { data, error } = await this.client.rpc('is_admin');
    return !error && data === true;
  }
}
