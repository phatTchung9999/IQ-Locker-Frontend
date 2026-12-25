import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import InitialSetup from './InitialSetup';
import { api } from '../../utils/api';
jest.mock('../../utils/api', () => ({ api: { get: jest.fn(), put: jest.fn() } }));
const user = { graduationYear: 2028, fullname: 'Demo Student', email: 'demo@example.test', school: 'Example University', major: 'Computer Science' };
beforeEach(() => { jest.clearAllMocks(); localStorage.setItem('token', 'test-token'); api.get.mockResolvedValue({ data: [] }); });
test('replays celebration without submitting setup or losing button focus', async () => {
  render(<InitialSetup user={user} onComplete={jest.fn()} onLogout={jest.fn()} />);
  const button = screen.getByRole('button', { name: 'Replay celebration' });
  expect(button).toHaveAttribute('type', 'button');
  act(() => button.focus());
  const icon = screen.getByTestId('celebration-burst');
  fireEvent.click(button);
  expect(screen.getByTestId('celebration-burst')).not.toBe(icon);
  expect(button).toHaveFocus();
  expect(screen.getByRole('heading', { name: 'Welcome to IQLocker' })).toBeInTheDocument();
  expect(api.put).not.toHaveBeenCalled();
  await waitFor(() => expect(screen.getByRole('button', { name: 'Get started' })).toBeEnabled());
});
async function start(props = {}) {
  render(<InitialSetup user={user} onComplete={jest.fn()} onLogout={jest.fn()} {...props} />);
  await waitFor(() => expect(screen.getByRole('button', { name: 'Get started' })).toBeEnabled());
  fireEvent.click(screen.getByRole('button', { name: 'Get started' }));
}
test('guides the student through greeting, prefilled information and semester, preserving Back input', async () => {
  const complete = jest.fn();
  api.put.mockResolvedValue({ data: { ...user, setupCompleted: true, setupSemester: 'Fall 2026' } });
  await start({ onComplete: complete });
  expect(screen.getByLabelText(/School/)).toHaveValue(user.school);
  fireEvent.change(screen.getByLabelText(/Major/), { target: { value: 'Mathematics' } });
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
  fireEvent.change(screen.getByLabelText(/Semester name/), { target: { value: 'Fall 2026' } });
  fireEvent.change(screen.getByLabelText(/Semester start date/), { target: { value: '2026-09-08' } });
  fireEvent.click(screen.getByRole('button', { name: 'Back' }));
  expect(screen.getByLabelText(/Major/)).toHaveValue('Mathematics');
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
  expect(screen.getByLabelText(/Semester start date/)).toHaveValue('2026-09-08');
  fireEvent.click(screen.getByRole('button', { name: 'Enter my workspace' }));
  await waitFor(() => expect(complete).toHaveBeenCalledWith(expect.objectContaining({ setupCompleted: true })));
  expect(api.put).toHaveBeenCalledWith('/api/v1/user/setup', { school: user.school, major: 'Mathematics', graduationYear: 2028, semester: 'Fall 2026', startDate: '2026-09-08' }, expect.objectContaining({ headers: { Authorization: 'Bearer test-token' } }));
});
test('prefills an existing semester and keeps the card open after a failed save', async () => {
  api.get.mockResolvedValue({ data: [{ name: 'Fall 2026', startDate: '2026-09-08' }] });
  api.put.mockRejectedValue(new Error('offline'));
  const complete = jest.fn();
  await start({ onComplete: complete });
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
  expect(screen.getByLabelText(/Semester name/)).toHaveValue('Fall 2026');
  fireEvent.click(screen.getByRole('button', { name: 'Enter my workspace' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('couldn’t save');
  expect(complete).not.toHaveBeenCalled();
  expect(screen.getByRole('button', { name: 'Enter my workspace' })).toBeEnabled();
});
test('offers a retry instead of overwriting settings when loading fails', async () => {
  api.get.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({ data: [] });
  render(<InitialSetup user={user} onComplete={jest.fn()} onLogout={jest.fn()} />);
  fireEvent.click(await screen.findByRole('button', { name: 'Retry' }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Get started' })).toBeEnabled());
});

test('requires graduation year and a declared major before advancing', async () => {
  await start({ user: { ...user, graduationYear: null } });
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
  expect(screen.getByRole('heading', { name: 'About you' })).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText(/Expected graduation year/), { target: { value: '2028' } });
  fireEvent.change(screen.getByLabelText(/Major/), { target: { value: 'Undecided' } });
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('expected graduation year');
  expect(api.put).not.toHaveBeenCalled();
});
test('searches and selects school/major suggestions while preserving graduation year on Back', async () => {
  await start();
  const school = screen.getByRole('combobox', { name: /School/ });
  fireEvent.change(school, { target: { value: 'Wentworth' } });
  fireEvent.click(await screen.findByRole('option', { name: /Wentworth Institute of Technology Boston, MA/ }));
  expect(school).toHaveValue('Wentworth Institute of Technology');
  const major = screen.getByRole('combobox', { name: /Major/ });
  fireEvent.change(major, { target: { value: 'Computer Sci' } });
  fireEvent.click(await screen.findByRole('option', { name: 'Computer Science', exact: true }));
  fireEvent.change(screen.getByLabelText(/Expected graduation year/), { target: { value: '2029' } });
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
  await screen.findByRole('heading', { name: 'Your current semester' });
  fireEvent.click(screen.getByRole('button', { name: 'Back', exact: true }));
  expect(screen.getByLabelText(/Expected graduation year/)).toHaveValue(2029);
  expect(screen.getByRole('combobox', { name: /Major/ })).toHaveValue('Computer Science');
});


test('keeps start-date guidance behind the info button and closes it with Escape', async () => {
  await start();
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
  expect(screen.getByRole('heading', { name: 'Your current semester' })).toBeInTheDocument();
  expect(screen.queryByText(/Use the first day of your semester/)).not.toBeInTheDocument();
  const help = screen.getByRole('button', { name: 'About semester start date' });
  expect(help).toHaveAttribute('type', 'button');
  act(() => help.focus());
  fireEvent.click(help);
  const note = await screen.findByRole('dialog', { name: 'Semester start date help' });
  expect(note).toHaveTextContent('Week 1 runs Monday–Sunday');
  fireEvent.keyDown(note, { key: 'Escape' });
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(help).toHaveFocus();
  expect(api.put).not.toHaveBeenCalled();
});
