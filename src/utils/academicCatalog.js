const normalize = text => text.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
let catalog;
let readyCatalog;
export const getAcademicCatalog = () => readyCatalog;
export function loadAcademicCatalog() {
  if (!catalog) catalog = import('../data/academic-catalog.json').then(module => (readyCatalog = {
    schools: module.default.schools.map(school => ({ ...school, search: normalize(`${school.name} ${school.aliases} ${school.city} ${school.state}`) })),
    majors: module.default.majors,
  })).catch(error => { catalog = null; throw error; });
  return catalog;
}
export function filterAcademicOptions(options, { inputValue, getOptionLabel }) {
  const query = normalize(inputValue);
  if (!query) return options.slice(0, 30);
  if (query.length < 2) return [];
  const terms = query.split(' ');
  return options.filter(option => {
    const text = typeof option === 'string' ? normalize(option) : option.search || normalize(getOptionLabel(option));
    return terms.every(term => text.includes(term));
  }).sort((a, b) => Number(normalize(getOptionLabel(b)).startsWith(query)) - Number(normalize(getOptionLabel(a)).startsWith(query))).slice(0, 30);
}
