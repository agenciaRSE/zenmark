/**
 * Default Supabase connection details.
 *
 * These are public by design: the publishable key only ever grants what
 * Supabase row-level security allows, and both values ship inside the client
 * bundle no matter where it is hosted. They are defaults rather than hard
 * requirements so any host — Cloudflare, Vercel, a CI runner, a fresh clone —
 * builds without configuration. Set the environment variables to point a build
 * at a different Supabase project.
 *
 * A `service_role` key or any other secret must never appear here or in any
 * VITE_-prefixed variable.
 */

export const DEFAULT_SUPABASE_URL = 'https://your-project.supabase.co';
export const DEFAULT_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_gxhWigfB_eHGBMTFyue1jw_5Ap2JNWK';
