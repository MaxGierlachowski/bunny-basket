#!/usr/bin/env node
// The newest TestFlight build, for the update prompt in the app (docs/updates.md). Only reads from App Store Connect.
//
//   node tools/testflight.mjs latest        prints { version, build } of the newest build the internal testers can install
//   node tools/testflight.mjs wait <build>  waits until Apple has processed the build and testers can install it
//
// Environment: ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_P8 (App Store Connect team key).
import { setTimeout as sleep } from 'node:timers/promises'
import { asc } from './asc.mjs'

const APP = '6850352480'
const WAIT_MINUTES = 60

/** Processed, not expired and released to the internal testers. */
const testable = (b) => b.processing === 'VALID' && !b.expired && b.testing === 'IN_BETA_TESTING'

/** The builds of an App Store Connect answer as flat rows. */
export function rows({ data, included = [] }) {
  const linked = (build, name) => {
    const ref = build.relationships?.[name]?.data
    return included.find((i) => ref && i.type === ref.type && i.id === ref.id)?.attributes ?? {}
  }
  return data.map((b) => ({
    version: linked(b, 'preReleaseVersion').version,
    build: Number(b.attributes.version),
    processing: b.attributes.processingState,
    expired: b.attributes.expired,
    testing: linked(b, 'buildBetaDetail').internalBuildState,
  }))
}

/** The highest build number testers can install, or undefined. */
export function newest(builds) {
  const best = builds.filter(testable).sort((a, b) => b.build - a.build)[0]
  return best && { version: best.version, build: best.build }
}

/** 'ready', 'failed' or 'waiting' for one build number. */
export function progress(builds, number) {
  const build = builds.find((b) => b.build === number)
  if (['FAILED', 'INVALID'].includes(build?.processing)) return 'failed'
  return build && testable(build) ? 'ready' : 'waiting'
}

const load = async () =>
  rows(await asc('GET', `/v1/builds?filter[app]=${APP}&filter[preReleaseVersion.platform]=IOS&sort=-uploadedDate&limit=20&include=preReleaseVersion,buildBetaDetail`))

async function wait(number) {
  const until = Date.now() + WAIT_MINUTES * 60_000
  while (Date.now() < until) {
    // A short outage of the API must not end the wait.
    const state = await load().then(
      (builds) => progress(builds, number),
      (e) => e.message,
    )
    console.log(`Build ${number}: ${state}`)
    if (state === 'ready') return
    if (state === 'failed') throw new Error(`Apple rejected build ${number} while processing it`)
    await sleep(60_000)
  }
  console.log(`::warning::Build ${number} is not available to the internal testers yet. Start the Website workflow by hand once it is.`)
}

if (import.meta.main) {
  const [command, number] = process.argv.slice(2)
  if (command === 'wait' && Number(number)) await wait(Number(number))
  else if (command === 'latest') {
    const build = newest(await load())
    if (!build) throw new Error('no build is available to the internal testers')
    console.log(JSON.stringify(build))
  } else throw new Error('usage: testflight.mjs latest | wait <build>')
}
