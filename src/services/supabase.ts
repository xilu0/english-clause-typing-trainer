import { createClient } from '@supabase/supabase-js'
import type { Remote } from './progress'

export function connect(url: string, publishableKey: string) {
  const client = createClient(url, publishableKey, {
    auth: { flowType: 'pkce', detectSessionInUrl: true },
  })

  function progress(userId: string): Remote {
    return {
      async read(known) {
        if (known) {
          const { data, error } = await client.from('progress')
            .select('revision').eq('user_id', userId).maybeSingle()
          if (error) throw error
          if (!data) return null
          if (data.revision === known) return undefined
        }
        const { data, error } = await client.from('progress')
          .select('revision,schema_version,payload').eq('user_id', userId).maybeSingle()
        if (error) throw error
        return data
      },
      async write(expected, payload) {
        const values = { schema_version: 1, payload }
        const query = expected
          ? client.from('progress').update(values).eq('user_id', userId).eq('revision', expected)
          : client.from('progress').insert({ user_id: userId, ...values })
        const { data, error } = await query.select('revision').maybeSingle()
        if (error && error.code !== '23505') throw error
        return data?.revision ?? null
      },
      async remove(expected) {
        const { data, error } = await client.from('progress').delete()
          .eq('user_id', userId).eq('revision', expected).select('revision').maybeSingle()
        if (error) throw error
        return !!data
      },
    }
  }

  return {
    progress,
    auth: client.auth,
    async login() {
      const { error } = await client.auth.signInWithOAuth({
        provider: 'github',
        options: { redirectTo: location.origin + location.pathname },
      })
      if (error) throw error
    },
    async logout() {
      const { error } = await client.auth.signOut({ scope: 'local' })
      if (error) throw error
    },
  }
}
