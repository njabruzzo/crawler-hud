/* Crawler HUD — server settings.
 * Leave both blank to run with no server: crawlers save on each device only.
 * To share a campaign, paste your Supabase project's URL and anon (public) key here.
 * Both are safe to publish: row-level security in supabase/schema.sql protects the data.
 * Supabase dashboard → Project Settings → API (or Data API).
 */
window.HUD_CONFIG = {
  supabaseUrl: 'https://khkdlprqjgmrucmbvqyr.supabase.co',     // e.g. 'https://abcdefghijkl.supabase.co'
  supabaseAnonKey: 'sb_publishable_ZFBRisxC2BDi3HEs2xFIUA_s0ckHSLG', // the long "anon" / "publishable" key
};
