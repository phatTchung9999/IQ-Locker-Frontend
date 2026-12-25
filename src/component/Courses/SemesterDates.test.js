import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import SemesterDates from './SemesterDates';
import { api } from '../../utils/api';
jest.mock('../../utils/api', () => ({ api: { get: jest.fn(), put: jest.fn() } }));
test('saves one shared semester start and explains Monday–Sunday counting', async () => {
  api.get.mockResolvedValue({data:[{name:'Fall 2026',startDate:null}]});
  api.put.mockResolvedValue({data:{name:'Fall 2026',startDate:'2026-09-08'}});
  const onSaved=jest.fn();
  render(<SemesterDates onClose={jest.fn()} onSaved={onSaved} />);
  fireEvent.change(await screen.findByLabelText(/Semester start date/),{target:{value:'2026-09-08'}});
  expect(screen.getByText(/Monday–Sunday/)).toBeInTheDocument();
  expect(screen.getByText(/all your courses/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button',{name:'Save semester date'}));
  await waitFor(()=>expect(onSaved).toHaveBeenCalledTimes(1));
  expect(api.put).toHaveBeenCalledWith('/api/v1/semesters',{name:'Fall 2026',startDate:'2026-09-08'},expect.anything());
});
