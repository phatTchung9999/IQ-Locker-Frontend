import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import AcademicDetailsFields from './AcademicDetailsFields';
import { getAcademicCatalog, loadAcademicCatalog } from '../../utils/academicCatalog';
jest.mock('../../utils/academicCatalog', () => ({ getAcademicCatalog: jest.fn(), loadAcademicCatalog: jest.fn(), filterAcademicOptions: options => options }));
const data = { schools: [{ id: '1', name: 'Example University', city: 'Boston', state: 'MA' }], majors: ['Computer Science'] };
function Fields() {
  const [school, setSchool] = useState(''), [major, setMajor] = useState('');
  return <AcademicDetailsFields school={school} major={major} graduationYear="2028" onSchoolChange={setSchool} onMajorChange={setMajor} onYearChange={jest.fn()} />;
}
beforeEach(() => { jest.resetAllMocks(); getAcademicCatalog.mockReturnValue(undefined); loadAcademicCatalog.mockResolvedValue(data); });
test('does not request the catalog until a dropdown is opened', async () => {
  render(<Fields />);
  expect(loadAcademicCatalog).not.toHaveBeenCalled();
  fireEvent.click(screen.getAllByRole('button', { name: 'Open' })[0]);
  expect(await screen.findByRole('option', { name: /Example University/ })).toBeInTheDocument();
  expect(loadAcademicCatalog).toHaveBeenCalledTimes(1);
});
test('loads once while typing and allows retry after a load failure', async () => {
  let reject;
  loadAcademicCatalog.mockImplementationOnce(() => new Promise((_resolve, fail) => { reject = fail; }));
  render(<Fields />);
  const input = screen.getByRole('combobox', { name: 'Major' });
  fireEvent.change(input, { target: { value: 'Comp' } });
  fireEvent.change(input, { target: { value: 'Computer' } });
  expect(loadAcademicCatalog).toHaveBeenCalledTimes(1);
  await act(async () => reject(new Error('Chunk unavailable')));
  expect(await screen.findByText('Suggestions unavailable. You can enter your major.')).toBeInTheDocument();
  expect(input).toHaveValue('Computer');
  fireEvent.change(input, { target: { value: 'Computer S' } });
  await waitFor(() => expect(loadAcademicCatalog).toHaveBeenCalledTimes(2));
  expect(await screen.findByRole('option', { name: 'Computer Science' })).toBeInTheDocument();
});
test('uses an already cached catalog without requesting it again', async () => {
  getAcademicCatalog.mockReturnValue(data);
  render(<Fields />);
  fireEvent.change(screen.getByRole('combobox', { name: 'Major' }), { target: { value: 'Computer' } });
  expect(await screen.findByRole('option', { name: 'Computer Science' })).toBeInTheDocument();
  expect(loadAcademicCatalog).not.toHaveBeenCalled();
});
