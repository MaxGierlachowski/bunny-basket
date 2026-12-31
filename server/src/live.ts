import { AsyncLocalStorage } from 'node:async_hooks'

/**
 * Work that runs on its own for a person (Buddy's answers and summaries) can outlive the account: the person deletes
 * it while the work waits for a provider or a web page. Such work runs inside `whileLive`; from the moment the account
 * is gone every write and every attempt to create the user again (ensureUser) throws Gone, wherever it happens.
 */

export class Gone extends Error {
  constructor() {
    super('The account was deleted')
  }
}

const live = new AsyncLocalStorage<() => boolean>()

export const whileLive = <T>(isLive: () => boolean, fn: () => T) => live.run(isLive, fn)

/** Throws when the work this runs in belongs to an account that is gone. Outside such work it does nothing. */
export function assertLive() {
  const isLive = live.getStore()
  if (isLive && !isLive()) throw new Gone()
}
