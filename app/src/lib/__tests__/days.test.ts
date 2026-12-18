import { addDays, longDate, slotNow } from '../days'

test('days', () => {
  expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
  expect(longDate('2026-12-18')).toBe('Freitag, 18. Dezember')
  expect(slotNow(8)).toBe('fruehstueck')
  expect(slotNow(19)).toBe('abend')
})
