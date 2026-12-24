import { createJSONStorage } from 'zustand/middleware'

export const keyValue = {
  getItem: (key: string) => localStorage.getItem(key),
  setItem: (key: string, value: string) => localStorage.setItem(key, value),
}
export const storage = createJSONStorage(() => localStorage)
