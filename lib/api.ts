
import { supabase, APP_ORIGIN } from './supabase';
import { AccountType, TeamRole, TeamMember, TeamGroup, User } from '../types';

export interface Organization {
  id: string;
  name: string;
  owner_id: string;
}

interface RegisterOptions {
  accountType?: AccountType;
  companyName?: string;
}

export const CloudAPI = {
  /**
   * Real Authentication with Supabase with verification validation
   */
  async login(email: string, passwordRaw: string): Promise<User> {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password: passwordRaw,
    });

    if (error) throw error;
    if (!data.user) throw new Error("No user data returned");

    if (!data.user.email_confirmed_at) {
      await supabase.auth.signOut();
      throw new Error("EMAIL_NOT_CONFIRMED");
    }

    const userProfileData = { 
      email: data.user.email!, 
      name: data.user.user_metadata?.name || data.user.email!.split('@')[0],
      accountType: (data.user.user_metadata?.accountType || 'personal') as AccountType,
      companyName: data.user.user_metadata?.companyName,
    };
    
    // For team accounts, ensure the organization is set up on first login.
    if (userProfileData.accountType === 'teams') {
      const { data: memberData, error: memberError } = await supabase
        .from('organization_members')
        .select('org_id')
        .eq('user_id', data.user.id)
        .maybeSingle();

      if (memberError) {
        console.error("Error checking organization membership:", memberError);
        throw new Error("Could not verify your team membership.");
      }

      // If user is not part of any org, they must be a new owner. Create their org.
      if (!memberData) {
        const companyName = data.user.user_metadata?.companyName;
        if (!companyName) {
          throw new Error("Critical error: Team account is missing Company Name metadata.");
        }

        // Create the organization.
        const { data: orgData, error: orgError } = await supabase
          .from('organizations')
          .insert({ name: companyName, owner_id: data.user.id })
          .select()
          .single();
      
        if (orgError || !orgData) {
          console.error('Organization creation failed on first login:', orgError);
          if (orgError && orgError.message.includes('duplicate key value violates unique constraint')) {
            throw new Error(`The team name "${companyName}" is already taken. Please register with a different name.`);
          }
          throw new Error('Failed to initialize your team workspace. Please contact support.');
        }
      
        // Add the owner as the first member of the new organization.
        const { error: newMemberError } = await supabase
          .from('organization_members')
          .insert({
            org_id: orgData.id,
            user_id: data.user.id,
            role: 'owner'
          });

        if (newMemberError) {
          console.error('Failed to add owner to organization on first login:', newMemberError);
          // Attempt to clean up the orphaned organization
          await supabase.from('organizations').delete().eq('id', orgData.id);
          throw new Error('Failed to properly set up your team membership. Please try again.');
        }
      }
    }

    return userProfileData;
  },

  /**
   * Real registration with Supabase
   */
  async register(email: string, name: string, passwordRaw: string, options: RegisterOptions = {}) {
    const { accountType = 'personal', companyName } = options;
    
    const metadata: { [key: string]: any } = { 
      name, 
      accountType 
    };
    if (accountType === 'teams' && companyName) {
      metadata.companyName = companyName;
    }

    const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
      email,
      password: passwordRaw,
      options: {
        data: metadata
      }
    });

    if (signUpError) {
      console.error('Supabase SignUp Error:', signUpError);
      throw new Error(signUpError.message);
    }
    if (!signUpData.user) throw new Error("Registration failed: No user data returned.");

    // NOTE: Organization creation is now handled post-confirmation during the first login
    // to ensure the user is authenticated and RLS policies are satisfied.

    return { 
      email: signUpData.user.email!, 
      name,
      accountType: accountType,
      companyName: companyName
    };
  },

  /**
   * Saves encrypted vault to the 'vaults' table
   */
  async saveVault(encryptedBlob: string) {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user || !user.email_confirmed_at) throw new Error("Unauthorized or unverified user");

    const { error } = await supabase
      .from('vaults')
      .upsert({
        user_id: user.id,
        encrypted_blob: encryptedBlob,
        updated_at: new Date().toISOString()
      }, { onConflict: 'user_id' });

    if (error) throw error;
    return true;
  },

  /**
   * Fetches encrypted vault from Supabase.
   *
   * The `user_id` filter is redundant with row-level security but is applied
   * explicitly so a misconfigured RLS policy cannot silently hand us somebody
   * else's row.
   *
   * Throws on unexpected errors: returning null on failure is indistinguishable
   * from "this account has no vault yet", and the caller would then treat an
   * outage as an empty vault.
   */
  async fetchVault(): Promise<string | null> {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user || !user.email_confirmed_at) throw new Error("Unauthorized or unverified user");

    const { data, error } = await supabase
      .from('vaults')
      .select('encrypted_blob')
      .eq('user_id', user.id)
      .maybeSingle();

    if (error) {
      console.error("Fetch vault error:", error);
      throw new Error("Could not reach the vault store.");
    }

    return data?.encrypted_blob ?? null;
  },
  
  /**
   * Triggers a password reset email to be sent via Supabase Auth.
   */
  async resetPasswordForEmail(email: string) {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: APP_ORIGIN, // Redirect user back to the canonical app origin
    });
    if (error) throw error;
    return true;
  },

  /**
   * Updates the user's password. This should only be called when the user
   * has a valid session, typically after clicking a password recovery link.
   */
  async updatePassword(newPassword: string) {
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      console.error("Password update error:", error);
      throw new Error(error.message || "Failed to update passphrase.");
    }
    // Sign out after password update for security
    await supabase.auth.signOut();
    return true;
  },

  /**
   * Initiates a sensitive action by first requesting reauthentication.
   */
  async requestSensitiveAction() {
    const { error } = await supabase.auth.reauthenticate();
    if (error) {
      throw new Error(`Re-authentication required: ${error.message}`);
    }
    return true;
  },

  // --- TEAMS & ORGANIZATION METHODS ---

  async fetchMyOrganization(): Promise<{
    org_id: string;
    role: TeamRole;
    organizations: Organization | null;
  } | null> {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return null;

    const { data, error } = await supabase
      .from('organization_members')
      .select(`
        org_id,
        role,
        organizations (id, name, owner_id)
      `)
      .eq('user_id', user.id)
      .maybeSingle();

    if (error) {
      console.error("Fetch organization error:", error);
      return null;
    }
    if (!data) return null;

    // PostgREST types an embedded relation as an array; a member belongs to
    // exactly one organization, so collapse it back to a single record.
    const embedded = (data as any).organizations;
    const organizations: Organization | null = Array.isArray(embedded)
      ? embedded[0] ?? null
      : embedded ?? null;

    return { org_id: (data as any).org_id, role: (data as any).role, organizations };
  },

  async fetchTeamMembers(orgId: string): Promise<TeamMember[]> {
    const { data, error } = await supabase
      .from('organization_members')
      .select(`
        id,
        role,
        profiles (email, name)
      `)
      .eq('org_id', orgId);

    if (error) return [];

    return data.map((m: any) => ({
      id: m.id,
      email: m.profiles?.email ?? '',
      name: m.profiles?.name ?? '',
      role: m.role,
      groups: [] // Groups mapping would require another join, simplified here
    }));
  },

  async inviteMember(orgId: string, email: string, role: TeamRole) {
    // This action MUST be performed by a secure backend function (Supabase Edge Function)
    // that uses the service_role key to call supabase.auth.admin.inviteUserByEmail().
    // The client invokes this secure function via an RPC call.
    const { error } = await supabase.rpc('invite_team_member', {
      org_id: orgId,
      invitee_email: email,
      invitee_role: role,
    });
    
    if (error) {
      console.error("RPC Error:", error);
      // Provide a more helpful error for the user, as the RPC likely doesn't exist yet.
      throw new Error("Invitation failed. Ensure the 'invite_team_member' RPC is configured in your Supabase backend.");
    }
    return true;
  }
};