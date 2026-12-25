import { useEffect, useRef, useState } from 'react';
import { Alert, Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, TextField, Typography } from '@mui/material';
import { api } from '../../utils/api';
import { courseOptions } from './courseData';
import { courseError } from './CourseDialogs';

export default function SemesterDates({ onClose, onSaved, onUnauthorized }) {
  const [semesters, setSemesters] = useState(null), [name, setName] = useState(''), [startDate, setStartDate] = useState('');
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  const request = useRef(null), locked = useRef(false), unauthorized = useRef(onUnauthorized);
  unauthorized.current = onUnauthorized;
  useEffect(() => {
    const controller = new AbortController(); request.current = controller;
    api.get('/api/v1/semesters', courseOptions(controller.signal)).then(({ data }) => {
      if (controller.signal.aborted) return;
      if (!Array.isArray(data)) throw new Error('Invalid semester response');
      setSemesters(data); setName(data[0]?.name || ''); setStartDate(data[0]?.startDate || '');
    }).catch(err => { if (!controller.signal.aborted) { if (err.response?.status === 401) unauthorized.current?.(); setError(courseError(err, 'Could not load semester dates. Close and retry.')); } });
    return () => request.current?.abort();
  }, []);
  const save = async event => {
    event.preventDefault(); if (locked.current || !name || !startDate) return;
    locked.current = true; setBusy(true); setError('');
    const controller = new AbortController(); request.current = controller;
    try {
      await api.put('/api/v1/semesters', { name, startDate }, courseOptions(controller.signal));
      if (!controller.signal.aborted) onSaved();
    } catch (err) { if (!controller.signal.aborted) { if (err.response?.status === 401) unauthorized.current?.(); setError(courseError(err, 'Could not save the semester date.')); } }
    finally { locked.current = false; if (!controller.signal.aborted) setBusy(false); }
  };
  return <Dialog open fullWidth maxWidth="xs" onClose={() => { if (!locked.current) onClose(); }} aria-labelledby="semester-dates-title"><Box component="form" onSubmit={save}>
    <DialogTitle id="semester-dates-title">Semester dates</DialogTitle>
    <DialogContent sx={{ display: 'grid', gap: 2.5, pt: '12px !important' }}>
      {error && <Alert severity="error">{error}</Alert>}
      {!semesters && !error && <CircularProgress size={24} aria-label="Loading semesters" />}
      {semesters?.length === 0 && <Typography>Add a semester name, such as Fall 2026, when creating or editing a course.</Typography>}
      {semesters?.length > 0 && <>
        <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>One start date applies to all your courses with this semester name.</Typography>
        <TextField select label="Semester" value={name} disabled={busy} fullWidth onChange={event => { setName(event.target.value); setStartDate(semesters.find(item => item.name === event.target.value)?.startDate || ''); }}>
          {semesters.map(item => <MenuItem key={item.name} value={item.name}>{item.name}</MenuItem>)}
        </TextField>
        <TextField type="date" label="Semester start date" required fullWidth value={startDate} onChange={event => setStartDate(event.target.value)} disabled={busy} slotProps={{ inputLabel: { shrink: true } }} />
        <Typography sx={{ fontSize: 12, color: 'text.secondary', lineHeight: 1.7 }}>Week 1 is the Monday–Sunday week containing this date. Week-only events appear as estimates for review. Previously confirmed dates stay as you approved them.</Typography>
      </>}
    </DialogContent>
    <DialogActions sx={{ p: 2.5 }}><Button disabled={busy} onClick={onClose}>Cancel</Button><Button type="submit" variant="contained" disabled={busy || !name || !startDate}>{busy ? 'Saving…' : 'Save semester date'}</Button></DialogActions>
  </Box></Dialog>;
}
