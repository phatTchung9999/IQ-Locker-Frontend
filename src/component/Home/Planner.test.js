import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { api } from '../../utils/api';
import Planner from './Planner';
jest.mock('react-router-dom', () => jest.requireActual('react-router'));
jest.mock('../../utils/api', () => ({
  api: { get: jest.fn(), patch: jest.fn(), post: jest.fn(), put: jest.fn() },
}));
const plan = {
  courses: [{ _id: 'c', name: 'Math', semester: 'Fall' }],
  settings: { zone: 'UTC', enabled: true, reviews: true, leadHours: 24, quietStart: 22, quietEnd: 7 },
  next: 'k',
  rows: [
    {
      key: 'k',
      version: 0,
      title: 'Graph proof',
      kind: 'task',
      courseId: 'c',
      date: '2030-03-01',
      end: '2030-03-01',
      history: [],
      done: false,
      action: 'open',
    },
  ],
};
beforeEach(() => {
  jest.resetAllMocks();
  api.get.mockImplementation((url) => Promise.resolve({ data: url.endsWith('/planner') ? plan : [] }));
});
test('completes work with version and refreshes the planner', async () => {
  api.patch.mockResolvedValue({});
  render(
    <MemoryRouter>
      <Planner basePath="/me" onUnauthorized={jest.fn()} />
    </MemoryRouter>,
  );
  fireEvent.click(await screen.findByRole('checkbox', { name: 'Complete Graph proof' }));
  await waitFor(() =>
    expect(api.patch).toHaveBeenCalledWith(
      '/api/v1/planner/k',
      { version: 0, done: true },
      expect.anything(),
    ),
  );
  fireEvent.click(screen.getByRole('button', { name: 'Reminder settings' }));
  fireEvent.click(screen.getByLabelText('Deadline reminders'));
  fireEvent.click(screen.getByRole('button', { name: 'Save settings' }));
  await waitFor(() =>
    expect(api.put).toHaveBeenCalledWith(
      '/api/v1/planner/settings',
      { ...plan.settings, enabled: false },
      expect.anything(),
    ),
  );
});
test('creates a real dated task in the chosen course', async () => {
  api.post.mockResolvedValue({});
  render(
    <MemoryRouter>
      <Planner basePath="/me" onUnauthorized={jest.fn()} />
    </MemoryRouter>,
  );
  fireEvent.click(await screen.findByRole('button', { name: 'Add item' }));
  const dialog = within(screen.getByRole('dialog'));
  fireEvent.change(dialog.getByLabelText(/Title/), { target: { value: 'Study' } });
  fireEvent.change(dialog.getByLabelText(/^Date/), { target: { value: '2030-02-02' } });
  fireEvent.click(dialog.getByRole('button', { name: 'Save item' }));
  expect(api.post).toHaveBeenCalledWith(
    '/api/v1/planner',
    expect.objectContaining({ courseId: 'c', title: 'Study', date: '2030-02-02' }),
    expect.anything(),
  );
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
});
