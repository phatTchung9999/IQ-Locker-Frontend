import { useEffect, useRef, useState } from 'react';
import { Autocomplete, Box, TextField, Typography } from '@mui/material';
import { filterAcademicOptions, getAcademicCatalog, loadAcademicCatalog } from '../../utils/academicCatalog';

export default function AcademicDetailsFields({ school, major, graduationYear, onSchoolChange, onMajorChange, onYearChange, disabled, required = false, schoolLabel = 'School', majorLabel = 'Major' }) {
  const [catalog, setCatalog] = useState(() => getAcademicCatalog() || { schools: [], majors: [] });
  const [loading, setLoading] = useState(false), [unavailable, setUnavailable] = useState(false);
  const mounted = useRef(false), pending = useRef(null);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  const loadSuggestions = () => {
    const cached = getAcademicCatalog();
    if (cached) { setCatalog(cached); setUnavailable(false); return; }
    if (pending.current) return;
    setLoading(true); setUnavailable(false);
    pending.current = loadAcademicCatalog().then(data => {
      if (mounted.current) setCatalog(data);
    }).catch(() => {
      if (mounted.current) setUnavailable(true);
    }).finally(() => {
      pending.current = null;
      if (mounted.current) setLoading(false);
    });
  };
  const emptyText = unavailable ? 'Suggestions unavailable. Enter your school or major.' : 'Type at least 2 letters. You can enter a name not listed.';
  return <>
    <Autocomplete freeSolo fullWidth forcePopupIcon autoHighlight disabled={disabled} options={catalog.schools} loading={loading} onOpen={loadSuggestions}
      value={school} inputValue={school} filterOptions={filterAcademicOptions} getOptionKey={option => typeof option === 'string' ? option : option.id}
      getOptionLabel={option => typeof option === 'string' ? option : option.name}
      onInputChange={(_event, text, reason) => { if (reason === 'input') loadSuggestions(); if (reason === 'input' || reason === 'clear') onSchoolChange(text); }}
      onChange={(_event, option) => onSchoolChange(typeof option === 'string' ? option : option?.name || '')}
      noOptionsText={emptyText} loadingText="Loading schools…"
      renderOption={(props, option) => { const { key, ...rest } = props; return <Box component="li" key={key} {...rest} sx={{ display: 'block !important' }}><Typography sx={{ fontSize: 14 }}>{option.name}</Typography><Typography sx={{ fontSize: 12, color: 'text.secondary' }}>{option.city}, {option.state}</Typography></Box>; }}
      renderInput={params => <TextField {...params} label={schoolLabel} required={required} placeholder="Search your college or university" helperText={unavailable ? 'Suggestions unavailable. You can enter your school.' : undefined} slotProps={{ ...params.slotProps, htmlInput: { ...params.slotProps.htmlInput, maxLength: 150 } }} />} />
    <Autocomplete freeSolo fullWidth forcePopupIcon autoHighlight disabled={disabled} options={catalog.majors} loading={loading} onOpen={loadSuggestions}
      value={major} inputValue={major} filterOptions={filterAcademicOptions}
      onInputChange={(_event, text, reason) => { if (reason === 'input') loadSuggestions(); if (reason === 'input' || reason === 'clear') onMajorChange(text); }}
      onChange={(_event, option) => onMajorChange(option || '')} noOptionsText={emptyText} loadingText="Loading majors…"
      renderInput={params => <TextField {...params} label={majorLabel} required={required} placeholder="Search your major" helperText={unavailable ? 'Suggestions unavailable. You can enter your major.' : undefined} slotProps={{ ...params.slotProps, htmlInput: { ...params.slotProps.htmlInput, maxLength: 150 } }} />} />
    <TextField label="Expected graduation year" type="number" required={required} fullWidth value={graduationYear} onChange={event => onYearChange(event.target.value)} disabled={disabled} placeholder="e.g. 2028"
      slotProps={{ htmlInput: { min: required ? new Date().getFullYear() : 2000, max: 2200, step: 1, inputMode: 'numeric' } }} />
  </>;
}
