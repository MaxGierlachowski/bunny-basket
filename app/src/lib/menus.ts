import { router } from 'expo-router'
import { dialog } from './dialog'
import { t } from '@/lib/i18n'

/** Plus in the recipe book: discover, import, new recipe, new Mahlzeit. */
export function newMenu() {
  dialog(t('Hinzufügen'), undefined, [
    { text: t('Rezepte entdecken'), onPress: () => router.navigate({ pathname: '/rezepte', params: { tab: 'entdecken' } }) },
    { text: t('Rezept aus Link importieren'), onPress: () => router.push('/recipe/import') },
    { text: t('Eigenes Rezept'), onPress: () => router.push('/recipe/edit') },
    { text: t('Neue Mahlzeit'), onPress: () => router.push('/meal/edit') },
    { text: t('Abbrechen'), style: 'cancel' },
  ])
}
