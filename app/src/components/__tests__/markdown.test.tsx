import { fireEvent, render, screen } from '@testing-library/react-native'
import { Linking } from 'react-native'
import { useDialog } from '@/lib/dialog'
import { Markdown } from '../Markdown'

test('Buddy replies render lists, headings and bold text without the markup', async () => {
  await render(<Markdown text={'## Vorschlag\n\nHeute **Linsencurry**:\n- 200 g Linsen\n1. Zwiebel schneiden'} />)
  expect(screen.getByText('Vorschlag')).toBeTruthy()
  expect(screen.getByText('Linsencurry')).toBeTruthy()
  expect(screen.getByText('200 g Linsen')).toBeTruthy()
  expect(screen.getByText('1.')).toBeTruthy()
  expect(screen.queryByText(/\*\*/)).toBeNull()
})

test('links show the site they really go to and open only after the address was shown', async () => {
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined)
  await render(<Markdown text={'Rezept bei [Chefkoch](https://evil.example/r?d=topfen) oder https://www.billa.at/milch.'} />)
  expect(screen.getByText(' (evil.example)')).toBeTruthy()
  expect(screen.getAllByRole('link')[1]).toHaveTextContent('www.billa.at')
  fireEvent.press(screen.getAllByRole('link')[0])
  expect(open).not.toHaveBeenCalled()
  const shown = useDialog.getState().dialog!
  expect(shown.message).toBe('https://evil.example/r?d=topfen')
  shown.buttons.find((b) => b.style !== 'cancel')!.onPress!()
  expect(open).toHaveBeenCalledWith('https://evil.example/r?d=topfen')
})
