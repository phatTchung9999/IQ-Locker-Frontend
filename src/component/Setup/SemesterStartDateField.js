import { useEffect, useRef, useState } from 'react';
import { Box, Button, IconButton, InputAdornment, Popover, SvgIcon, TextField, Typography } from '@mui/material';

const iso = date => date.toISOString().slice(0, 10);
const parseDay = value => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000')) return null;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(+date) && iso(date) === value ? date : null;
};
const today = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};
const label = value => new Date(`${value}T00:00:00Z`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const months = Array.from({ length: 12 }, (_, index) => new Date(2026, index, 1).toLocaleDateString('en-US', { month: 'long' }));

export default function SemesterStartDateField({ value, onChange, disabled, helpButton }) {
  const [anchor, setAnchor] = useState(null), [cursor, setCursor] = useState(today);
  const [touched, setTouched] = useState(false);
  const inputAnchor = useRef(null), focusedDay = useRef(null), moveFocus = useRef(false);
  const open = Boolean(anchor);
  useEffect(() => { if (open && moveFocus.current) { focusedDay.current?.focus(); moveFocus.current = false; } }, [open, cursor]);
  const date = parseDay(cursor), year = date.getUTCFullYear(), month = date.getUTCMonth();
  const first = new Date(`${cursor.slice(0, 7)}-01T00:00:00Z`);
  const offset = (first.getUTCDay() + 6) % 7;
  const gridStart = new Date(first); gridStart.setUTCDate(1 - offset);
  const days = Array.from({ length: 42 }, (_, index) => { const day = new Date(gridStart); day.setUTCDate(day.getUTCDate() + index); return iso(day); }).filter(day => /^\d{4}-\d{2}-\d{2}$/.test(day) && !day.startsWith('0000'));
  const currentYear = new Date().getFullYear();
  const years = [...new Set([...Array.from({ length: 36 }, (_, index) => currentYear - 15 + index), year])].filter(item => item > 0 && item < 10000).sort((a, b) => a - b);
  const changeMonth = delta => {
    const next = new Date(first); next.setUTCMonth(next.getUTCMonth() + delta);
    if (next.getUTCFullYear() > 0 && next.getUTCFullYear() < 10000) setCursor(iso(next));
  };
  const keyboard = (event, day) => {
    const delta = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[event.key];
    if (delta !== undefined || event.key === 'Home' || event.key === 'End') {
      event.preventDefault(); moveFocus.current = true; const next = new Date(`${day}T00:00:00Z`);
      const weekday = (next.getUTCDay() + 6) % 7;
      next.setUTCDate(next.getUTCDate() + (delta ?? (event.key === 'Home' ? -weekday : 6 - weekday)));
      if (next.getUTCFullYear() > 0 && next.getUTCFullYear() < 10000) setCursor(iso(next));
    } else if (event.key === 'PageUp' || event.key === 'PageDown') {
      event.preventDefault(); moveFocus.current = true; changeMonth(event.key === 'PageUp' ? -1 : 1);
    }
  };
  return <>
    <TextField ref={inputAnchor} label="Semester start date" required fullWidth value={value} onChange={event => onChange(event.target.value)} onBlur={() => setTouched(true)} disabled={disabled} placeholder="YYYY-MM-DD"
      error={touched && Boolean(value) && !parseDay(value)} helperText={touched && value && !parseDay(value) ? 'Enter a valid date as YYYY-MM-DD.' : undefined}
      slotProps={{ inputLabel: { shrink: true }, htmlInput: { maxLength: 10, pattern: '\\d{4}-\\d{2}-\\d{2}' }, input: { endAdornment: <InputAdornment position="end" sx={{ gap: 0.25 }}>
        <IconButton disableRipple type="button" aria-label="Choose semester start date" aria-haspopup="dialog" aria-expanded={open} aria-controls={open ? 'semester-date-picker' : undefined} disabled={disabled}
          onClick={() => { setCursor(parseDay(value) ? value : today()); setAnchor(inputAnchor.current); }} sx={{ color: '#496788', width: 36, height: 40 }}>
          <SvgIcon sx={{ fontSize: 21 }}><path d="M19 4h-1V2h-2v2H8V2H6v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2Zm0 16H5V10h14Zm0-12H5V6h14ZM7 12h4v4H7Z" /></SvgIcon>
        </IconButton>{helpButton}
      </InputAdornment> } }} />
    <Popover id="semester-date-picker" open={open} anchorEl={anchor} onClose={() => setAnchor(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }} transformOrigin={{ vertical: 'top', horizontal: 'left' }}
      slotProps={{ transition: { onEntered: () => focusedDay.current?.focus() }, paper: { role: 'dialog', 'aria-label': 'Choose semester start date', sx: { width: 344, maxWidth: 'calc(100vw - 32px)', p: 2, mt: 1, borderRadius: 4, border: '1px solid #dfe5ec', boxShadow: '0 14px 44px rgba(35,51,68,.16)' } } }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2, p: 0.5, bgcolor: '#f3f6f9', borderRadius: 2.5 }}>
        <IconButton disableRipple aria-label="Previous month" onClick={() => changeMonth(-1)} size="small" disabled={year === 1 && month === 0}><SvgIcon><path d="m15.4 7.4-1.4-1.4-6 6 6 6 1.4-1.4-4.6-4.6Z" /></SvgIcon></IconButton>
        <TextField select label="Month" value={month} onChange={event => setCursor(`${year.toString().padStart(4, '0')}-${String(Number(event.target.value) + 1).padStart(2, '0')}-01`)} size="small" slotProps={{ select: { native: true } }} sx={{ flex: 1, '& fieldset': { border: 0 }, '& select': { fontWeight: 700, fontSize: 14, pl: 1 } }}>{months.map((name, index) => <option key={name} value={index}>{name}</option>)}</TextField>
        <TextField select label="Year" value={year} onChange={event => setCursor(`${String(event.target.value).padStart(4, '0')}-${String(month + 1).padStart(2, '0')}-01`)} size="small" slotProps={{ select: { native: true } }} sx={{ width: 84, '& fieldset': { border: 0 }, '& select': { fontWeight: 700, fontSize: 14, pl: 1 } }}>{years.map(item => <option key={item} value={item}>{item}</option>)}</TextField>
        <IconButton disableRipple aria-label="Next month" onClick={() => changeMonth(1)} size="small" disabled={year === 9999 && month === 11}><SvgIcon><path d="m8.6 16.6 1.4 1.4 6-6-6-6-1.4 1.4 4.6 4.6Z" /></SvgIcon></IconButton>
      </Box>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 0.5 }}>
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((name, index) => <Typography key={index} aria-hidden="true" sx={{ textAlign: 'center', fontSize: 11, fontWeight: 700, color: '#8b97a5', py: 0.75 }}>{name}</Typography>)}
        {days.map(day => <Button disableRipple key={day} type="button" ref={day === cursor ? focusedDay : null} tabIndex={day === cursor ? 0 : -1} aria-label={label(day)} aria-pressed={day === value} aria-current={day === today() ? 'date' : undefined}
          onKeyDown={event => keyboard(event, day)} onClick={() => { onChange(day); setTouched(false); setAnchor(null); }} sx={{
            minWidth: 0, p: 0, height: 38, borderRadius: '12px', fontSize: 13, fontWeight: day === value || day === today() ? 700 : 500,
            color: day === value ? '#fff' : day.slice(0, 7) === cursor.slice(0, 7) ? '#34475c' : '#a7b0bb',
            bgcolor: day === value ? '#34475c' : 'transparent', border: day === today() && day !== value ? '1px solid #9fb0c2' : '1px solid transparent',
            '&:hover': { bgcolor: day === value ? '#26394e' : '#edf2f7' }, '&.Mui-focusVisible': { outline: '2px solid #496788', outlineOffset: 1 },
          }}>{Number(day.slice(-2))}</Button>)}
      </Box>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderTop: '1px solid #edf0f3', mt: 1.5, pt: 1 }}>
        <Button disableRipple onClick={() => setCursor(today())} sx={{ textTransform: 'none', fontSize: 12, color: '#496788' }}>Today</Button>
        <Button disableRipple onClick={() => setAnchor(null)} sx={{ textTransform: 'none', fontSize: 12, color: '#718091' }}>Close</Button>
      </Box>
    </Popover>
  </>;
}
