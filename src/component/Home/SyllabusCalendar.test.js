import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import SyllabusCalendar, { HorizonCalendar } from './SyllabusCalendar';
import { api } from '../../utils/api';

jest.mock('react-router-dom', () => jest.requireActual('react-router'));
jest.mock('../../utils/api', () => ({ api: { get: jest.fn() } }));
jest.mock('../Materials/SyllabusReview', () => function Review({ selectedIndex, onClose }) {
  return <div role="dialog" aria-label="Event review">Suggestion {selectedIndex}<button onClick={onClose}>Close review</button></div>;
});
const groups = [{ jobId: 'job', courseId: 'course', materialId: 'material', title: 'Math syllabus', entries: [
  { index: 0, title: 'Quiz 1', status: 'pending', date: '2026-11-20', dateRange: null },
  { index: 1, title: 'Midterm', status: 'confirmed', date: '2026-11-24', dateRange: null },
  { index: 2, title: 'Final exam', status: 'pending', date: null, dateRange: { start: '2026-12-10', end: '2026-12-12' } },
  { index: 3, title: 'Undated quiz', status: 'pending', date: null, dateRange: null },
  { index: 4, title: 'Dismissed quiz', status: 'dismissed', date: '2026-11-20' },
] }];
beforeEach(() => {
  jest.resetAllMocks(); jest.useFakeTimers(); jest.setSystemTime(new Date('2026-11-18T12:00:00Z'));
  api.get.mockResolvedValue({ data: groups });
});
afterEach(() => jest.useRealTimers());
const open = () => render(<MemoryRouter><SyllabusCalendar basePath="/p_chung" onUnauthorized={jest.fn()} /></MemoryRouter>);

test('synchronizes small and large date selection, month navigation, and Today', async () => {
  open();
  const small = await screen.findByRole('region', { name: 'Small calendar' });
  const expanded = screen.getByRole('region', { name: 'Expanded month calendar' });
  fireEvent.click(within(small).getByRole('button', { name: 'Go to November 20, 2026' }));
  expect(within(expanded).getByRole('button', { name: 'Select November 20, 2026' })).toHaveAttribute('aria-pressed', 'true');
  fireEvent.click(within(expanded).getByRole('button', { name: 'Select November 24, 2026' }));
  expect(within(small).getByRole('button', { name: 'Go to November 24, 2026' })).toHaveAttribute('aria-pressed', 'true');
  fireEvent.click(within(small).getByRole('button', { name: 'Small calendar next month' }));
  expect(within(small).getByRole('heading', { name: 'December 2026' })).toBeInTheDocument();
  expect(within(expanded).getByRole('heading', { name: 'December 2026' })).toBeInTheDocument();
  fireEvent.click(within(expanded).getByRole('button', { name: 'Today' }));
  expect(within(small).getByRole('button', { name: 'Go to November 18, 2026' })).toHaveAttribute('aria-pressed', 'true');
  expect(within(expanded).getByRole('button', { name: 'Select November 18, 2026' })).toHaveAttribute('aria-current', 'date');
});

test('explains colors and periods while preserving event review and undated suggestions', async () => {
  open();
  const expanded = await screen.findByRole('region', { name: 'Expanded month calendar' });
  expect(screen.getByRole('heading', { name: 'Calendar guide' })).toBeInTheDocument();
  expect(screen.getByText('Needs confirmation')).toBeInTheDocument();
  expect(screen.getByText(/A period does not indicate an exact exam date/)).toBeInTheDocument();
  expect(within(expanded).getByRole('button', { name: /Midterm · Confirmed/ })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Dismissed quiz/ })).not.toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Needs a date' })).toBeInTheDocument();
  fireEvent.click(within(expanded).getByRole('button', { name: 'Next month' }));
  const periods = within(expanded).getAllByRole('button', { name: /Final exam · Needs review · Exam period/ });
  expect(periods).toHaveLength(3);
  fireEvent.click(periods[1]);
  expect(screen.getByRole('dialog', { name: 'Event review' })).toHaveTextContent('Suggestion 2');
  fireEvent.click(screen.getByRole('button', { name: 'Close review' }));
  await waitFor(() => expect(api.get).toHaveBeenCalledTimes(2));
});

test('renders separate exam windows without highlighting the intervening dates', async () => {
  api.get.mockResolvedValue({ data: [{ ...groups[0], entries: [{ index: 8, title: 'Separate windows', status: 'pending', date: null,
    dateRanges: [{ start: '2026-12-10', end: '2026-12-11' }, { start: '2026-12-14', end: '2026-12-15' }] }] }] });
  open();
  const expanded = await screen.findByRole('region', { name: 'Expanded month calendar' });
  fireEvent.click(within(expanded).getByRole('button', { name: 'Next month' }));
  expect(within(expanded).getAllByRole('button', { name: /Separate windows · Needs review · Exam period/ })).toHaveLength(4);
  expect(within(expanded).queryByRole('button', { name: /Separate windows.*December 12, 2026/ })).not.toBeInTheDocument();
  expect(within(expanded).queryByRole('button', { name: /Separate windows.*December 13, 2026/ })).not.toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Needs a date' })).not.toBeInTheDocument();
});

test('labels an inferred semester week separately from an exam period', async () => {
  api.get.mockResolvedValue({data:[{...groups[0],entries:[{index:0,title:'Exam 2',status:'pending',date:null,
    dateRange:{start:'2026-11-16',end:'2026-11-22'},dateBasis:'semester_week'}]}]});
  open();
  const expanded=await screen.findByRole('region',{name:'Expanded month calendar'});
  expect(within(expanded).getAllByRole('button',{name:/Exam 2 · Needs review · Week estimate/})).toHaveLength(7);
  expect(within(expanded).queryByRole('button',{name:/Exam 2.*Exam period/})).not.toBeInTheDocument();
});

test('opens a document review even if analysis found no date rows', async () => {
  api.get.mockResolvedValue({ data: [{ ...groups[0], entries: [] }] });
  open();
  fireEvent.click(await screen.findByText('Review dates and document highlights'));
  fireEvent.click(screen.getByRole('button', { name: /Math syllabus · 0 pending/ }));
  expect(await screen.findByRole('dialog', { name: 'Event review' })).toBeInTheDocument();
});

test('Home marks each day with open work once and keeps event details out of the calendar', () => {
  render(<HorizonCalendar rows={[
    { key: 'quiz', title: 'Graph quiz', date: '2026-11-18', time: '09:00', zone: 'UTC' },
    { key: 'lab', title: 'Lab', date: '2026-11-18' },
    { key: 'done', title: 'Completed essay', date: '2026-11-19', done: true },
    { key: 'final', title: 'Exam window', date: '2026-11-30', end: '2026-12-02' },
  ]} />);
  const today = screen.getByRole('button', { name: 'Go to November 18, 2026' });
  expect(today).toHaveAttribute('aria-current', 'date');
  expect(today).toHaveAttribute('aria-description', 'Has events');
  expect(within(today).getAllByTestId('event-dot')).toHaveLength(1);
  const completed = screen.getByRole('button', { name: 'Go to November 19, 2026' });
  expect(within(completed).queryByTestId('event-dot')).toBeNull();
  fireEvent.click(today);
  expect(screen.queryByText(/Graph quiz/)).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Small calendar next month' }));
  const second = screen.getByRole('button', { name: 'Go to December 2, 2026' });
  expect(within(second).getByTestId('event-dot')).toBeInTheDocument();
  const third = screen.getByRole('button', { name: 'Go to December 3, 2026' });
  expect(within(third).queryByTestId('event-dot')).toBeNull();
  fireEvent.click(third);
  expect(screen.queryByText('No open items')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Today' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Small calendar previous month' }));
  fireEvent.click(screen.getByRole('button', { name: 'Go to November 18, 2026' }));
  expect(screen.getByRole('button', { name: 'Go to November 18, 2026' })).toHaveAttribute('aria-pressed', 'true');
  expect(api.get).not.toHaveBeenCalled();
});
