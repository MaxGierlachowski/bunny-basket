#!/usr/bin/env node
// Uploads the store listing in store/ to App Store Connect and Google Play. Nothing is submitted or published:
// App Store Connect gets texts, URLs, categories, age rating, review details and screenshots on the version that is
// being prepared; Google Play gets texts, contact details, icon, feature graphic and screenshots in one committed edit.
//
//   node tools/store-upload.mjs [ios] [android]     (both when no platform is named)
//
// Environment, as in the repository secrets:
//   ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_P8           App Store Connect team key (Admin)
//   PLAY_SERVICE_ACCOUNT_JSON                       Play publisher service account
//   REVIEW_CONTACT_PHONE                            optional, phone for App Review (not kept in the repository)
import { createHash, createPrivateKey, sign } from 'node:crypto'
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs'
import { join, dirname, basename } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const store = join(root, 'store')
const app = JSON.parse(readFileSync(join(root, 'app/app.json'), 'utf8')).expo
const config = JSON.parse(readFileSync(join(store, 'store.json'), 'utf8'))
const read = (...p) => readFileSync(join(store, ...p), 'utf8').trim()
const maybe = (...p) => (existsSync(join(store, ...p)) ? read(...p) : undefined)
const pngs = (...p) => {
  const dir = join(store, ...p)
  return existsSync(dir)
    ? readdirSync(dir)
        .filter((f) => f.endsWith('.png'))
        .sort()
        .map((f) => join(dir, f))
    : []
}
const b64url = (b) => Buffer.from(b).toString('base64url')
const problems = []

async function step(name, fn) {
  try {
    await fn()
    console.log(`✓ ${name}`)
  } catch (e) {
    problems.push(`${name}: ${e.message}`)
    console.log(`✗ ${name}: ${e.message}`)
  }
}

// ---------- App Store Connect ----------

function ascToken() {
  const header = b64url(JSON.stringify({ alg: 'ES256', kid: process.env.ASC_KEY_ID, typ: 'JWT' }))
  const now = Math.floor(Date.now() / 1000)
  const payload = b64url(JSON.stringify({ iss: process.env.ASC_ISSUER_ID, iat: now, exp: now + 1100, aud: 'appstoreconnect-v1' }))
  const key = createPrivateKey(process.env.ASC_KEY_P8.replace(/\\n/g, '\n'))
  const signature = sign('sha256', Buffer.from(`${header}.${payload}`), { key, dsaEncoding: 'ieee-p1363' })
  return `${header}.${payload}.${b64url(signature)}`
}

async function asc(method, path, body) {
  const res = await fetch(path.startsWith('http') ? path : `https://api.appstoreconnect.apple.com${path}`, {
    method,
    headers: { authorization: `Bearer ${ascToken()}`, 'content-type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  })
  const text = await res.text()
  if (!res.ok) {
    let detail = text
    try {
      detail = JSON.parse(text)
        .errors.map((e) => `${e.title}: ${e.detail}`)
        .join('; ')
    } catch {}
    throw new Error(`${method} ${path.split('?')[0]} → ${res.status} ${detail}`)
  }
  return text ? JSON.parse(text) : {}
}

async function ios() {
  const locales = config.ios.locales
  const { data: apps } = await asc('GET', `/v1/apps?filter[bundleId]=${app.ios.bundleIdentifier}`)
  if (!apps.length) throw new Error(`no App Store Connect app for ${app.ios.bundleIdentifier}`)
  const appId = apps[0].id

  // The version being prepared: the editable one, renamed to the version in app.json.
  const { data: versions } = await asc('GET', `/v1/apps/${appId}/appStoreVersions?filter[platform]=IOS&limit=50`)
  const editable = ['PREPARE_FOR_SUBMISSION', 'DEVELOPER_REJECTED', 'REJECTED', 'METADATA_REJECTED']
  let version = versions.find((v) => editable.includes(v.attributes.appVersionState ?? v.attributes.appStoreState))
  if (!version) {
    version = (
      await asc('POST', '/v1/appStoreVersions', {
        data: {
          type: 'appStoreVersions',
          attributes: { platform: 'IOS', versionString: app.version },
          relationships: { app: { data: { type: 'apps', id: appId } } },
        },
      })
    ).data
  }
  const firstVersion = versions.length <= 1
  await step(`App Store version ${app.version}`, () =>
    asc('PATCH', `/v1/appStoreVersions/${version.id}`, {
      data: { type: 'appStoreVersions', id: version.id, attributes: { versionString: app.version, copyright: read('metadata/ios/copyright.txt') } },
    }),
  )

  const { data: infos } = await asc('GET', `/v1/apps/${appId}/appInfos`)
  const info =
    infos.find((i) => (i.attributes.state ?? i.attributes.appStoreState) !== 'READY_FOR_DISTRIBUTION' && i.attributes.appStoreState !== 'READY_FOR_SALE') ??
    infos[0]

  await step('Categories', () =>
    asc('PATCH', `/v1/appInfos/${info.id}`, {
      data: {
        type: 'appInfos',
        id: info.id,
        relationships: {
          primaryCategory: { data: { type: 'appCategories', id: read('metadata/ios/primary_category.txt') } },
          secondaryCategory: { data: { type: 'appCategories', id: read('metadata/ios/secondary_category.txt') } },
        },
      },
    }),
  )

  for (const locale of locales)
    await step(`Name, subtitle, privacy policy (${locale})`, async () => {
      const { data } = await asc('GET', `/v1/appInfos/${info.id}/appInfoLocalizations`)
      const attributes = {
        name: read('metadata/ios', locale, 'name.txt'),
        subtitle: read('metadata/ios', locale, 'subtitle.txt'),
        privacyPolicyUrl: config.privacyUrl,
      }
      const existing = data.find((l) => l.attributes.locale === locale)
      if (existing) await asc('PATCH', `/v1/appInfoLocalizations/${existing.id}`, { data: { type: 'appInfoLocalizations', id: existing.id, attributes } })
      else
        await asc('POST', '/v1/appInfoLocalizations', {
          data: {
            type: 'appInfoLocalizations',
            attributes: { locale, ...attributes },
            relationships: { appInfo: { data: { type: 'appInfos', id: info.id } } },
          },
        })
    })

  await step('Age rating', async () => {
    const { data } = await asc('GET', `/v1/appInfos/${info.id}/ageRatingDeclaration`)
    const attributes = JSON.parse(read('metadata/ios/age_rating.json'))
    await asc('PATCH', `/v1/ageRatingDeclarations/${data.id}`, { data: { type: 'ageRatingDeclarations', id: data.id, attributes } })
  })

  for (const locale of locales) await iosVersionLocale(version, locale, firstVersion)

  await step('App Review details', async () => {
    const review = config.ios.review
    // No demo account: the app has a demo mode without sign-in (see the review notes).
    const attributes = {
      contactFirstName: review.firstName,
      contactLastName: review.lastName,
      contactEmail: review.email,
      notes: read('metadata/ios/review/notes.txt'),
      demoAccountRequired: false,
      ...(process.env.REVIEW_CONTACT_PHONE ? { contactPhone: process.env.REVIEW_CONTACT_PHONE } : {}),
    }
    let existing
    try {
      existing = (await asc('GET', `/v1/appStoreVersions/${version.id}/appStoreReviewDetail`)).data
    } catch {}
    if (existing) await asc('PATCH', `/v1/appStoreReviewDetails/${existing.id}`, { data: { type: 'appStoreReviewDetails', id: existing.id, attributes } })
    else
      await asc('POST', '/v1/appStoreReviewDetails', {
        data: { type: 'appStoreReviewDetails', attributes, relationships: { appStoreVersion: { data: { type: 'appStoreVersions', id: version.id } } } },
      })
  })
}

/** Texts, URLs and screenshots of one language of the version being prepared. */
async function iosVersionLocale(version, locale, firstVersion) {
  let localization
  await step(`Description, keywords, URLs (${locale})`, async () => {
    const { data } = await asc('GET', `/v1/appStoreVersions/${version.id}/appStoreVersionLocalizations`)
    const attributes = {
      description: read('metadata/ios', locale, 'description.txt'),
      keywords: read('metadata/ios', locale, 'keywords.txt'),
      promotionalText: read('metadata/ios', locale, 'promotional_text.txt'),
      supportUrl: config.supportUrl,
      marketingUrl: config.marketingUrl,
      // "What's new" can only be set from the second version on.
      ...(firstVersion ? {} : { whatsNew: read('metadata/ios', locale, 'release_notes.txt') }),
    }
    localization = data.find((l) => l.attributes.locale === locale)
    if (localization)
      await asc('PATCH', `/v1/appStoreVersionLocalizations/${localization.id}`, {
        data: { type: 'appStoreVersionLocalizations', id: localization.id, attributes },
      })
    else
      localization = (
        await asc('POST', '/v1/appStoreVersionLocalizations', {
          data: {
            type: 'appStoreVersionLocalizations',
            attributes: { locale, ...attributes },
            relationships: { appStoreVersion: { data: { type: 'appStoreVersions', id: version.id } } },
          },
        })
      ).data
  })

  const shots = pngs('screenshots/ios', locale)
  if (localization && shots.length)
    await step(`${shots.length} iPhone screenshots (${locale})`, async () => {
      const type = config.ios.screenshotDisplayType
      const { data: sets } = await asc('GET', `/v1/appStoreVersionLocalizations/${localization.id}/appScreenshotSets`)
      let set = sets.find((s) => s.attributes.screenshotDisplayType === type)
      if (!set)
        set = (
          await asc('POST', '/v1/appScreenshotSets', {
            data: {
              type: 'appScreenshotSets',
              attributes: { screenshotDisplayType: type },
              relationships: { appStoreVersionLocalization: { data: { type: 'appStoreVersionLocalizations', id: localization.id } } },
            },
          })
        ).data
      const { data: old } = await asc('GET', `/v1/appScreenshotSets/${set.id}/appScreenshots`)
      for (const s of old) await asc('DELETE', `/v1/appScreenshots/${s.id}`)
      for (const file of shots) {
        const bytes = readFileSync(file)
        const { data: shot } = await asc('POST', '/v1/appScreenshots', {
          data: {
            type: 'appScreenshots',
            attributes: { fileName: basename(file), fileSize: bytes.length },
            relationships: { appScreenshotSet: { data: { type: 'appScreenshotSets', id: set.id } } },
          },
        })
        for (const op of shot.attributes.uploadOperations) {
          const headers = Object.fromEntries(op.requestHeaders.map((h) => [h.name, h.value]))
          const res = await fetch(op.url, { method: op.method, headers, body: bytes.subarray(op.offset, op.offset + op.length) })
          if (!res.ok) throw new Error(`upload of ${basename(file)} → ${res.status}`)
        }
        await asc('PATCH', `/v1/appScreenshots/${shot.id}`, {
          data: { type: 'appScreenshots', id: shot.id, attributes: { uploaded: true, sourceFileChecksum: createHash('md5').update(bytes).digest('hex') } },
        })
      }
    })
}

// ---------- Google Play ----------

async function playToken() {
  const sa = JSON.parse(process.env.PLAY_SERVICE_ACCOUNT_JSON)
  const now = Math.floor(Date.now() / 1000)
  const header = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))
  const payload = b64url(
    JSON.stringify({
      iss: sa.client_email,
      scope: 'https://www.googleapis.com/auth/androidpublisher',
      aud: 'https://oauth2.googleapis.com/token',
      iat: now,
      exp: now + 3600,
    }),
  )
  const signature = sign('sha256', Buffer.from(`${header}.${payload}`), sa.private_key)
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${header}.${payload}.${b64url(signature)}` }),
  })
  if (!res.ok) throw new Error(`Google sign-in → ${res.status} ${await res.text()}`)
  return (await res.json()).access_token
}

async function android() {
  const token = await playToken()
  const pkg = app.android.package
  const locales = config.android.locales
  const base = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${pkg}/edits`
  const play = async (method, url, body, type = 'application/json') => {
    const res = await fetch(url, {
      method,
      headers: { authorization: `Bearer ${token}`, 'content-type': type },
      body: type === 'application/json' && body ? JSON.stringify(body) : body,
    })
    const text = await res.text()
    if (!res.ok) throw new Error(`${method} ${url.replace(/.*\/edits/, 'edits')} → ${res.status} ${text.slice(0, 400)}`)
    return text ? JSON.parse(text) : {}
  }
  const { id } = await play('POST', base, {})
  const edit = `${base}/${id}`

  for (const locale of locales)
    await step(`Play store listing texts (${locale})`, () =>
      play('PUT', `${edit}/listings/${locale}`, {
        language: locale,
        title: read('metadata/android', locale, 'title.txt'),
        shortDescription: read('metadata/android', locale, 'short_description.txt'),
        fullDescription: read('metadata/android', locale, 'full_description.txt'),
      }),
    )
  await step('Play contact details', () =>
    play('PATCH', `${edit}/details`, { defaultLanguage: locales[0], contactEmail: config.android.contactEmail, contactWebsite: config.marketingUrl }),
  )

  for (const locale of locales) {
    const upload = `https://androidpublisher.googleapis.com/upload/androidpublisher/v3/applications/${pkg}/edits/${id}/listings/${locale}`
    // A graphic of the language (graphics/<locale>/…) wins over the shared one.
    const graphic = (name) => [join(store, 'graphics', locale, name), join(store, 'graphics', name)].find((f) => existsSync(f))
    const images = { icon: [graphic('icon-512.png')], featureGraphic: [graphic('feature-graphic.png')], phoneScreenshots: pngs('screenshots/android', locale) }
    for (const [type, files] of Object.entries(images)) {
      if (!files.length || !files.every((f) => f && existsSync(f) && statSync(f).size)) continue
      await step(`Play ${type} (${locale}, ${files.length})`, async () => {
        await play('DELETE', `${edit}/listings/${locale}/${type}`)
        for (const f of files) await play('POST', `${upload}/${type}?uploadType=media`, readFileSync(f), 'image/png')
      })
    }
  }

  await step('Play edit commit', () => play('POST', `${edit}:commit`))
}

const want = process.argv.slice(2)
if (!want.length || want.includes('ios')) await step('App Store Connect', ios)
if (!want.length || want.includes('android')) await step('Google Play', android)
if (problems.length) {
  console.log(`\n${problems.length} step(s) failed:\n- ${problems.join('\n- ')}`)
  process.exit(1)
}
