import { router } from 'expo-router'
import { dialog } from './dialog'

/** Plus in the recipe book: discover, import, new recipe, new Mahlzeit. */
export function newMenu() {
  dialog('Hinzufügen', undefined, [
    { text: 'Rezepte entdecken', onPress: () => router.navigate({ pathname: '/rezepte', params: { tab: 'entdecken' } }) },
    { text: 'Rezept aus Link importieren', onPress: () => router.push('/recipe/import') },
    { text: 'Eigenes Rezept', onPress: () => router.push('/recipe/edit') },
    { text: 'Neue Mahlzeit', onPress: () => router.push('/meal/edit') },
    { text: 'Abbrechen', style: 'cancel' },
  ])
}
