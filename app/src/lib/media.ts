import { File } from 'expo-file-system'
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator'
import * as ImagePicker from 'expo-image-picker'

/**
 * Takes or picks a photo and returns it as a base64 JPEG, or null. 1024 px is enough to recognise a dish;
 * the small print of a nutrition table needs more (width 2000).
 */
export async function photoBase64(source: 'camera' | 'library', width = 1024) {
  const permission = source === 'camera' ? await ImagePicker.requestCameraPermissionsAsync() : { granted: true }
  if (!permission.granted) return null
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.8 }
  const result = source === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options)
  if (result.canceled) return null
  const image = await ImageManipulator.manipulate(result.assets[0].uri).resize({ width }).renderAsync()
  const saved = await image.saveAsync({ base64: true, compress: 0.7, format: SaveFormat.JPEG })
  return { uri: saved.uri, base64: saved.base64 ?? '' }
}

export const fileBase64 = (uri: string) => new File(uri).base64()
