import { randomBytes } from 'node:crypto'
import type { Recipe } from '../../shared/types.ts'
import type { Db } from './db.ts'
import { fetchPublic, readLimited, type Net } from './net.ts'

/**
 * Recipe pictures set by AI agents (MCP). Stored in the database in DATA_DIR and served at /images/<name> without login:
 * the name is 32 random characters, so only who knows the recipe knows the address (expo-image sends no headers).
 * An image belongs to one recipe and is deleted when the recipe gets another picture, is deleted, or the household goes.
 */

export const MAX_IMAGE_BYTES = 4 * 1024 * 1024
/** All stored pictures of one household together, so one account cannot fill the disk. */
export const HOUSEHOLD_IMAGE_BYTES = 200 * 1024 * 1024
export const IMAGE_TYPES = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' } as const
export type ImageType = keyof typeof IMAGE_TYPES
export const IMAGE_NAME = /^([A-Za-z0-9_-]{32})\.(jpg|png|webp)$/

export class ImageError extends Error {}

/** The type from the first bytes, never from a name or header someone sent. */
export function imageType(bytes: Uint8Array): ImageType | null {
  const ascii = (from: number, to: number) => Buffer.from(bytes.subarray(from, to)).toString('latin1')
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'jpg'
  if (ascii(0, 8) === '\x89PNG\r\n\x1a\n') return 'png'
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return 'webp'
  return null
}

/** Drops Exif and XMP (APP1) and comments from a JPEG: phone photos carry the place they were taken. */
export function stripJpegMetadata(bytes: Buffer) {
  const parts: Buffer[] = [bytes.subarray(0, 2)]
  let i = 2
  while (i + 4 <= bytes.length && bytes[i] === 0xff) {
    const marker = bytes[i + 1]
    if (marker === 0xda) break // start of scan: the picture itself follows
    const end = i + 2 + bytes.readUInt16BE(i + 2)
    if (marker !== 0xe1 && marker !== 0xfe) parts.push(bytes.subarray(i, end))
    i = end
  }
  parts.push(bytes.subarray(i))
  return Buffer.concat(parts)
}

function checked(bytes: Buffer) {
  if (bytes.length > MAX_IMAGE_BYTES) throw new ImageError(`Image is larger than ${MAX_IMAGE_BYTES / 1024 / 1024} MB`)
  const type = imageType(bytes)
  if (!type) throw new ImageError('Not a JPEG, PNG or WebP image')
  return { type, bytes: type === 'jpg' ? stripJpegMetadata(bytes) : bytes }
}

/** Base64, with or without a data: prefix. */
export function imageFromBase64(data: string) {
  const base64 = data.replace(/^data:[\w/+.-]+;base64,/, '').replace(/\s+/g, '')
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(base64)) throw new ImageError('Image data is not base64')
  if ((base64.length * 3) / 4 > MAX_IMAGE_BYTES + 3) throw new ImageError(`Image is larger than ${MAX_IMAGE_BYTES / 1024 / 1024} MB`)
  return checked(Buffer.from(base64, 'base64'))
}

/** Downloads a public https image. Every redirect hop is checked against private addresses. */
export async function imageFromUrl(link: string, net?: Net) {
  const { res } = await fetchPublic(link, { 'User-Agent': 'bunny-basket/1.0', Accept: 'image/jpeg,image/png,image/webp' }, net)
  if (!res.ok) throw new ImageError(`The image address answered ${res.status}`)
  const bytes = await readLimited(res, MAX_IMAGE_BYTES)
  if (!bytes) throw new ImageError(`Image is larger than ${MAX_IMAGE_BYTES / 1024 / 1024} MB`)
  return checked(bytes)
}

/** Stores the picture for a recipe and returns its public address. */
export function saveImage(db: Db, householdId: string, recipeId: string, image: { type: ImageType; bytes: Buffer }, publicUrl: string) {
  // The recipe's current picture goes when the new one is set, so it does not count
  const { used } = db.prepare('SELECT coalesce(sum(size), 0) AS used FROM images WHERE household_id = ? AND recipe_id != ?').get(householdId, recipeId) as { used: number }
  if (used + image.bytes.length > HOUSEHOLD_IMAGE_BYTES) {
    throw new ImageError(`The household's stored pictures are full (${HOUSEHOLD_IMAGE_BYTES / 1024 / 1024} MB together). Remove pictures from other recipes with remove_recipe_image first`)
  }
  const id = randomBytes(24).toString('base64url')
  db.prepare('INSERT INTO images (id, household_id, recipe_id, type, data, size, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(id, householdId, recipeId, image.type, image.bytes, image.bytes.length, new Date().toISOString())
  return `${publicUrl}/images/${id}.${image.type}`
}

export function readImage(db: Db, name: string) {
  const [, id, type] = IMAGE_NAME.exec(name) ?? []
  if (!id) return null
  const row = db.prepare('SELECT data FROM images WHERE id = ? AND type = ?').get(id, type) as { data: Uint8Array } | undefined
  return row ? { bytes: row.data, contentType: IMAGE_TYPES[type as ImageType] } : null
}

/** Deletes the stored pictures of these recipes that the recipe does not show anymore (replaced, removed, recipe deleted). */
export function sweepImages(db: Db, householdId: string, recipeIds: string[]) {
  const images = db.prepare('SELECT id, type FROM images WHERE household_id = ? AND recipe_id = ?')
  const recipe = db.prepare("SELECT data FROM records WHERE scope = ? AND kind = 'recipe' AND id = ? AND deleted = 0")
  const drop = db.prepare('DELETE FROM images WHERE id = ?')
  for (const recipeId of new Set(recipeIds)) {
    const found = recipe.get(householdId, recipeId) as { data: string } | undefined
    const shown = found ? (JSON.parse(found.data) as Recipe).image : undefined
    for (const { id, type } of images.all(householdId, recipeId) as { id: string; type: string }[]) {
      if (!shown?.endsWith(`/images/${id}.${type}`)) drop.run(id)
    }
  }
}
