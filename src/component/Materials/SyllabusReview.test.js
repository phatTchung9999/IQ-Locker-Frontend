import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import SyllabusReview from './SyllabusReview';
import UpcomingDeadlines from '../Home/UpcomingDeadlines';
import { api } from '../../utils/api';

jest.mock('../../utils/api', () => ({ api: { post: jest.fn(), get: jest.fn() } }));

it('confirms the displayed semester week with its date anchor', async () => {
  const range={start:'2026-10-26',end:'2026-11-01'};
  const semesterContext={name:'Fall 2026',startDate:'2026-09-08',week:8};
  api.post.mockResolvedValueOnce({data:{id:'week-job',extractionId:'snapshot',state:'ready'}})
    .mockResolvedValueOnce({data:{index:0,status:'confirmed',date:null,dateRange:range,dateBasis:'semester_week',semesterContext}});
  api.get.mockResolvedValueOnce({data:{suggestions:[{index:0,title:'Exam I',kind:'exam',status:'pending',date:null,dateRange:range,
    dateBasis:'semester_week',semesterContext,originalDateText:['Week 8'],flags:['inferred_semester_week'],sources:[],contextSources:[]}]}});
  render(<SyllabusReview courseId="course" material={{id:'material',title:'Syllabus'}} onClose={jest.fn()} />);
  expect(await screen.findByText('Week 8 estimate · 2026-10-26 – 2026-11-01')).toBeInTheDocument();
  await waitFor(()=>expect(screen.getByRole('button',{name:'Confirm week'})).toBeEnabled());
  fireEvent.click(screen.getByRole('button',{name:'Confirm week'}));
  await waitFor(()=>expect(api.post).toHaveBeenLastCalledWith(expect.stringMatching(/\/analysis\/review$/),{
    jobId:'week-job',index:0,status:'confirmed',date:undefined,period:true,semesterStartDate:'2026-09-08',
  },expect.anything()));
});

it('shows and confirms separate exam windows without inventing an exact day', async () => {
  const ranges = [{ start: '2026-12-10', end: '2026-12-11' }, { start: '2026-12-14', end: '2026-12-15' }];
  api.post.mockResolvedValueOnce({ data: { id: 'multi-job', extractionId: 'snapshot', state: 'ready' } })
    .mockResolvedValueOnce({ data: { index: 0, status: 'confirmed', date: null, dateRange: null, dateRanges: ranges } });
  api.get.mockResolvedValueOnce({ data: { suggestions: [{ index: 0, title: 'Final exam', kind: 'exam', status: 'pending',
    date: null, dateRange: null, dateRanges: ranges, flags: ['multiple_date_ranges'], contextSources: [], sources: [] }] } });
  render(<SyllabusReview courseId="course" material={{ id: 'material', title: 'Syllabus' }} onClose={jest.fn()} />);
  expect(await screen.findByText('Exam periods · 2026-12-10 – 2026-12-11 · 2026-12-14 – 2026-12-15')).toBeInTheDocument();
  await waitFor(() => expect(screen.getByRole('button', { name: 'Confirm periods' })).toBeEnabled());
  fireEvent.click(screen.getByRole('button', { name: 'Confirm periods' }));
  await waitFor(() => expect(api.post).toHaveBeenLastCalledWith(expect.stringMatching(/\/analysis\/review$/), {
    jobId: 'multi-job', index: 0, status: 'confirmed', date: undefined, period: true,
  }, expect.anything()));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Enter exact date' })).toBeEnabled());
  fireEvent.click(screen.getByRole('button', { name: 'Enter exact date' }));
  expect(screen.getByLabelText('Deadline date')).toHaveValue('');
});

it('shows source evidence and sends the corrected date only on confirmation', async () => {
  const job = { id: 'job', extractionId: 'snapshot', state: 'ready' };
  api.post.mockResolvedValueOnce({ data: job }).mockResolvedValueOnce({ data: { status: 'confirmed', date: '2026-12-16' } });
  api.get.mockResolvedValueOnce({ data: { suggestions: [{ index: 0, title: 'Final exam', kind: 'exam',
    status: 'pending', date: '2026-12-15', flags: [], contextSources: [],
    sources: [{ quote: 'Final exam: 2026-12-15.', page: 2 }] }] } });
  const { unmount } = render(<SyllabusReview courseId="course" material={{ id: 'material', title: 'Syllabus' }} onClose={jest.fn()} />);
  fireEvent.click(await screen.findByText('View sources · Page 2'));
  expect(await screen.findByText('Final exam: 2026-12-15.')).toBeInTheDocument();
  expect(screen.getByText('Page 2')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Edit date' }));
  fireEvent.change(screen.getByLabelText('Deadline date'), { target: { value: '2026-12-16' } });
  expect(api.post).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole('button', { name: 'Confirm date' }));
  await screen.findByText('Confirmed');
  expect(api.post).toHaveBeenLastCalledWith(expect.stringMatching(/\/analysis\/review$/), {
    jobId: 'job', index: 0, status: 'confirmed', date: '2026-12-16',
  }, expect.anything());
  unmount();
  api.get.mockResolvedValueOnce({ data: [{ jobId: 'job', index: 0, date: '2026-12-16', title: 'Final exam', kind: 'exam' }] });
  render(<UpcomingDeadlines />);
  expect(await screen.findByText('2026-12-16')).toBeInTheDocument();
});

it('confirms an exam window without choosing a day', async () => {
  const range = { start: '2026-12-10', end: '2026-12-15' };
  api.post.mockResolvedValueOnce({ data: { id: 'job', extractionId: 'snapshot', state: 'ready' } })
    .mockResolvedValueOnce({ data: { status: 'confirmed', date: null, dateRange: range } });
  api.get.mockResolvedValueOnce({ data: { suggestions: [{ index: 0, title: 'Final exam', kind: 'exam',
    status: 'pending', date: null, dateRange: range, flags: [], sources: [], contextSources: [] }] } });
  render(<SyllabusReview courseId="course" material={{ id: 'material', title: 'Syllabus' }} onClose={jest.fn()} />);
  const confirm = await screen.findByRole('button', { name: 'Confirm period' });
  expect(screen.queryByLabelText('Deadline date')).not.toBeInTheDocument();
  fireEvent.click(confirm);
  await screen.findByText('Confirmed');
  expect(api.post).toHaveBeenLastCalledWith(expect.stringMatching(/\/review$/), {
    jobId: 'job', index: 0, status: 'confirmed', period: true,
  }, expect.anything());
  fireEvent.click(screen.getByRole('button', { name: 'Enter exact date' }));
  expect(screen.getByLabelText('Deadline date')).toHaveValue('');
});

it('shows the previous schedule and waits for explicit review of a renamed assignment', async () => {
  api.post.mockResolvedValueOnce({ data: { id: 'updated', extractionId: 'snapshot', state: 'ready' } });
  api.get.mockResolvedValueOnce({ data: { suggestions: [{
    index: 0, title: 'Lab 2 Graphs', kind: 'assignment', date: '2026-11-23',
    status: 'pending', flags: [], sources: [], contextSources: [],
    related: [{ material: 'earlier', index: 1, title: 'Lab 2 Trees', date: '2026-11-20',
      changes: ['title', 'date or period'] }],
  }] } });
  render(<SyllabusReview courseId="course" material={{ id: 'revision', title: 'Update' }} onClose={jest.fn()} />);
  const warning = await screen.findByText(/Possible revision · Check title, date or period/);
  expect(warning).toHaveTextContent('Lab 2 Trees · 2026-11-20');
  expect(warning).toHaveTextContent('Confirming here keeps both records');
  expect(screen.getByRole('button', { name: 'Confirm date' })).toBeEnabled();
  expect(api.post).toHaveBeenCalledTimes(1);
});
