import { router } from 'expo-router'
import { ActionSheetIOS, Alert, Platform } from 'react-native'

/** Plus in the recipe book: new recipe, import, new Mahlzeit. */
export function newMenu() {
  const options = ['Neues Rezept', 'Rezept aus Link importieren', 'Neue Mahlzeit']
  const go = (i: number) => {
    if (i === 0) router.push('/recipe/edit')
    if (i === 1) router.push('/recipe/import')
    if (i === 2) router.push('/meal/edit')
  }
  if (Platform.OS === 'ios') ActionSheetIOS.showActionSheetWithOptions({ options: [...options, 'Abbrechen'], cancelButtonIndex: 3 }, go)
  else Alert.alert('Hinzufügen', undefined, [...options.map((text, i) => ({ text, onPress: () => go(i) })), { text: 'Abbrechen', style: 'cancel' as const }])
}

