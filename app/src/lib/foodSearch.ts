import { useEffect, useMemo, useState } from 'react'
import { searchFoods } from '@shared/foods.ts'
import type { Food } from '@shared/types.ts'
import { useOwnFoods } from '@/store'
import { api } from './api'

/**
 * One search over everything while typing: the household's own products and the BLS right away,
 * Open Food Facts brand products a moment later. Results always belong to the current query.
 */
export function useFoodSearch(query: string, limit = 12) {
  const own = useOwnFoods()
  const q = query.trim()
  const local = useMemo(() => (q ? searchFoods(q, own, limit) : []), [q, own, limit])
  const [online, setOnline] = useState<{ query: string; foods: Food[] }>({ query: '', foods: [] })

  useEffect(() => {
    if (q.length < 3) return
    let current = true
    const timer = setTimeout(() => {
      api<Food[]>(`/api/products/search?q=${encodeURIComponent(q)}`)
        .then((foods) => current && setOnline({ query: q, foods }))
        .catch(() => current && setOnline({ query: q, foods: [] }))
    }, 450)
    return () => {
      current = false
      clearTimeout(timer)
    }
  }, [q])

  const brands = online.query === q ? online.foods.filter((f) => !local.some((l) => l.id === f.id || (l.barcode && l.barcode === f.barcode))) : []
  return { foods: [...local, ...brands.slice(0, limit)], loading: q.length >= 3 && online.query !== q }
}
