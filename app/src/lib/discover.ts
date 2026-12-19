import { useEffect, useState } from 'react'
import type { RecipePreview } from '@shared/ingredients.ts'
import { api } from './api'

const cache = new Map<string, RecipePreview[]>()

/** Chefkoch recipes for the Entdecken list: popular ones without a query. Kept for the app session. */
export function useDiscover(query = '') {
  const q = query.trim()
  const [state, setState] = useState<{ query: string; recipes: RecipePreview[]; error?: boolean }>({ query: '', recipes: [] })
  const cached = cache.get(q)

  useEffect(() => {
    if (cache.has(q)) return
    let current = true
    const timer = setTimeout(
      () =>
        api<RecipePreview[]>(`/api/recipes/discover?q=${encodeURIComponent(q)}`)
          .then((recipes) => {
            cache.set(q, recipes)
            if (current) setState({ query: q, recipes })
          })
          .catch(() => current && setState({ query: q, recipes: [], error: true })),
      q ? 400 : 0,
    )
    return () => {
      current = false
      clearTimeout(timer)
    }
  }, [q])

  if (cached) return { recipes: cached, loading: false, error: false }
  const fresh = state.query === q
  return { recipes: fresh ? state.recipes : [], loading: !fresh, error: fresh && !!state.error }
}
