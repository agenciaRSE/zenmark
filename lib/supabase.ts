import { createClient } from '@supabase/supabase-js';
import { DEFAULT_SUPABASE_URL, DEFAULT_SUPABASE_PUBLISHABLE_KEY } from '../shared/app-config';

/**
 * Supabase Client Configuration
 *
 * These values are compiled into the client bundle and are therefore public by
 * design (the publishable key only grants what row-level security allows).
 * Environment variables override the shared defaults, so a build can be
 * pointed at a different instance without a code change.
 */

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || DEFAULT_SUPABASE_URL;
const supabaseAnonKey =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || DEFAULT_SUPABASE_PUBLISHABLE_KEY;

/**
 * Canonical origin used for links Supabase emails back to the user (password
 * recovery). Pinning it stops a recovery link from being minted for whatever
 * preview host the page happens to be served from.
 */
export const APP_ORIGIN: string =
  import.meta.env.VITE_APP_ORIGIN || window.location.origin;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
