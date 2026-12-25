import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Alert, Box, Button, CircularProgress, IconButton, Paper, Typography } from '@mui/material';
import { api } from '../../utils/api';
import { courseOptions } from '../Courses/courseData';
import SyllabusReview from '../Materials/SyllabusReview';

const day = value => value.toISOString().slice(0, 10);
const today = () => { const now = new Date(); return [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-'); };
const monthOf = date => date.slice(0, 7) + '-01';
const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const fullDate = date => new Date(date + 'T00:00:00Z').toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const palette = { pending: { background: '#fff0b3', border: '#e6c56b', text: '#70551a' }, confirmed: { background: '#d9f2df', border: '#9acaaa', text: '#2e6141' } };
const panel = { border: '1px solid #e0e5eb', borderRadius: 3, boxShadow: 'none', minWidth: 0 };
const occursOn = (row, date) => row.date === date || (row.dateRange && row.dateRange.start <= date && row.dateRange.end >= date) || row.dateRanges?.some(range => range.start <= date && range.end >= date);


function calendarMonth(chosenDate, currentDay, setSelectedDate) {
  const selected = monthOf(chosenDate);
  const start = new Date(selected + 'T00:00:00Z');
  const shift = offset => setSelectedDate(day(new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + offset, 1))));
  const monthLabel = start.toLocaleDateString(undefined, { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const dates = Array.from({ length: 42 }, (_, index) => day(new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), index - start.getUTCDay() + 1))));
  return { chosenDate, currentDay, selected, shift, monthLabel, dates };
}

function SmallCalendar({ entries, month, setSelectedDate, compact = false }) {
  const { chosenDate, currentDay, selected, shift, monthLabel, dates } = month;
  return <Box component="section" aria-label="Small calendar" sx={{ maxWidth: compact ? 352 : { xs: 300, lg: 'none' }, mx: 'auto' }}>
    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1.5, gap: 0.5 }}>
      <Typography component={compact ? "h3" : "h2"} aria-live="polite" sx={{ fontSize: compact ? 14 : 13, fontWeight: 750, color: '#34475c' }}>{monthLabel}</Typography>
      <Box sx={{ display: 'flex' }}>
        <IconButton size="small" aria-label="Small calendar previous month" onClick={() => shift(-1)} sx={{ color: '#526174' }}>‹</IconButton>
        <IconButton size="small" aria-label="Small calendar next month" onClick={() => shift(1)} sx={{ color: '#526174' }}>›</IconButton>
      </Box>
    </Box>
    <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0,1fr))', rowGap: 0.25 }}>
      {weekdays.map(label => <Typography key={label} variant="caption" aria-label={label} sx={{ textAlign: 'center', fontSize: compact ? 11 : 10, lineHeight: compact ? '17px' : undefined, color: '#8a95a3', pb: 0.5 }}>{label[0]}</Typography>)}
      {dates.map(date => {
        const events = entries.filter(row => occursOn(row, date));
        const isToday = date === currentDay, isSelected = date === chosenDate;
        return <Button key={date} aria-label={`Go to ${fullDate(date)}`} aria-description={compact && events.length ? 'Has events' : undefined} aria-pressed={isSelected} aria-current={isToday ? 'date' : undefined}
          onClick={() => setSelectedDate(date)} sx={{ minWidth: 0, p: 0, height: compact ? 30 : 34, display: 'flex', flexDirection: 'column', gap: '2px', borderRadius: 1.5,
            fontSize: compact ? 13 : 11, lineHeight: 1, bgcolor: isToday ? '#34475c' : isSelected ? '#e4edf6' : 'transparent',
            color: isToday ? 'white' : date.slice(0, 7) === selected.slice(0, 7) ? '#34475c' : '#aab2bd',
            outline: isSelected ? '1px solid #829bb6' : 'none', outlineOffset: -1, '&:focus-visible': { outline: '2px solid #4776a8' },
            '&:hover': { bgcolor: isToday ? '#26394e' : '#edf2f7' } }}>
          {Number(date.slice(-2))}
          <Box component="span" aria-hidden sx={{ display: 'flex', gap: '2px', minHeight: compact ? 5 : 3 }}>
            {compact ? (
              events.length > 0 && <Box component="span" data-testid="event-dot"
                sx={{ width: 5, height: 5, borderRadius: '50%', bgcolor: isToday ? '#fff' : '#39845c' }} />
            ) : ['pending', 'confirmed'].filter(status => events.some(row => row.status === status)).map(status => <Box component="span" key={status} sx={{ width: 3, height: 3, borderRadius: '50%', bgcolor: status === 'confirmed' ? '#489566' : '#cb9c27' }} />)}
          </Box>
        </Button>;
      })}
    </Box>
  </Box>;
}

export function HorizonCalendar({ rows }) {
  const [selectedDate, setSelectedDate] = useState(null);
  const currentDay = today();
  const month = calendarMonth(selectedDate ?? currentDay, currentDay, setSelectedDate);
  const entries = (rows ?? []).filter(row => !row.done).map(row => ({
    date: row.date, dateRange: row.end && row.end !== row.date ? { start: row.date, end: row.end } : null,
  }));
  return <Box sx={{ px: 2, py: 1.5 }}>
    <SmallCalendar entries={entries} month={month} setSelectedDate={setSelectedDate} compact />
  </Box>;
}

export default function SyllabusCalendar({ onUnauthorized, basePath, work = [], onEdit, onReview }) {
  const [params] = useSearchParams();
  const materialId = params.get('materialId');
  const [groups, setGroups] = useState(null);
  const [error, setError] = useState(false);
  const [selectedDate, setSelectedDate] = useState(null);
  const [open, setOpen] = useState(null);
  const [reload, setReload] = useState(0);
  useEffect(() => { setSelectedDate(null); setOpen(null); }, [materialId]);
  useEffect(() => {
    const controller = new AbortController();
    setError(false); setGroups(null);
    api.get('/api/v1/deadlines/calendar', { ...courseOptions(controller.signal), params: materialId ? { materialId } : {} })
      .then(({ data }) => { if (!controller.signal.aborted) setGroups(data); })
      .catch(err => { if (!controller.signal.aborted) err.response?.status === 401 ? onUnauthorized() : setError(true); });
    return () => controller.abort();
  }, [materialId, onUnauthorized, reload]);
  const entries = (groups ?? []).flatMap(group => group.entries.filter(entry => entry.status !== 'dismissed').map(entry => ({ ...entry, group })));
  if (!materialId) for (const row of work) if (!row.materialId && !row.done) entries.push({ ...row, index: 0, status: 'confirmed', group: { jobId: row.key }, manual: true });
  const completed = new Set(work.filter(item => item.done).map(item => item.key));
  const first = entries.map(row => row.date ?? row.dateRange?.start ?? row.dateRanges?.[0]?.start).filter(Boolean).sort()[0];
  const currentDay = today();
  const chosenDate = selectedDate ?? ((materialId && first) || currentDay);
  const month = calendarMonth(chosenDate, currentDay, setSelectedDate);
  const { selected, shift, monthLabel, dates } = month;
  const item = (row, key, date) => {
    const done = completed.has([row.group.jobId,row.index,row.date,row.date,row.confirmedTime || '',row.confirmedZone || ''].join(':'));
    const color = row.status === 'confirmed' ? palette.confirmed : palette.pending;
    return <Button key={key} size="small" fullWidth onClick={() => row.manual ? onEdit(row) : setOpen(row)}
      aria-label={`${row.title} · ${row.status === 'confirmed' ? 'Confirmed' : 'Needs review'}${row.dateBasis === 'semester_week' ? ' · Week estimate' : row.dateRange || row.dateRanges?.length ? ' · Exam period' : ''}${date ? ` · ${fullDate(date)}` : ''}`}
      sx={{ display: 'block', textAlign: 'left', textTransform: 'none', overflowWrap: 'anywhere', lineHeight: 1.35,
        bgcolor: color.background, color: color.text, border: `1px solid ${color.border}`, borderRadius: 1.5,
        px: 1, py: 0.75, mb: 0.75, '&:hover': { bgcolor: color.background, filter: 'brightness(0.97)' }, '&:focus-visible': { outline: '2px solid #34475c', outlineOffset: 1 } }}>
      <Box component="span" sx={{ display: 'block', fontSize: 11, fontWeight: 700, textDecoration: done ? 'line-through' : 'none' }}>{row.title} {row.confirmedTime || row.time || ''}</Box>
      <Box component="span" sx={{ display: 'block', fontSize: 10, mt: 0.25 }}>{done ? 'Completed' : row.status === 'confirmed' ? 'Confirmed' : 'Needs review'}{row.dateBasis === 'semester_week' ? ' · Week estimate' : row.dateRange || row.dateRanges?.length ? ' · Period' : ''}</Box>
    </Button>;
  };
  return <Box>
    {materialId && <Button component={Link} to={basePath + '/upcoming'}>Show all syllabi</Button>}
    {error ? <Alert severity="warning" action={<Button onClick={() => setReload(n => n + 1)}>Retry</Button>}>Couldn’t load the calendar.</Alert>
      : groups === null ? <CircularProgress aria-label="Loading calendar" /> : <>
      {!!groups.length && <Box component="details" sx={{ mb: 2 }}>
        <Typography component="summary" sx={{ cursor: 'pointer', fontWeight: 600, fontSize: 14 }}>Review dates and document highlights</Typography>
        {groups.map(group => <Button key={group.jobId} sx={{ display: 'block', textTransform: 'none', overflowWrap: 'anywhere', textAlign: 'left' }}
          onClick={() => setOpen({group})}>{group.title} · {group.entries.filter(row => row.status === 'pending').length} pending</Button>)}
      </Box>}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: '236px minmax(0, 1fr)' }, gap: 2, alignItems: 'start' }}>
        <Paper component="aside" aria-label="Calendar navigation and color guide" sx={{ ...panel, p: 2.5 }}>
          <SmallCalendar entries={entries} month={month} setSelectedDate={setSelectedDate} />
          <Box component="section" aria-labelledby="calendar-color-guide" sx={{ borderTop: '1px solid #e9edf1', mt: 2.5, pt: 2.5 }}>
            <Typography id="calendar-color-guide" component="h3" sx={{ fontSize: 12, fontWeight: 700, mb: 2, color: '#34475c' }}>Calendar guide</Typography>
            {[[palette.pending, 'Needs confirmation', 'Suggestions waiting for your review.'], [palette.confirmed, 'Confirmed', 'Dates you have checked and approved.']].map(([color, title, description]) => <Box key={title} sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.25, mb: 2 }}>
              <Box aria-hidden sx={{ width: 11, height: 11, borderRadius: '3px', bgcolor: color.background, border: `1px solid ${color.border}`, mt: 0.4, flexShrink: 0 }} />
              <Box><Typography sx={{ fontSize: 12, fontWeight: 600, color: '#445267' }}>{title}</Typography><Typography sx={{ fontSize: 11, color: '#8792a0', mt: 0.4, lineHeight: 1.6 }}>{description}</Typography></Box>
            </Box>)}
            <Typography sx={{ fontSize: 11, color: '#8792a0', lineHeight: 1.7 }}>Exam periods span several days. A period does not indicate an exact exam date. Week estimates use your semester start date.</Typography>
            <Button component={Link} to={basePath + '/courses'} size="small" sx={{ px: 0, mt: 1, textTransform: 'none' }}>Set semester dates in Courses</Button>
          </Box>
        </Paper>
        <Paper component="section" aria-label="Expanded month calendar" sx={{ ...panel, overflow: 'hidden' }}>
          <Box sx={{ p: { xs: 2, sm: 2.5 }, borderBottom: '1px solid #e5e9ef', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, flexWrap: 'wrap' }}>
            <Box>
              <Typography component="h2" aria-live="polite" sx={{ color: '#26394e', fontWeight: 800, fontSize: { xs: 24, sm: 28 }, letterSpacing: '-0.6px' }}>{monthLabel}</Typography>
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, flexWrap: 'wrap' }}>
              <Button variant="outlined" size="small" onClick={() => setSelectedDate(today())} sx={{ minHeight: 38, textTransform: 'none', color: '#44576e', borderColor: '#d7dfe8', mr: 0.5 }}>Today</Button>
              <Button variant="outlined" size="small" aria-label="Previous month" onClick={() => shift(-1)} sx={{ minHeight: 38, textTransform: 'none', color: '#44576e', borderColor: '#d7dfe8' }}>‹ Previous</Button>
              <Button variant="outlined" size="small" aria-label="Next month" onClick={() => shift(1)} sx={{ minHeight: 38, textTransform: 'none', color: '#44576e', borderColor: '#d7dfe8' }}>Next ›</Button>
            </Box>
          </Box>
          {!entries.length && <Typography sx={{ px: 2.5, pt: 2, color: '#8792a0', fontSize: 13 }}>No suggestions yet.</Typography>}
          <Box sx={{ overflowX: 'auto' }} tabIndex={0} role="region" aria-label="Month dates and events">
            <Box sx={{ minWidth: 630, display: 'grid', gridTemplateColumns: 'repeat(7,minmax(0,1fr))' }}>
              {weekdays.map(label => <Typography key={label} sx={{ textAlign: 'center', fontSize: 10, fontWeight: 700, color: '#8792a0', textTransform: 'uppercase', letterSpacing: 1, py: 1.5, bgcolor: '#fafbfc', borderBottom: '1px solid #e5e9ef' }}>{label}</Typography>)}
              {dates.map(date => {
                const outside = date.slice(0, 7) !== selected.slice(0, 7), isSelected = date === chosenDate, isToday = date === currentDay;
                return <Box key={date} data-selected={isSelected} sx={{ minHeight: 112, p: 0.75, borderRight: '1px solid #e9edf1', borderBottom: '1px solid #e9edf1',
                  bgcolor: isSelected ? '#f1f5fa' : outside ? '#fafbfc' : 'white', boxShadow: isSelected ? 'inset 0 0 0 1px #b2c4d8' : 'none' }}>
                  <Button aria-label={`Select ${fullDate(date)}`} aria-pressed={isSelected} aria-current={isToday ? 'date' : undefined} onClick={() => setSelectedDate(date)}
                    sx={{ minWidth: 28, width: 28, height: 28, p: 0, mb: 0.5, borderRadius: '50%', fontSize: 11, fontWeight: isSelected || isToday ? 700 : 500,
                      bgcolor: isToday ? '#34475c' : 'transparent', color: isToday ? 'white' : outside ? '#b0b8c3' : '#5b687a', '&:hover': { bgcolor: isToday ? '#26394e' : '#e4edf6' } }}>
                    <Box component="time" dateTime={date}>{Number(date.slice(-2))}</Box>
                  </Button>
                  {entries.filter(row => occursOn(row, date)).map(row => item(row, row.group.jobId + ':' + row.index, date))}
                </Box>;
              })}
            </Box>
          </Box>
        </Paper>
      </Box>
      {entries.some(row => !row.date && !row.dateRange && !row.dateRanges?.length) && <Box sx={{ mt: 2 }}>
        <Typography component="h2" fontWeight={700}>Needs a date</Typography>
        {entries.filter(row => !row.date && !row.dateRange && !row.dateRanges?.length).map(row => item(row, row.group.jobId + ':' + row.index))}
      </Box>}
    </>}
    {open && <SyllabusReview courseId={open.group.courseId} material={{ id: open.group.materialId, title: open.group.title, materialType: open.group.materialType }}
      selectedIndex={open.index} readOnlyStart onUnauthorized={onUnauthorized}
      onClose={() => { setOpen(null); setReload(n => n + 1); onReview?.(); }} />}
  </Box>;
}
