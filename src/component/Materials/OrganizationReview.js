import { useEffect, useRef, useState } from 'react';
import { Alert, Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, TextField, Typography } from '@mui/material';
import { api } from '../../utils/api';
import { courseOptions } from '../Courses/courseData';
import { courseError } from '../Courses/CourseDialogs';

export default function OrganizationReview({ material, courses, onClose, onSaved, onUnauthorized }) {
  const [result, setResult] = useState(null), [error, setError] = useState(''), [busy, setBusy] = useState(false);
  const [topics,setTopics] = useState('');
  const [title, setTitle] = useState(material.title), [course, setCourse] = useState(material.course || ''), [kind, setKind] = useState('');
  const [state, setState] = useState('loading'), [canRetry, setCanRetry] = useState(false);
  const action = useRef(null), locked = useRef(false), unauthorized = useRef(onUnauthorized);
  unauthorized.current = onUnauthorized;
  const endpoint = `/api/v1/materials/${encodeURIComponent(material.id)}/organization`;
  const [reload, setReload] = useState(0);
  useEffect(() => {
    const controller = new AbortController(); let timer;
    setError(''); setState('loading');
    const load = async () => {
      try {
        let data;
        try { ({ data } = await api.get(endpoint, courseOptions(controller.signal))); }
        catch (err) {
          if (err.response?.status !== 404) throw err;
          ({ data } = await api.post(endpoint, {}, courseOptions(controller.signal)));
        }
        if (controller.signal.aborted) return;
        setState(data.processingEnabled === false && data.state !== 'ready' ? 'paused' : data.state);
        setCanRetry(data.canRetry);
        if (data.state === 'ready') {
          const response = await api.get(endpoint + '/results', { ...courseOptions(controller.signal), params: { extractionId: data.extractionId } });
          if (controller.signal.aborted) return;
          const row = response.data;
          if (!row.suggestion?.documentType || !row.suggestion?.title) throw new Error('Invalid suggestions');
          setResult(row);
          setTopics((row.suggestion.topics || []).map(t=>t.quote).join('; '));
          setTitle(row.suggestion.title.value || material.title);
          setKind(row.suggestion.documentType.value === 'unsure' ? '' : row.suggestion.documentType.value);
          const proposed = row.suggestion.course?.value;
          setCourse(material.course || (courses.some(item => item.id === proposed) ? proposed : ''));
        } else if (data.processingEnabled !== false && ['queued', 'processing'].includes(data.state)) timer = setTimeout(load, 5000);
      } catch (err) {
        if (!controller.signal.aborted) {
          if (err.response?.status === 401) unauthorized.current?.();
          setError(courseError(err, 'Could not load suggestions. Please try again.')); setState('error');
        }
      }
    };
    void load();
    return () => { controller.abort(); clearTimeout(timer); action.current?.abort(); };
  }, [endpoint, reload, material.title, material.course, courses]);

  const save = async (event) => {
    event.preventDefault();
    if (locked.current || !result || !course || !kind || !title.trim() || title.trim().length > 160) return;
    locked.current = true; setBusy(true); setError('');
    const controller = new AbortController(); action.current = controller;
    try {
      await api.post(endpoint + '/review', { jobId: result.id, extractionId: result.extractionId, courseId: course, documentType: kind, title: title.trim(), ...(topics.trim() ? {topics: topics.split(';').map(t=>t.trim()).filter(Boolean)} : {}) }, courseOptions(controller.signal));
      if (!controller.signal.aborted) onSaved();
    } catch (err) {
      if (!controller.signal.aborted) { if (err.response?.status === 401) unauthorized.current?.(); setError(courseError(err, 'Could not organize this document.')); }
    } finally { locked.current = false; if (!controller.signal.aborted) setBusy(false); }
  };
  const retry = async () => {
    if (locked.current) return;
    locked.current = true; setBusy(true); setError('');
    const controller = new AbortController(); action.current = controller;
    try { await api.post(endpoint + '/retry', {}, courseOptions(controller.signal)); if (!controller.signal.aborted) setReload(n => n + 1); }
    catch (err) { if (!controller.signal.aborted) { if (err.response?.status === 401) unauthorized.current?.(); setError(courseError(err, 'Could not retry suggestions.')); } }
    finally { locked.current = false; if (!controller.signal.aborted) setBusy(false); }
  };
  const sources = result ? [...result.suggestion.title.sources, ...result.suggestion.documentType.sources, ...(result.suggestion.course?.sources || []), ...(result.suggestion.topics || [])]
    .filter((source, index, all) => all.findIndex(item => item.chunk === source.chunk && item.start === source.start && item.end === source.end) === index) : [];
  return <Dialog open fullWidth maxWidth="sm" onClose={() => { if (!locked.current) onClose(); }} aria-labelledby="organization-title">
    <Box component="form" onSubmit={save}>
      <DialogTitle id="organization-title">Review organization<Typography sx={{ fontSize: 13, color: 'text.secondary', mt: 1, overflowWrap: 'anywhere' }}>{material.originalFilename}</Typography></DialogTitle>
      <DialogContent dividers sx={{ display: 'grid', gap: 2.5 }}>
        {error && <Alert severity="error">{error}</Alert>}
        {state === 'paused' ? <Alert severity="info">Organization suggestions are paused. Your document is safely stored.</Alert>
          : state === 'failed' ? <Alert severity="warning">We couldn’t prepare suggestions. Your original is still available.</Alert>
          : !result && state !== 'error' ? <Box role="status" sx={{ display: 'flex', alignItems: 'center', gap: 2, py: 3 }}><CircularProgress size={24} />Preparing suggestions…</Box> : null}
        {result && <>
          {result.duplicateTitle && <Alert severity="warning">You already have an identical file named {result.duplicateTitle}. Check the original before saving another copy.</Alert>}
          {(result.suggestion.documentType.value === 'unsure' || !course) && <Alert severity="info">Choose any missing details before confirming.</Alert>}
          <TextField label="Title" required fullWidth value={title} onChange={event => setTitle(event.target.value)} disabled={busy} slotProps={{ htmlInput: { maxLength: 160 } }} />
          <Button size="small" sx={{ justifySelf: 'start', mt: -2 }} disabled={busy} onClick={() => setTitle(material.title)}>Use original title</Button>
          <TextField fullWidth label="Topics" helperText="Separate up to eight topics with a semicolon" value={topics} disabled={busy} onChange={e=>setTopics(e.target.value)} />
          <TextField select required fullWidth label="Course"  value={course} onChange={event => setCourse(event.target.value)} disabled={busy || Boolean(material.course)}>
            <MenuItem value="">Choose a course</MenuItem>{courses.map(item => <MenuItem key={item.id} value={item.id}>{item.name}{item.code ? ` · ${item.code}` : ''}</MenuItem>)}
          </TextField>
          <TextField select required fullWidth label="Document type" value={kind} onChange={event => setKind(event.target.value)} disabled={busy}>
            <MenuItem value="">Choose a type</MenuItem>{[['syllabus', 'Syllabus'], ['assignment', 'Assignment'], ['lecture', 'Lecture notes'], ['quiz', 'Quiz'], ['exam', 'Exam'], ['other', 'Other']].map(([value, label]) => <MenuItem key={value} value={value}>{label}</MenuItem>)}
          </TextField>
          <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>Destination: {courses.find(item => item.id === course)?.name || 'Choose a course'} / {{ syllabus: 'Syllabus', assignment: 'Course root', lecture: 'Lectures', quiz: 'Quizzes', exam: 'Exams', other: 'Course root' }[kind] || 'Choose a type'}</Typography>
          {sources.length > 0 && <Box component="details"><Box component="summary" sx={{ cursor: 'pointer', fontSize: 13 }}>View source evidence</Box>{sources.map((source, index) => <Typography component="blockquote" key={index} sx={{ mx: 0, my: 1.5, pl: 2, borderLeft: '3px solid #cbd5df', fontSize: 13, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{source.quote}</Typography>)}</Box>}
          {['assignment', 'syllabus'].includes(kind) && <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>{kind === 'assignment' ? 'Assignment' : 'Syllabus'} analysis starts after confirmation when processing is available.</Typography>}
        </>}
      </DialogContent>
      <DialogActions sx={{ p: 2.5 }}><Button disabled={busy} onClick={onClose}>Not now</Button>
        {state === 'error' && <Button onClick={() => setReload(n => n + 1)}>Try again</Button>}
        {state === 'failed' && canRetry && <Button disabled={busy} onClick={retry}>Retry suggestions</Button>}
        {result && <Button type="submit" variant="contained" disabled={busy || !course || !kind || !title.trim()}>{busy ? 'Organizing…' : 'Confirm & organize'}</Button>}
      </DialogActions>
    </Box>
  </Dialog>;
}
