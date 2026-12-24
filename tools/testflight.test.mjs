import assert from 'node:assert/strict'
import { test } from 'node:test'
import { newest, progress, rows } from './testflight.mjs'

const build = (number, processing = 'VALID', testing = 'IN_BETA_TESTING', expired = false) => ({ version: '1.0.0', build: number, processing, testing, expired })

test('reads version and tester state from the linked records', () => {
  const answer = {
    data: [
      {
        id: 'a',
        attributes: { version: '6', processingState: 'VALID', expired: false },
        relationships: { preReleaseVersion: { data: { type: 'preReleaseVersions', id: 'v' } }, buildBetaDetail: { data: { type: 'buildBetaDetails', id: 'a' } } },
      },
    ],
    included: [
      { type: 'preReleaseVersions', id: 'v', attributes: { version: '1.0.0' } },
      { type: 'buildBetaDetails', id: 'a', attributes: { internalBuildState: 'IN_BETA_TESTING' } },
    ],
  }
  assert.deepEqual(rows(answer), [build(6)])
})

test('newest build that testers can install', () => {
  assert.deepEqual(newest([build(9), build(10), build(11, 'PROCESSING', 'PROCESSING'), build(12, 'VALID', 'READY_FOR_BETA_TESTING'), build(13, 'VALID', 'EXPIRED', true)]), {
    version: '1.0.0',
    build: 10,
  })
  assert.equal(newest([]), undefined)
})

test('progress of one build', () => {
  assert.equal(progress([build(5)], 6), 'waiting')
  assert.equal(progress([build(6, 'PROCESSING', 'PROCESSING')], 6), 'waiting')
  assert.equal(progress([build(6)], 6), 'ready')
  assert.equal(progress([build(6, 'INVALID')], 6), 'failed')
})
