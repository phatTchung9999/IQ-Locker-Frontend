import { useEffect, useRef, useState } from 'react';
import { Alert, Box, Button, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, TextField, Typography } from '@mui/material';
import { api } from '../../utils/api';
import { courseOptions } from '../Courses/courseData';

const location = source => source.page != null ? `Page ${source.page}` : source.lineStart == null ? 'Source excerpt' : `Lines ${source.lineStart}–${source.lineEnd}`;

export default function SyllabusReview({ courseId, material, onClose, onUnauthorized, selectedIndex, readOnlyStart = false }) {
  const endpoint = `/api/v1/courses/${encodeURIComponent(courseId)}/materials/${encodeURIComponent(material.id)}/analysis`;
  const [job, setJob] = useState(null);
  const [facts, setFacts] = useState([]);
  const [rows, setRows] = useState(null);
  const [exactDates, setExactDates] = useState({});
  const [timing, setTiming] = useState({});
  const [dates, setDates] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(true);
  const [refresh, setRefresh] = useState(0);
  const request = useRef(null);
  const unauthorized = useRef(onUnauthorized); unauthorized.current = onUnauthorized;

  useEffect(() => {
    const controller = new AbortController(); request.current = controller;
    const options = courseOptions(controller.signal);
    let timer;
    async function update(start) {
      try {
        const { data } = start ? await api.post(endpoint, {}, options) : await api.get(endpoint, options);
        if (controller.signal.aborted) return;
        setJob(data);
        if (data.state === 'ready') {
          const response = await api.get(endpoint + '/results', { ...options, params: { extractionId: data.extractionId } });
          if (!controller.signal.aborted) { setRows(response.data.suggestions); setFacts(response.data.facts || []); }
        } else if (['queued', 'processing'].includes(data.state)) timer = setTimeout(() => update(false), 5000);
      } catch (err) {
        if (!controller.signal.aborted) {
          if (err.response?.status === 401) unauthorized.current?.();
          else if (err.response?.data?.code === 'pdf_layout_missing') setError(err.response.data.message);
          else setError('Couldn’t load syllabus analysis. Close and reopen to try again.');
        }
      } finally { if (!controller.signal.aborted) setBusy(false); }
    }
    void update(refresh === 0 && !readOnlyStart);
    return () => { controller.abort(); clearTimeout(timer); request.current?.abort(); };
  }, [endpoint, refresh, readOnlyStart]);

  const act = async (suffix, payload, apply) => {
    if (busy || request.current?.signal.aborted) return;
    const signal = request.current.signal;
    setBusy(true); setError('');
    try {
      const { data } = await api.post(endpoint + suffix, payload, courseOptions(signal));
      if (!signal.aborted) apply(data);
    } catch (err) {
      if (!signal.aborted) {
        if (err.response?.status === 401) onUnauthorized?.();
        else setError(err.response?.data?.message || 'Couldn’t save. Please try again.');
      }
    } finally { if (!signal.aborted) setBusy(false); }
  };
  const review = (row, status, date, period) => act('/review', { jobId: job.id, index: row.index, status, date, ...(date && timing[row.index]?.time ? timing[row.index] : {}), ...(period ? { period: true, ...(row.semesterContext ? { semesterStartDate: row.semesterContext.startDate } : {}) } : {}) },
    decision => {
      setRows(previous => previous.map(item => item.index === row.index ? { ...item, status: decision.status, confirmedDate: decision.date, confirmedTime: decision.time, confirmedZone: decision.zone, confirmedRange: decision.dateRange, confirmedRanges: decision.dateRanges, ...(decision.dateBasis ? { dateBasis: decision.dateBasis, semesterContext: decision.semesterContext } : {}) } : item));
      setExactDates(previous => ({ ...previous, [row.index]: false }));
      setDates(previous => ({ ...previous, [row.index]: undefined }));
    });

  return <Dialog open fullWidth maxWidth="md" onClose={onClose} aria-labelledby="syllabus-review-title">
    <DialogTitle id="syllabus-review-title" sx={{ pb: 1.5 }}>
      {material.materialType === 'assignment' ? 'Review assignment' : 'Review syllabus'}
      <Typography component="span" display="block" variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>{material.title}</Typography>
    </DialogTitle>
    <DialogContent dividers>
      {rows?.length > 0 && <Typography role="status" variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        {rows.filter(row => row.status === 'pending').length} of {rows.length} to review
      </Typography>}
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {busy && <CircularProgress size={22} aria-label="Loading syllabus analysis" />}
      {job?.state === 'queued' && <Typography role="status">Analysis queued.</Typography>}
      {job?.state === 'processing' && <Typography role="status">Analyzing syllabus…</Typography>}
      {job?.state === 'failed' && <Alert severity="warning">Analysis failed. {job.canRetry && <Button disabled={busy} onClick={() => act('/retry', {}, data => {
        setJob(data);
        setRefresh(value => value + 1);
      })}>Retry analysis</Button>}</Alert>}
      {facts.length > 0 && <details><summary>Document highlights ({facts.length})</summary>
        {facts.map(({ kind, confidence, source }, i) => <Box key={i} sx={{ my: 1, overflowWrap: 'anywhere' }}>
          <Typography variant="caption">{kind} · {location(source)} · {Math.round(confidence * 100)}% rule score</Typography>
          <Typography variant="body2">{source.quote}</Typography>
        </Box>)}
      </details>}
      {rows?.length === 0 && <Typography>No deadlines found.</Typography>}
      {rows?.filter(row => selectedIndex == null || selectedIndex === row.index).map(row => {
        const date = dates[row.index] ?? row.confirmedDate ?? row.date ?? '';
        const weekEstimate = row.dateBasis === 'semester_week';
        const period = (row.kind === 'exam' || weekEstimate) && (row.confirmedRange || (!row.confirmedDate && row.dateRange));
        const periods = row.confirmedRanges?.length ? row.confirmedRanges : !row.confirmedDate ? row.dateRanges || [] : [];
        const hasPeriod = Boolean(period || periods.length);
        const choosingExact = Boolean(exactDates[row.index]);

        const savedDate = row.confirmedDate ?? row.date;
        const needsDate = !hasPeriod && !savedDate;
        const statusLabel = row.status === 'pending' ? (needsDate ? 'Needs a date' : 'To review') : row.status === 'confirmed' ? 'Confirmed' : 'Dismissed';
        return <Box key={row.index} sx={{ border: '1px solid #e2e5e9', borderRadius: 2, p: 2, mb: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, justifyContent: 'space-between', flexWrap: 'wrap' }}>
            <Typography component="h3" fontWeight={700} sx={{ overflowWrap: 'anywhere' }}>{row.title}</Typography>
            <Chip size="small" variant="outlined" label={statusLabel} color={row.status === 'confirmed' ? 'success' : needsDate && row.status === 'pending' ? 'warning' : 'default'} />
          </Box>
          <Typography fontWeight={600} sx={{ mt: 1 }}>
            {weekEstimate && period ? `Week ${row.semesterContext?.week} estimate · ${period.start} – ${period.end}` : periods.length ? `Exam periods · ${periods.map(range => `${range.start} – ${range.end}`).join(' · ')}` : period ? `Exam period · ${period.start} – ${period.end}` :
              savedDate || (row.dateRange ? `${row.dateRange.start} – ${row.dateRange.end}` : row.originalDateText?.some(text => /^Week \d+$/.test(text)) ? `${row.originalDateText.join(' · ')} · Date not specified` : 'Date not specified')}
          </Typography>
          {hasPeriod && <Typography variant="body2" color="text.secondary">{weekEstimate ? `Based on ${row.semesterContext?.name} starting ${row.semesterContext?.startDate}. Exact day not specified.` : 'Exact day and time TBD'}</Typography>}
          {typeof row.confidence === 'number' && <Typography variant="caption">{row.kind} · {Math.round(row.confidence * 100)}% rule score · Check against the source</Typography>}
          {row.flags.length > 0 && <Typography variant="body2" color="text.secondary">{row.flags.map(flag => flag.replace(/_/g, ' ')).join(' · ')}</Typography>}
          {row.confirmedTime && <Typography variant="body2">Confirmed at {row.confirmedTime} ({row.confirmedZone})</Typography>}
          {row.time && <Typography variant="body2" color="text.secondary">Source time: {row.time}{row.timezone ? ` (${row.timezone})` : ' (timezone unspecified)'}</Typography>}
          {row.related?.map(item => <Alert severity="warning" key={item.material + ':' + item.index}>
            {item.changes?.length ? 'Possible revision · Check ' + item.changes.join(', ') : 'Possible duplicate'}.
            {' '}Previously confirmed in another document: {item.title} · {item.date} {item.time} {item.zone}. Confirming here keeps both records.
          </Alert>)}
          {row.history?.length > 0 && <details><summary>Review history</summary>{row.history.map((h, i) => <Typography key={i} variant="body2">{new Date(h.at).toLocaleString()} · {h.status} {h.date || h.periods.map(p => p.start + ' – ' + p.end).join(', ')}</Typography>)}</details>}
          <Box component="details" sx={{ mt: 1, '& summary': { cursor: 'pointer', color: 'primary.main', py: 0.5, fontSize: 14 } }}>
            <summary>View sources{row.sources[0] ? ` · ${location(row.sources[0])}` : ''}</summary>
            {[...row.sources, ...row.contextSources].map((source, index) => <Box component="blockquote" key={index} sx={{ mx: 0, my: 1, pl: 1.5, borderLeft: '2px solid #ccd7e3', overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' }}>
              <Typography variant="body2">{source.quote}</Typography>
              <Typography variant="caption" color="text.secondary">{index >= row.sources.length ? 'Context · ' : ''}{location(source)}</Typography>
            </Box>)}
          </Box>
          <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap', mt: 1.5 }}>
            {choosingExact ? <>
              <TextField type="date" label="Deadline date" autoFocus size="small" value={date} disabled={busy} slotProps={{ inputLabel: { shrink: true } }}
                onChange={event => setDates(previous => ({ ...previous, [row.index]: event.target.value }))} />
              <TextField type="time" size="small" label="Optional time" slotProps={{inputLabel:{shrink:true}}} value={timing[row.index]?.time || ''}
                onChange={e=>setTiming({...timing,[row.index]:{...timing[row.index],time:e.target.value}})}/>
              {timing[row.index]?.time && <TextField label="IANA time zone" placeholder="America/New_York" size="small" value={timing[row.index]?.zone || ''}
                onChange={e=>setTiming({...timing,[row.index]:{...timing[row.index],zone:e.target.value}})}/>}
              <Button variant="contained" disabled={busy || !date || (Boolean(timing[row.index]?.time) && !timing[row.index]?.zone)} onClick={() => review(row, 'confirmed', date)}>Confirm date</Button>
              <Button onClick={() => { setExactDates(previous => ({ ...previous, [row.index]: false })); setDates(previous => ({ ...previous, [row.index]: undefined })); }} disabled={busy}>Cancel edit</Button>
            </> : <>
              {hasPeriod && !row.confirmedRange && !row.confirmedRanges?.length && <Button variant="contained" disabled={busy} onClick={() => review(row, 'confirmed', undefined, true)}>{weekEstimate ? 'Confirm week' : periods.length ? 'Confirm periods' : 'Confirm period'}</Button>}
              {!hasPeriod && savedDate && row.status !== 'confirmed' && <Button variant="contained" disabled={busy} onClick={() => review(row, 'confirmed', savedDate)}>Confirm date</Button>}
              <Button variant={needsDate ? 'contained' : 'text'} disabled={busy} onClick={() => { setTiming({...timing,[row.index]:{time:row.confirmedTime || '', zone:row.confirmedZone || ''}}); setExactDates(previous => ({ ...previous, [row.index]: true })); }}>
                {hasPeriod || needsDate ? 'Enter exact date' : 'Edit date'}
              </Button>
              {row.status !== 'dismissed' && <Button color="inherit" disabled={busy} onClick={() => review(row, 'dismissed')}>Dismiss</Button>}
            </>}
          </Box>
        </Box>;
      })}
    </DialogContent>
    <DialogActions><Button onClick={onClose}>Close</Button></DialogActions>
  </Dialog>;
}
