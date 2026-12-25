import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import OrganizationReview from './OrganizationReview';
import { api } from '../../utils/api';
jest.mock('../../utils/api', () => ({ api: { get: jest.fn(), post: jest.fn() } }));
const material = { id: 'doc', title: 'random', originalFilename: 'random.pdf', course: null };
const courses = [{ id: 'course', name: 'Discrete Math' }];
const source = { chunk: 'chunk', start: 0, end: 22, quote: 'Discrete Math Syllabus' };
const result = type => ({ id: 'job', extractionId: 'snapshot', state: 'ready', suggestion: {
  documentType: { value: type, sources: type === 'unsure' ? [] : [source] },
  title: { value: 'Discrete Math Syllabus', sources: [source] },
  course: { value: 'course', sources: [source] }, flags: [],
} });
beforeEach(() => { jest.resetAllMocks(); localStorage.setItem('token', 'test'); });

test('waits for confirmation and sends the edited title with the reviewed snapshot', async () => {
  api.get.mockResolvedValueOnce({ data: { state: 'ready', extractionId: 'snapshot' } }).mockResolvedValueOnce({ data: result('syllabus') });
  api.post.mockResolvedValue({ data: {} });
  const onSaved = jest.fn();
  render(<OrganizationReview material={material} courses={courses} onClose={jest.fn()} onSaved={onSaved} />);
  const title = await screen.findByLabelText(/Title/);
  expect(title).toHaveValue('Discrete Math Syllabus');
  expect(api.post).not.toHaveBeenCalled();
  fireEvent.change(title, { target: { value: 'My reviewed syllabus' } });
  fireEvent.click(screen.getByRole('button', { name: 'Confirm & organize' }));
  await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
  expect(api.post).toHaveBeenCalledWith('/api/v1/materials/doc/organization/review', {
    jobId: 'job', extractionId: 'snapshot', courseId: 'course', documentType: 'syllabus', title: 'My reviewed syllabus',
  }, expect.objectContaining({ headers: { Authorization: 'Bearer test' } }));
});

test('does not confirm an unsure type and Not now leaves the document unchanged', async () => {
  api.get.mockResolvedValueOnce({ data: { state: 'ready', extractionId: 'snapshot' } }).mockResolvedValueOnce({ data: result('unsure') });
  const onClose = jest.fn();
  render(<OrganizationReview material={material} courses={courses} onClose={onClose} onSaved={jest.fn()} />);
  expect(await screen.findByRole('button', { name: 'Confirm & organize' })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Not now' }));
  expect(onClose).toHaveBeenCalled(); expect(api.post).not.toHaveBeenCalled();
});
