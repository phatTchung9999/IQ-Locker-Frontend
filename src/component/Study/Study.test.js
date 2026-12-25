import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { api } from '../../utils/api';
import Study, { Search } from './Study';
jest.mock('react-router-dom', () => jest.requireActual('react-router'));
jest.mock('../../utils/api', () => ({ api: { get: jest.fn(), post: jest.fn(), patch: jest.fn() } }));
const source = {
  document: 'doc',
  line: 5,
  title: 'Graphs',
  quote: 'A tree is a connected graph without cycles.',
};
const history = [{ _id: 'one', mode: 'quiz', state: 'ready', question: 'Trees', createdAt: '2031-01-01' }];
const library = { enabled: true, courses: [], documents: [], history };
const props = { basePath: '/me', onUnauthorized: jest.fn() };
beforeEach(() => jest.resetAllMocks());
it('keeps saved quiz answers hidden until submission and shows the grade and reference', async () => {
  const quiz = {
    id: 'one',
    state: 'ready',
    mode: 'quiz',
    text: 'Recall',
    questions: [{ question: 'A tree is a ____ graph without cycles.' }],
  };
  api.get.mockImplementation((url) => Promise.resolve({ data: url.endsWith('/one') ? quiz : library }));
  api.patch.mockResolvedValue({
    data: {
      ...quiz,
      submitted: '2031-01-02',
      scores: { Trees: { total: 1, correct: 1 } },
      questions: [
        { ...quiz.questions[0], response: 'connected', answer: 'connected', correct: true, source },
      ],
    },
  });
  render(
    <MemoryRouter>
      <Study {...props} />
    </MemoryRouter>,
  );
  fireEvent.click(await screen.findByRole('button', { name: /Trees/ }));
  const answer = await screen.findByLabelText('Answer 1');
  expect(screen.queryByText(source.quote)).not.toBeInTheDocument();
  fireEvent.change(answer, { target: { value: 'connected' } });
  fireEvent.click(screen.getByRole('button', { name: 'Submit answers' }));
  expect(await screen.findByText('Trees · 1/1 correct')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Graphs' })).toHaveAttribute('href', '/me/materials#material-doc');
  expect(api.patch).toHaveBeenCalledWith('/api/v1/study/one', { answers: ['connected'] }, expect.anything());
});
it('requires explicit consent for external processing', async () => {
  api.get.mockResolvedValue({ data: { ...library, external: true } });
  render(
    <MemoryRouter>
      <Study {...props} />
    </MemoryRouter>,
  );
  fireEvent.change(await screen.findByLabelText('Question'), { target: { value: 'What is a tree?' } });
  expect(screen.getByRole('button', { name: 'Start activity' })).toBeDisabled();
  fireEvent.click(screen.getByRole('checkbox', { name: /Allow the configured/ }));
  expect(screen.getByRole('button', { name: 'Start activity' })).toBeEnabled();
});
it('links search results to their source and handles expired sessions', async () => {
  api.get
    .mockResolvedValueOnce({
      data: { courses: [], folders: [], documents: [], work: [], passages: [source] },
    })
    .mockRejectedValueOnce({ response: { status: 401 } });
  render(
    <MemoryRouter initialEntries={['/me/search?q=tree']}>
      <Search {...props} />
    </MemoryRouter>,
  );
  expect(await screen.findByText(source.quote)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Search' }));
  await waitFor(() => expect(props.onUnauthorized).toHaveBeenCalled());
});
