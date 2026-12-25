import { useEffect, useRef, useState } from 'react';
import { Alert, Box, Button, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, Paper, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Typography } from '@mui/material';
import { api } from '../../utils/api';
import { courseOptions } from '../Courses/courseData';

const message = (error, fallback) => typeof error.response?.data?.message === 'string' ? error.response.data.message : fallback;
export default function UserManagement({ user, onUnauthorized, onUserUpdate }) {
  const [search, setSearch] = useState(''), [query, setQuery] = useState(''), [page, setPage] = useState(1);
  const [data, setData] = useState(null), [loading, setLoading] = useState(true), [error, setError] = useState('');
  const [reload, setReload] = useState(0), [change, setChange] = useState(null), [saving, setSaving] = useState(false), [saveError, setSaveError] = useState('');
  const [notice, setNotice] = useState(''), [denied, setDenied] = useState(false);
  const callbacks = useRef({ onUnauthorized, onUserUpdate }); callbacks.current = { onUnauthorized, onUserUpdate };
  const mutation = useRef(null), locked = useRef(false);
  useEffect(() => () => mutation.current?.abort(), []);
  useEffect(() => {
    if (search.trim() === query) return;
    const timer = setTimeout(() => { setQuery(search.trim()); setPage(1); }, 300);
    return () => clearTimeout(timer);
  }, [search, query]);
  useEffect(() => {
    if (user.role !== 'admin' || denied) return;
    const controller = new AbortController(); setLoading(true); setError('');
    api.get('/api/v1/admin/users', { ...courseOptions(controller.signal), params: { search: query, page, limit: 20 } }).then(({ data: result }) => {
      if (controller.signal.aborted) return;
      if (!Array.isArray(result?.users) || !Number.isInteger(result.total) || result.total < 0 || !result.users.every(item => typeof item.id === 'string' && typeof item.fullname === 'string' && typeof item.email === 'string' && ['user', 'admin'].includes(item.role))) throw new Error('Invalid user response');
      const lastPage = Math.max(1, Math.ceil(result.total / 20));
      if (page > lastPage) { setPage(lastPage); return; }
      setData(result);
    }).catch(error => {
      if (controller.signal.aborted) return;
      if (error.response?.status === 401) callbacks.current.onUnauthorized();
      else if (error.response?.status === 403) setDenied(true);
      else setError(message(error, 'Could not load users. Please try again.'));
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [query, page, reload, user.role, denied]);
  useEffect(() => {
    if (!denied) return;
    const controller = new AbortController();
    api.get('/api/v1/user/me', courseOptions(controller.signal)).then(({ data }) => {
      if (!controller.signal.aborted && typeof data?.fullname === 'string' && data.email === user.email && ['user', 'admin'].includes(data.role)) callbacks.current.onUserUpdate?.(data);
    }).catch(() => {});
    return () => controller.abort();
  }, [denied, user.email]);
  const save = async () => {
    if (!change || locked.current) return;
    locked.current = true; setSaving(true); setSaveError('');
    const controller = new AbortController(); mutation.current = controller;
    try {
      const { data: updated } = await api.patch(`/api/v1/admin/users/${encodeURIComponent(change.id)}/role`, { role: change.nextRole }, courseOptions(controller.signal));
      if (controller.signal.aborted) return;
      if (updated?.id !== change.id || updated.role !== change.nextRole) throw new Error('Invalid role response');
      setNotice(`${change.fullname} is now ${change.nextRole === 'admin' ? 'an admin' : 'a user'}.`);
      setChange(null); setReload(value => value + 1);
    } catch (error) {
      if (controller.signal.aborted) return;
      if (error.response?.status === 401) callbacks.current.onUnauthorized();
      else if (error.response?.status === 403) { setChange(null); setDenied(true); }
      else setSaveError(message(error, 'Could not update this role. Please try again.'));
    } finally { locked.current = false; mutation.current = null; if (!controller.signal.aborted) setSaving(false); }
  };
  if (user.role !== 'admin' || denied) return <Alert severity="warning">Administrator access is required.</Alert>;
  const pending = loading || search.trim() !== query;
  return <Box sx={{ display: 'grid', gap: 2 }}>
    {notice && <Alert severity="success" onClose={() => setNotice('')}>{notice}</Alert>}
    <TextField label="Search users" placeholder="Name or email" value={search} onChange={event => setSearch(event.target.value)} disabled={saving} fullWidth slotProps={{ htmlInput: { maxLength: 100 } }} sx={{ maxWidth: 480, '& .MuiOutlinedInput-root': { borderRadius: 2, bgcolor: '#fff' } }} />
    {error && <Alert severity="error" action={<Button color="inherit" onClick={() => setReload(value => value + 1)}>Retry</Button>}>{error}</Alert>}
    <Paper elevation={0} sx={{ minWidth: 0, border: '1px solid #e0e5eb', borderRadius: 3, overflow: 'hidden' }}>
      {pending ? <Box sx={{ p: 6, textAlign: 'center' }}><CircularProgress size={28} aria-label="Loading users" /></Box> : !error && data?.users.length === 0 ? <Typography sx={{ p: 5, textAlign: 'center', color: '#718091' }}>No users found.</Typography> : !error && data && <>
        <TableContainer><Table aria-label="Users" sx={{ minWidth: 620 }}>
          <TableHead sx={{ bgcolor: '#f7f9fb' }}><TableRow><TableCell>Name</TableCell><TableCell>Email</TableCell><TableCell>Role</TableCell><TableCell align="right">Actions</TableCell></TableRow></TableHead>
          <TableBody>{data.users.map(item => <TableRow key={item.id} hover>
            <TableCell sx={{ maxWidth: 260, overflowWrap: 'anywhere', fontWeight: 500 }}>{item.fullname}{item.email === user.email && <Typography component="span" sx={{ ml: 1, color: '#8b97a5', fontSize: 11 }}>You</Typography>}</TableCell>
            <TableCell sx={{ maxWidth: 320, overflowWrap: 'anywhere', color: '#718091' }}>{item.email}</TableCell>
            <TableCell><Chip size="small" label={item.role === 'admin' ? 'Admin' : 'User'} sx={{ fontWeight: 600, bgcolor: item.role === 'admin' ? '#e2ebf5' : '#edf0f3', color: '#34475c' }} /></TableCell>
            <TableCell align="right">{item.email === user.email ? <Typography sx={{ fontSize: 12, color: '#8b97a5' }}>Current account</Typography> : <Button size="small" disabled={saving} aria-label={`Change role for ${item.email}`} onClick={() => { setChange({ ...item, nextRole: item.role === 'admin' ? 'user' : 'admin' }); setSaveError(''); }} sx={{ textTransform: 'none', whiteSpace: 'nowrap', color: '#496788' }}>Change role</Button>}</TableCell>
          </TableRow>)}</TableBody>
        </Table></TableContainer>
        <Box sx={{ p: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1, borderTop: '1px solid #edf0f3', flexWrap: 'wrap' }}>
          <Typography sx={{ fontSize: 12, color: '#718091' }}>{data.total} {data.total === 1 ? 'user' : 'users'} · Page {page} of {Math.max(1, Math.ceil(data.total / 20))}</Typography>
          <Box sx={{ display: 'flex', gap: 1 }}><Button disabled={page === 1 || saving} onClick={() => setPage(value => value - 1)}>Previous</Button><Button disabled={page * 20 >= data.total || saving} onClick={() => setPage(value => value + 1)}>Next</Button></Box>
        </Box>
      </>}
    </Paper>
    <Dialog open={Boolean(change)} onClose={() => { if (!locked.current) setChange(null); }} fullWidth maxWidth="xs" aria-labelledby="role-change-title">
      <DialogTitle id="role-change-title">Change role to {change?.nextRole === 'admin' ? 'Admin' : 'User'}?</DialogTitle>
      <DialogContent>{saveError && <Alert severity="error" sx={{ mb: 2 }}>{saveError}</Alert>}<Typography sx={{ fontSize: 14, color: '#657487', overflowWrap: 'anywhere' }}>{change?.email}</Typography><Typography sx={{ mt: 2, fontSize: 14 }}>{change?.nextRole === 'admin' ? 'This account will be able to manage users and change their roles.' : 'This account will lose access to user management.'}</Typography></DialogContent>
      <DialogActions sx={{ p: 2.5 }}><Button disabled={saving} onClick={() => setChange(null)}>Cancel</Button><Button variant="contained" disableElevation disabled={saving} onClick={save} sx={{ bgcolor: '#34475c', textTransform: 'none' }}>{saving ? 'Saving…' : 'Confirm change'}</Button></DialogActions>
    </Dialog>
  </Box>;
}
