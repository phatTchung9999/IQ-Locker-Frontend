import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert, Box, Button, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, LinearProgress, Paper, Tab, Tabs, Typography } from '@mui/material';
import { api } from '../../utils/api';
import { courseOptions } from '../Courses/courseData';
import { courseError } from '../Courses/CourseDialogs';
import OrganizationReview from './OrganizationReview';
const PdfPreview = lazy(() => import('./PdfPreview'));

export default function MaterialsWorkspace({ basePath, onUnauthorized }) {
  const [items, setItems] = useState([]), [courses, setCourses] = useState([]), [cursor, setCursor] = useState(null);
  const [loading, setLoading] = useState(true), [error, setError] = useState(''), [failures, setFailures] = useState([]);
  const [uploading, setUploading] = useState(false), [progress, setProgress] = useState(0), [dragging, setDragging] = useState(false);
  const [tab, setTab] = useState(window.location.hash.startsWith('#material-') ? 'all' : 'review'), [review, setReview] = useState(null), [busy, setBusy] = useState(false), [notice, setNotice] = useState('');
  const [preview, setPreview] = useState(null);
  const [enabled, setEnabled] = useState(true), [extractionEnabled, setExtractionEnabled] = useState(true), [reload, setReload] = useState(0);
  const input = useRef(null), mutation = useRef(null), alive = useRef(true), locked = useRef(false), unauthorized = useRef(onUnauthorized), next = useRef(null);
  unauthorized.current = onUnauthorized;
  const refresh = useCallback(async (signal, append = false) => {
    const { data } = await api.get('/api/v1/materials', { ...courseOptions(signal), ...(append && next.current ? { params: { before: next.current } } : {}) });
    if (signal?.aborted) return;
    if (!Array.isArray(data.materials)) throw new Error('Invalid materials');
    setItems(old => append ? [...old, ...data.materials.filter(item => !old.some(existing => existing.id === item.id))] : data.materials);
    setCursor(data.nextCursor); next.current = data.nextCursor;
    setEnabled(data.organizationEnabled); setExtractionEnabled(data.processingEnabled);
  }, []);
  useEffect(() => { alive.current = true; return () => { alive.current = false; mutation.current?.abort(); }; }, []);
  useEffect(() => {
    const controller = new AbortController(); setLoading(true); setError('');
    Promise.all([refresh(controller.signal), api.get('/api/v1/courses', courseOptions(controller.signal)).then(({ data }) => {
      if (!controller.signal.aborted) { if (!Array.isArray(data)) throw new Error('Invalid courses'); setCourses(data); }
    })]).catch(err => { if (!controller.signal.aborted) { if (err.response?.status === 401) unauthorized.current?.(); setError(courseError(err, 'Could not load your materials.')); } })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [refresh, reload]);
  useEffect(() => {
    if (loading || cursor || items.length > 50 || !items.some(item => item.state === 'ready' && ((extractionEnabled && ['queued', 'processing', 'not_started'].includes(item.processingStatus)) || (enabled && ['queued', 'processing'].includes(item.organizationState))))) return;
    const controller = new AbortController();
    const timer = setInterval(() => { if (!document.hidden && !locked.current) refresh(controller.signal).catch(err => {
      if (!controller.signal.aborted) { if (err.response?.status === 401) unauthorized.current?.(); setError('Status updates paused. Refresh to try again.'); }
    }); }, 5000);
    return () => { clearInterval(timer); controller.abort(); };
  }, [items, loading, enabled, extractionEnabled, cursor, refresh]);
  useEffect(() => {
    if (!loading && tab === 'all' && /^#material-[a-f0-9]{24}$/.test(window.location.hash)) document.getElementById(window.location.hash.slice(1))?.scrollIntoView?.({ block: 'center' });
  }, [items, loading, tab]);
  const upload = async files => {
    if (locked.current || !courses.length || !files.length) return;
    locked.current = true; setUploading(true); setFailures([]); setError(''); setNotice('');
    const controller = new AbortController(); mutation.current = controller;
    const failed = []; let completed = 0;
    for (const file of files) {
      if (controller.signal.aborted) break;
      try {
        if (!/\.(pdf|txt)$/i.test(file.name) || !file.size || file.size > 20_000_000) throw new Error('Choose PDF or TXT files up to 20 MB.');
        const body = new FormData(); body.append('file', file);
        await api.post('/api/v1/materials', body, { ...courseOptions(controller.signal), timeout: 120000 }); completed++;
      } catch (err) {
        if (controller.signal.aborted) break;
        if (err.response?.status === 401) { unauthorized.current?.(); controller.abort(); break; }
        failed.push(`${file.name}: ${courseError(err, err.message || 'Upload failed. Check the list before retrying.')}`);
      }
      if (alive.current) setProgress(Math.round((completed + failed.length) / files.length * 100));
    }
    if (alive.current && !controller.signal.aborted) {
      setFailures(failed); setNotice(completed ? `${completed} ${completed === 1 ? 'document uploaded' : 'documents uploaded'}.` : '');
      setTab('review'); try { await refresh(controller.signal); } catch { setError('Uploaded documents may be saved. Refresh before retrying.'); }
    }
    locked.current = false; if (alive.current) { setUploading(false); setProgress(0); }
  };
  const download = async (item, open = false) => {
    if (locked.current) return; locked.current = true; setBusy(true); setError('');
    const controller = new AbortController(); mutation.current = controller;
    try {
      const { data } = await api.get(`/api/v1/materials/${item.id}/content?download=1`, { ...courseOptions(controller.signal), responseType: 'blob', timeout: 120000 });
      if (controller.signal.aborted) return;
      if (open) {
        const bytes = new Uint8Array(await data.arrayBuffer());
        if (!controller.signal.aborted) setPreview({ title: item.title, bytes,
          text: item.mediaType === 'text/plain' ? new TextDecoder().decode(bytes) : null });
        return;
      }
      const url = URL.createObjectURL(data), anchor = document.createElement('a'); anchor.href = url; anchor.download = item.originalFilename; anchor.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) { if (!controller.signal.aborted) { if (err.response?.status === 401) unauthorized.current?.(); setError('Could not download this document.'); } }
    finally { locked.current = false; if (alive.current) setBusy(false); }
  };
  const remove = async item => {
    if (locked.current || !window.confirm(`Delete “${item.title}”? This cannot be undone.`)) return;
    locked.current = true; setBusy(true); setError('');
    const controller = new AbortController(); mutation.current = controller;
    try { await api.delete(`/api/v1/materials/${item.id}`, courseOptions(controller.signal)); if (!controller.signal.aborted) await refresh(controller.signal); }
    catch (err) { if (!controller.signal.aborted) { if (err.response?.status === 401) unauthorized.current?.(); setError(courseError(err, 'Could not delete this document.')); } }
    finally { locked.current = false; if (alive.current) setBusy(false); }
  };
  const retryExtraction = async item => {
    if (locked.current) return; locked.current = true; setBusy(true);
    const controller = new AbortController(); mutation.current = controller;
    try { await api.post(`/api/v1/materials/${item.id}/extraction/retry`, {}, courseOptions(controller.signal)); if (!controller.signal.aborted) await refresh(controller.signal); }
    catch (err) { if (!controller.signal.aborted) { if (err.response?.status === 401) unauthorized.current?.(); setError(courseError(err, 'Could not retry text extraction.')); } }
    finally { locked.current = false; if (alive.current) setBusy(false); }
  };
  const visible = items.filter(item => tab === 'all' || (tab === 'organized' ? item.organizationConfirmedAt : !item.organizationConfirmedAt));
  return <Box>
    {error && <Alert severity="error" sx={{ mb: 2 }} action={<Button onClick={() => setReload(n => n + 1)}>Refresh</Button>}>{error}</Alert>}
    {notice && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setNotice('')}>{notice}</Alert>}
    {failures.map((message, index) => <Alert severity="error" key={index} sx={{ mb: 1 }}>{message}</Alert>)}
    {!loading && !courses.length ? <Paper sx={{ p: 4, textAlign: 'center', boxShadow: 'none', border: '1px solid #e2e5e9' }}><Typography sx={{ mb: 2 }}>Create your courses, then upload your materials here.</Typography><Button component={Link} to={`${basePath}/courses`} variant="contained">Go to courses</Button></Paper>
      : <Paper component="button" type="button" disabled={loading || uploading || busy} onClick={() => input.current?.click()}
        onDragOver={event => { event.preventDefault(); setDragging(true); }} onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget)) setDragging(false); }}
        onDrop={event => { event.preventDefault(); setDragging(false); void upload(Array.from(event.dataTransfer.files)); }}
        sx={{ width: '100%', p: { xs: 2.5, sm: 3 }, mb: 2.5, textAlign: 'center', cursor: 'pointer', border: `2px dashed ${dragging ? '#55799d' : '#cbd4df'}`, bgcolor: dragging ? '#eaf1f8' : '#fafbfc', borderRadius: 3, boxShadow: 'none', color: '#34475c', '&:focus-visible': { outline: '3px solid #55799d', outlineOffset: 3 } }}>
        <Typography sx={{ fontSize: 18, fontWeight: 600 }}>{uploading ? 'Uploading your documents…' : 'Drop your materials here'}</Typography><Typography sx={{ fontSize: 13, mt: 1, color: 'text.secondary' }}>or click to browse · PDF or TXT · Up to 20 MB each</Typography>
      </Paper>}
    <input ref={input} type="file" multiple accept=".pdf,.txt,application/pdf,text/plain" aria-label="Upload materials" hidden onChange={event => { const files = Array.from(event.target.files || []); event.target.value = ''; void upload(files); }} />
    {uploading && <LinearProgress variant="determinate" value={progress} aria-label="Upload progress" sx={{ mb: 3 }} />}
    {!loading && (!enabled || !extractionEnabled) && <Alert severity="info" sx={{ mb: 2 }}>Document processing is paused. You can still upload and download your materials.</Alert>}
    <Paper sx={{ border: '1px solid #e2e5e9', borderRadius: 3, boxShadow: 'none', overflow: 'hidden' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', px: 1 }}><Tabs value={tab} onChange={(_, value) => setTab(value)} variant="scrollable"><Tab value="review" label="Needs review" /><Tab value="organized" label="Organized" /><Tab value="all" label="All materials" /></Tabs><Button disabled={loading || uploading || busy} onClick={() => setReload(n => n + 1)}>Refresh</Button></Box>
      {loading ? <Box sx={{ p: 5, textAlign: 'center' }}><CircularProgress size={28} aria-label="Loading materials" /></Box>
        : !visible.length ? <Typography sx={{ p: 5, textAlign: 'center', color: 'text.secondary' }}>{tab === 'review' ? 'No documents waiting for review.' : 'No documents here yet.'}</Typography>
          : visible.map(item => <Box key={item.id} id={`material-${item.id}`} sx={{ p: 2.5, borderTop: '1px solid #e8ebef', display: 'flex', gap: 2, justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
            <Box sx={{ minWidth: 0, flex: '1 1 220px' }}><Typography sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{item.title}</Typography><Typography sx={{ mt: 0.5, fontSize: 12, color: 'text.secondary' }}>{item.course ? courses.find(course => course.id === item.course)?.name || 'Course' : 'Unsorted'} · {(item.sizeBytes / 1000).toFixed(1)} KB</Typography>
              {!!item.topics?.length && <Typography variant="caption" component="div">{item.topics.join(' · ')}</Typography>}
              <Chip size="small"  sx={{ mt: 1, bgcolor: item.organizationConfirmedAt ? '#d9f2df' : '#fff0b3' }} label={item.organizationConfirmedAt ? 'Organized' : item.state !== 'ready' ? 'Upload / cleanup pending' : item.processingStatus === 'failed' ? 'Text extraction needs attention' : item.processingStatus !== 'ready' ? 'Extracting text…' : ['queued', 'processing'].includes(item.organizationState) ? 'Preparing suggestions…' : 'Ready to review'} />
            </Box>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
              {!item.organizationConfirmedAt && <Button variant="outlined" disabled={busy || uploading || item.state !== 'ready' || item.processingStatus !== 'ready'} onClick={() => setReview(item)}>Review</Button>}
              {item.organizationConfirmedAt && <Button component={Link} to={`${basePath}/courses/${item.course}${item.folder ? `/folders/${item.folder}` : ''}`}>Open folder</Button>}
              {item.canRetryExtraction && <Button disabled={busy || uploading} onClick={() => void retryExtraction(item)}>Retry text</Button>}
              <Button disabled={busy || uploading || item.state !== 'ready'} onClick={() => void download(item, true)}>Preview</Button><Button disabled={busy || uploading || item.state !== 'ready'} onClick={() => void download(item)}>Download</Button><Button color="error" disabled={busy || uploading || item.state === 'uploading'} onClick={() => void remove(item)}>Delete</Button>
            </Box>
          </Box>)}
      {cursor && <Box sx={{ p: 2, textAlign: 'center' }}><Button disabled={busy || loading} onClick={async () => { if (locked.current) return; locked.current = true; setBusy(true); const controller = new AbortController(); mutation.current = controller; try { await refresh(controller.signal, true); } catch (err) { if (!controller.signal.aborted) { if (err.response?.status === 401) unauthorized.current?.(); setError('Could not load more materials.'); } } finally { locked.current = false; if (alive.current) setBusy(false); } }}>Load more</Button></Box>}
    </Paper>
    {review && <OrganizationReview material={review} courses={courses} onUnauthorized={onUnauthorized} onClose={() => setReview(null)} onSaved={() => { setReview(null); setNotice('Document organized.'); setReload(n => n + 1); }} />}
    {preview && <Dialog open fullWidth maxWidth="md" onClose={() => setPreview(null)} aria-labelledby="workspace-preview-title"><DialogTitle id="workspace-preview-title" sx={{ overflowWrap: 'anywhere' }}>{preview.title}</DialogTitle><DialogContent dividers>
      {preview.text !== null ? <Box component="pre" sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', fontFamily: 'inherit' }}>{preview.text}</Box>
        : <Suspense fallback={<CircularProgress aria-label="Loading PDF viewer" />}><PdfPreview bytes={preview.bytes} /></Suspense>}
    </DialogContent><DialogActions><Button onClick={() => setPreview(null)}>Close</Button></DialogActions></Dialog>}
  </Box>;
}
