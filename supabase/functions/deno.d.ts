declare namespace Deno {
  const env: {
    get(key: string): string | undefined
  }
  function serve(
    handler: (req: Request) => Response | Promise<Response>,
  ): void
}

declare module 'https://esm.sh/@supabase/supabase-js@2' {
  export { createClient, type SupabaseClient } from '@supabase/supabase-js'
}
