import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import MaterialsWorkspace from './MaterialsWorkspace';
import { api } from '../../utils/api';
jest.mock('react-router-dom', () => jest.requireActual('react-router'));
jest.mock('../../utils/api', () => ({ api: { get: jest.fn(), post: jest.fn(), delete: jest.fn() } }));
const list = { data: { materials: [], nextCursor: null, organizationEnabled: true, processingEnabled: true } };
beforeEach(() => jest.resetAllMocks());
test('guides students to create a course before uploading', async () => {
  api.get.mockImplementation(url => Promise.resolve(url === '/api/v1/courses' ? { data: [] } : list));
  render(<MemoryRouter><MaterialsWorkspace basePath="/p_chung" /></MemoryRouter>);
  expect(await screen.findByRole('link', { name: 'Go to courses' })).toHaveAttribute('href', '/p_chung/courses');
  expect(screen.queryByRole('button', { name: /Drop your materials/ })).not.toBeInTheDocument();
});
test('uploads multiple files independently and reports a partial failure', async () => {
  api.get.mockImplementation(url => Promise.resolve(url === '/api/v1/courses' ? { data: [{ id: 'course', name: 'Discrete Math' }] } : list));
  api.post.mockResolvedValueOnce({ data: {} }).mockRejectedValueOnce({ response: { status: 400, data: { message: 'Not a readable PDF' } } });
  render(<MemoryRouter><MaterialsWorkspace basePath="/p_chung" /></MemoryRouter>);
  await screen.findByRole('button', { name: /Drop your materials/ });
  await waitFor(() => expect(screen.getByRole('button', { name: /Drop your materials/ })).toBeEnabled());
  fireEvent.change(screen.getByLabelText('Upload materials'), { target: { files: [new File(['notes'], 'notes.txt'), new File(['bad'], 'bad.pdf')] } });
  expect(await screen.findByText('1 document uploaded.')).toBeInTheDocument();
  expect(screen.getByText('bad.pdf: Not a readable PDF')).toBeInTheDocument();
  expect(api.post).toHaveBeenCalledTimes(2);
  expect(api.post.mock.calls.every(([url]) => url === '/api/v1/materials')).toBe(true);
});
