import { supabase } from './supabase';
import type { AccountType, User } from '../../../types';

/**
 * Subset of the web app's CloudAPI needed by the extension.
 *
 * Vault reads and writes filter on `user_id` explicitly rather than relying on
 * row-level security alone, and both surface errors instead of returning null,
 * so a transient failure can never be mistaken for "this vault is empty".
 */
export const CloudAPI = {
  async login(email: string, passwordRaw: string): Promise<User> {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password: passwordRaw
    });

    if (error) throw error;
    if (!data.user) throw new Error('No user data returned');

    if (!data.user.email_confirmed_at) {
      await supabase.auth.signOut();
      throw new Error('EMAIL_NOT_CONFIRMED');
    }

    return {
      email: data.user.email!,
      name: data.user.user_metadata?.name || data.user.email!.split('@')[0],
      accountType: (data.user.user_metadata?.accountType || 'personal') as AccountType,
      companyName: data.user.user_metadata?.companyName
    };
  },

  async register(email: string, name: string, passwordRaw: string) {
    const { data, error } = await supabase.auth.signUp({
      email,
      password: passwordRaw,
      options: { data: { name, accountType: 'personal' } }
    });

    if (error) throw error;
    if (!data.user) throw new Error('Registration failed.');

    return { email: data.user.email!, name };
  },

  async signOut() {
    await supabase.auth.signOut();
  },

  async saveVault(encryptedBlob: string) {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user || !user.email_confirmed_at) throw new Error('Unauthorized or unverified user');

    const { error } = await supabase
      .from('vaults')
      .upsert(
        {
          user_id: user.id,
          encrypted_blob: encryptedBlob,
          updated_at: new Date().toISOString()
        },
        { onConflict: 'user_id' }
      );

    if (error) throw error;
    return true;
  },

  async fetchVault(): Promise<string | null> {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user || !user.email_confirmed_at) throw new Error('Unauthorized or unverified user');

    const { data, error } = await supabase
      .from('vaults')
      .select('encrypted_blob')
      .eq('user_id', user.id)
      .maybeSingle();

    if (error) throw new Error('Could not reach the vault store.');
    return data?.encrypted_blob ?? null;
  }
};
