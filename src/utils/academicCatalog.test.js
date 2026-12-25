import { filterAcademicOptions, loadAcademicCatalog } from './academicCatalog';

test('loads official school and program suggestions, excluding undecided', async () => {
  const catalog = await loadAcademicCatalog();
  expect(catalog.schools.length).toBeGreaterThan(4000);
  expect(catalog.majors.length).toBeGreaterThan(1000);
  expect(catalog.majors.some(name => /^(undecided|undeclared)$/i.test(name))).toBe(false);
  const schools = filterAcademicOptions(catalog.schools, { inputValue: 'wentworth boston', getOptionLabel: option => option.name });
  expect(schools).toEqual(expect.arrayContaining([expect.objectContaining({ name: 'Wentworth Institute of Technology', city: 'Boston', state: 'MA' })]));
  const majors = filterAcademicOptions(catalog.majors, { inputValue: 'computer sci', getOptionLabel: option => option });
  expect(majors).toContain('Computer Science');
});
test('limits broad queries and matches normalized multiword input', async () => {
  const { schools } = await loadAcademicCatalog();
  expect(filterAcademicOptions(schools, { inputValue: 'university', getOptionLabel: option => option.name }).length).toBeLessThanOrEqual(30);
  expect(filterAcademicOptions(['Biology', 'Computer Science'], { inputValue: 'COMPUTER   SCI', getOptionLabel: option => option })).toEqual(['Computer Science']);
});
