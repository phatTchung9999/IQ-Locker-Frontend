import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import SemesterStartDateField from './SemesterStartDateField';
function Field({ initial = '2026-09-08' }) {
  const [value, setValue] = useState(initial);
  return <SemesterStartDateField value={value} onChange={setValue} />;
}
async function open() {
  const trigger = screen.getByRole('button', { name: 'Choose semester start date' });
  act(() => trigger.focus()); fireEvent.click(trigger);
  await screen.findByRole('dialog', { name: 'Choose semester start date' });
  return trigger;
}
test('opens the selected month and saves a chosen day as a date-only value', async () => {
  render(<Field />); const trigger = await open();
  expect(screen.getByRole('combobox', { name: 'Month' })).toHaveValue('8');
  expect(screen.getByRole('combobox', { name: 'Year' })).toHaveValue('2026');
  expect(screen.getByRole('button', { name: 'September 8, 2026' })).toHaveAttribute('aria-pressed', 'true');
  fireEvent.click(screen.getByRole('button', { name: 'September 14, 2026' }));
  expect(screen.getByLabelText(/Semester start date/)).toHaveValue('2026-09-14');
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(trigger).toHaveFocus();
});
test('navigates across December and supports leap day through the month/year controls', async () => {
  render(<Field initial="2026-12-15" />); await open();
  fireEvent.click(screen.getByRole('button', { name: 'Next month' }));
  expect(screen.getByRole('combobox', { name: 'Year' })).toHaveValue('2027');
  expect(screen.getByRole('combobox', { name: 'Month' })).toHaveValue('0');
  fireEvent.change(screen.getByRole('combobox', { name: 'Year' }), { target: { value: '2028' } });
  fireEvent.change(screen.getByRole('combobox', { name: 'Month' }), { target: { value: '1' } });
  fireEvent.click(screen.getByRole('button', { name: 'February 29, 2028' }));
  expect(screen.getByLabelText(/Semester start date/)).toHaveValue('2028-02-29');
});
test('supports arrow-key day navigation and Escape without changing the value', async () => {
  render(<Field />); await open();
  fireEvent.keyDown(screen.getByRole('button', { name: 'September 8, 2026' }), { key: 'ArrowRight' });
  await waitFor(() => expect(screen.getByRole('button', { name: 'September 9, 2026' })).toHaveFocus());
  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(screen.getByLabelText(/Semester start date/)).toHaveValue('2026-09-08');
});
test('retains manual date entry and reports impossible calendar dates', () => {
  render(<Field />);
  const input = screen.getByLabelText(/Semester start date/);
  fireEvent.change(input, { target: { value: '2026-02-30' } }); fireEvent.blur(input);
  expect(screen.getByText('Enter a valid date as YYYY-MM-DD.')).toBeInTheDocument();
  fireEvent.change(input, { target: { value: '2026-02-28' } });
  expect(screen.queryByText('Enter a valid date as YYYY-MM-DD.')).not.toBeInTheDocument();
});
