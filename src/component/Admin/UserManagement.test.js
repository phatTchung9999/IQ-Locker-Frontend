import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import UserManagement from './UserManagement';
import { api } from '../../utils/api';
jest.mock('../../utils/api', () => ({ api: { get: jest.fn(), patch: jest.fn() } }));
const user = { fullname: 'Demo Admin', email: 'admin@example.test', role: 'admin' };
const own = { id: '000000000000000000000001', ...user };
const student = { id: '000000000000000000000002', fullname: 'Demo Student', email: 'student@example.test', role: 'user' };
const response = { users: [own, student], total: 2, page: 1, limit: 20 };
let logout, update;
beforeEach(() => { jest.resetAllMocks(); localStorage.setItem('token', 'test-token'); logout = jest.fn(); update = jest.fn(); api.get.mockResolvedValue({ data: response }); });
const open = (account = user) => render(<UserManagement user={account} onUnauthorized={logout} onUserUpdate={update} />);
test('lists users, protects the current account and confirms promotion before saving', async () => {
  api.patch.mockResolvedValue({ data: { ...student, role: 'admin' } });
  open();
  await screen.findByRole('table', { name: 'Users' });
  expect(screen.getByText('Current account')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: `Change role for ${own.email}` })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: `Change role for ${student.email}` }));
  expect(await screen.findByRole('dialog', { name: 'Change role to Admin?' })).toHaveTextContent('manage users and change their roles');
  expect(api.patch).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Confirm change' }));
  await screen.findByText('Demo Student is now an admin.');
  expect(api.patch).toHaveBeenCalledWith(`/api/v1/admin/users/${student.id}/role`, { role: 'admin' }, expect.objectContaining({ headers: { Authorization: 'Bearer test-token' } }));
});
test('does not fetch users for a non-admin account', () => {
  open({ ...user, role: 'user' });
  expect(screen.getByText('Administrator access is required.')).toBeInTheDocument();
  expect(api.get).not.toHaveBeenCalled();
});
test('debounces search and resets pagination for a new query', async () => {
  api.get.mockResolvedValue({ data: { ...response, total: 42 } });
  open(); await screen.findByRole('table');
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  await waitFor(() => expect(api.get).toHaveBeenLastCalledWith('/api/v1/admin/users', expect.objectContaining({ params: { search: '', page: 2, limit: 20 } })));
  fireEvent.change(screen.getByLabelText('Search users'), { target: { value: 'student' } });
  await waitFor(() => expect(api.get).toHaveBeenLastCalledWith('/api/v1/admin/users', expect.objectContaining({ params: { search: 'student', page: 1, limit: 20 } })));
});
test('refreshes the current profile after access is revoked', async () => {
  api.get.mockImplementation(url => url === '/api/v1/admin/users' ? Promise.reject({ response: { status: 403 } }) : Promise.resolve({ data: { ...user, role: 'user' } }));
  open(); await screen.findByText('Administrator access is required.');
  await waitFor(() => expect(update).toHaveBeenCalledWith(expect.objectContaining({ role: 'user' })));
});
test('keeps the role confirmation open on failure without showing success', async () => {
  api.patch.mockRejectedValue({ response: { status: 409, data: { message: 'Account changed. Please retry.' } } });
  open(); await screen.findByRole('table');
  fireEvent.click(screen.getByRole('button', { name: `Change role for ${student.email}` }));
  fireEvent.click(await screen.findByRole('button', { name: 'Confirm change' }));
  await screen.findByText('Account changed. Please retry.');
  expect(screen.getByRole('dialog')).toBeInTheDocument();
  expect(screen.queryByText('Demo Student is now an admin.')).not.toBeInTheDocument();
});
test('returns expired sessions to sign-in', async () => {
  api.get.mockRejectedValue({ response: { status: 401 } });
  open(); await waitFor(() => expect(logout).toHaveBeenCalled());
});
