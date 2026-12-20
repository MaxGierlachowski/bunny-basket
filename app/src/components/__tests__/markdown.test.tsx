import { render, screen } from '@testing-library/react-native'
import { Markdown } from '../Markdown'

test('Buddy replies render lists, headings and bold text without the markup', async () => {
  await render(<Markdown text={'## Vorschlag\n\nHeute **Linsencurry**:\n- 200 g Linsen\n1. Zwiebel schneiden'} />)
  expect(screen.getByText('Vorschlag')).toBeTruthy()
  expect(screen.getByText('Linsencurry')).toBeTruthy()
  expect(screen.getByText('200 g Linsen')).toBeTruthy()
  expect(screen.getByText('1.')).toBeTruthy()
  expect(screen.queryByText(/\*\*/)).toBeNull()
})
