type Persisted = { persist: { hasHydrated: () => boolean; onFinishHydration: (listener: () => void) => () => void } }
/** Resolves once a persisted store has loaded its data from this phone. */
export const hydrated = (store: Persisted) =>
  new Promise<void>((done) => {
    if (store.persist.hasHydrated()) return done()
    const stop = store.persist.onFinishHydration(() => {
      stop()
      done()
    })
  })
