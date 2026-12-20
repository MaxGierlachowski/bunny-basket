import { fireEvent, render, screen } from '@testing-library/react-native'
import { Stepper } from '../ui'

jest.mock('lucide-react-native', () => ({ ChevronLeft: () => null, Minus: () => null, Plus: () => null, Search: () => null, X: () => null }))
jest.mock('expo-router', () => ({ router: { back: jest.fn() } }))
jest.mock('@/theme/colors', () => ({ useThemeColors: () => ({ ink: '#000', ink3: '#999' }) }))

test('the amount can be typed exactly and stepped by one gram', async () => {
  const onChange = jest.fn()
  await render(<Stepper value={100} onChange={onChange} min={1} max={5000} unit="g" />)
  fireEvent.changeText(screen.getByLabelText('Menge in g'), '137')
  expect(onChange).toHaveBeenLastCalledWith(137)
  fireEvent.press(screen.getByLabelText('Mehr'))
  expect(onChange).toHaveBeenLastCalledWith(101)
  fireEvent.changeText(screen.getByLabelText('Menge in g'), '99999')
  expect(onChange).toHaveBeenLastCalledWith(5000)
})
