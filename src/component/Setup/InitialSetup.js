import SemesterStartDateField from './SemesterStartDateField';
import AcademicDetailsFields from '../Profile/AcademicDetailsFields';
import { useEffect, useRef, useState } from 'react';
import { Alert, Box, Button, CircularProgress, IconButton, LinearProgress, Paper, Popover, SvgIcon, TextField, Typography } from '@mui/material';
import WelcomeCelebration from './WelcomeCelebration';
import { api } from '../../utils/api';

export default function InitialSetup({ user, onComplete, onLogout }) {
  const [step, setStep] = useState(0);
  const [dateHelpAnchor, setDateHelpAnchor] = useState(null);
  const [school, setSchool] = useState(user.school || '');
  const [major, setMajor] = useState(user.major || '');
  const [graduationYear, setGraduationYear] = useState(user.graduationYear?.toString() || '');
  const [semester, setSemester] = useState(user.setupSemester || '');
  const [startDate, setStartDate] = useState('');
  const [loaded, setLoaded] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const heading = useRef(null);
  useEffect(() => { heading.current?.focus(); }, [step]);
  const locked = useRef(false), request = useRef(null), logout = useRef(onLogout);
  logout.current = onLogout;
  const options = signal => ({ headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }, signal });
  useEffect(() => {
    const controller = new AbortController(); request.current = controller;
    setError('');
    api.get('/api/v1/semesters', options(controller.signal)).then(({ data }) => {
      if (controller.signal.aborted) return;
      if (!Array.isArray(data)) throw new Error('Invalid semester response');
      const saved = data.find(item => item.name === user.setupSemester) || data.find(item => item.startDate) || data[0];
      if (saved) { setSemester(saved.name); setStartDate(saved.startDate || ''); }
      setLoaded(true);
    }).catch(err => {
      if (controller.signal.aborted) return;
      if (err.response?.status === 401) logout.current();
      else setError('Could not load your semester settings. Please retry.');
    });
    return () => request.current?.abort();
  }, [retry, user.setupSemester]);
  const submit = async event => {
    event.preventDefault();
    if (locked.current) return;
    setError('');
    if (step === 1 && (!school.trim() || !major.trim() || /^(undecided|undeclared)$/i.test(major.trim()) || !/^\d{4}$/.test(graduationYear) || Number(graduationYear) < new Date().getFullYear() || Number(graduationYear) > 2200)) { setError('Enter your school, major and expected graduation year.'); return; }
    if (step < 2) { setStep(step + 1); return; }
    if (!school.trim() || !major.trim() || !semester.trim() || !startDate || !graduationYear) { setError('Complete each field before continuing.'); return; }
    locked.current = true; setBusy(true);
    const controller = new AbortController(); request.current = controller;
    try {
      const { data } = await api.put('/api/v1/user/setup', { school: school.trim(), major: major.trim(), graduationYear: Number(graduationYear), semester: semester.trim(), startDate }, options(controller.signal));
      if (controller.signal.aborted) return;
      if (data?.setupCompleted !== true || typeof data.fullname !== 'string' || typeof data.email !== 'string') throw new Error('Invalid setup response');
      onComplete(data);
    } catch (err) {
      if (controller.signal.aborted) return;
      if (err.response?.status === 401) onLogout();
      else setError(typeof err.response?.data?.message === 'string' ? err.response.data.message : 'We couldn’t save your setup. Please try again.');
    } finally { locked.current = false; if (!controller.signal.aborted) setBusy(false); }
  };
  const titles = ['Welcome to IQLocker', 'About you', 'Your current semester'];
  return <Box component="main" sx={{ minHeight: '100svh', bgcolor: '#eef1f4', backgroundImage: 'radial-gradient(ellipse at 50% 20%, #fafbfc 0%, transparent 70%)', display: 'grid', placeItems: 'center', p: { xs: 2, sm: 4 } }}>
    <Paper component="section" aria-labelledby="setup-heading" elevation={0} sx={{ width: '100%', maxWidth: 720, boxSizing: 'border-box', p: { xs: 3, sm: 5, md: 6 }, border: '1px solid #dce1e6', borderRadius: { xs: 3, sm: 5 }, boxShadow: '0 16px 60px -24px rgba(35, 51, 68, .2)',
      animation: 'setupArrival 450ms ease-out both', '@keyframes setupArrival': { from: { opacity: 0, transform: 'translateY(12px)' }, to: { opacity: 1, transform: 'translateY(0)' } },
      '@media (prefers-reduced-motion: reduce)': { animation: 'none', '& *': { animation: 'none', transition: 'none' } } }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, mb: 2.5 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}><Box sx={{ border: '2px solid #293747', borderRadius: 1.5, px: 0.8, py: 0.65, fontWeight: 800, fontSize: 14, color: '#293747' }}>IQ</Box><Typography sx={{ fontWeight: 700, color: '#293747' }}>Locker</Typography></Box>
        <Typography sx={{ color: '#718091', fontSize: 12, fontWeight: 500 }} aria-live="polite">Step {step + 1} of 3</Typography>
      </Box>
      <LinearProgress variant="determinate" value={(step + 1) / 3 * 100} aria-label="Setup progress" sx={{ mb: { xs: 3.5, sm: 4.5 }, height: 4, borderRadius: 2, bgcolor: '#edf0f3', '& .MuiLinearProgress-bar': { bgcolor: '#496788', borderRadius: 2 } }} />
      <Box component="form" onSubmit={submit} aria-busy={busy} sx={{ display: 'grid', gap: 2.5, maxWidth: 520, mx: 'auto',
        '& .MuiOutlinedInput-root': { borderRadius: '12px', bgcolor: '#fafbfc', '&.Mui-focused .MuiOutlinedInput-notchedOutline': { borderColor: '#496788' } },
        '& .MuiInputLabel-root.Mui-focused': { color: '#496788' },
      }}>
        {step === 0 && <WelcomeCelebration />}
        <Typography id="setup-heading" component="h1" tabIndex={-1} ref={heading} sx={{ fontSize: step === 0 ? { xs: 29, sm: 36 } : { xs: 27, sm: 30 }, fontWeight: 700, letterSpacing: '-.035em', lineHeight: 1.2, textAlign: step === 0 ? 'center' : 'left', mb: step === 0 ? -0.5 : 1, outline: 'none', color: '#293747' }}>{titles[step]}</Typography>
        {error && <Alert severity="error">{error}</Alert>}
        {!loaded && <Box>{error ? <Button onClick={() => setRetry(value => value + 1)}>Retry</Button> : <CircularProgress size={22} aria-label="Loading setup" />}</Box>}
        {step === 0 && <Typography sx={{ color: '#718091', lineHeight: 1.75, textAlign: 'center', maxWidth: 390, mx: 'auto' }}>A few details to make this space yours.</Typography>}
        {step === 1 && <>
          <AcademicDetailsFields school={school} major={major} graduationYear={graduationYear} onSchoolChange={setSchool} onMajorChange={setMajor} onYearChange={setGraduationYear} disabled={busy} required />
        </>}
        {step === 2 && <>
          <TextField label="Semester name" placeholder="e.g. Fall 2026" required fullWidth value={semester} onChange={e => setSemester(e.target.value)} disabled={busy} slotProps={{ htmlInput: { maxLength: 80 } }} />
          <SemesterStartDateField value={startDate} onChange={setStartDate} disabled={busy} helpButton={<IconButton type="button" aria-label="About semester start date" aria-haspopup="dialog" aria-expanded={Boolean(dateHelpAnchor)} aria-controls={dateHelpAnchor ? 'semester-start-help' : undefined} disabled={busy} onClick={event => setDateHelpAnchor(event.currentTarget)} sx={{ color: '#718091', width: 40, height: 40 }}>
              <SvgIcon sx={{ fontSize: 21 }}><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm0 18a8 8 0 1 1 0-16 8 8 0 0 1 0 16Zm-1-9h2v6h-2Zm0-4h2v2h-2Z" /></SvgIcon>
            </IconButton>} />
          <Popover id="semester-start-help" open={Boolean(dateHelpAnchor)} anchorEl={dateHelpAnchor} onClose={() => setDateHelpAnchor(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }} transformOrigin={{ vertical: 'top', horizontal: 'right' }} slotProps={{ paper: { role: 'dialog', 'aria-label': 'Semester start date help', sx: { width: 320, maxWidth: 'calc(100vw - 32px)', p: 2.5, mt: 1, borderRadius: 3, border: '1px solid #e2e7ed', boxShadow: '0 8px 32px rgba(35,51,68,.14)' } } }}>
            <Typography sx={{ fontSize: 13, color: '#657487', lineHeight: 1.7 }}>Use the first day of your semester. Courses in this semester share this date. Week 1 runs Monday–Sunday around it; estimated events still need your confirmation.</Typography>
          </Popover>
        </>}
        <Box sx={{ display: 'flex', gap: 2, justifyContent: step === 0 ? 'center' : 'space-between', mt: 2, pt: step === 0 ? 0 : 3, borderTop: step === 0 ? 'none' : '1px solid #edf0f3' }}>
          {step > 0 ? <Button disabled={busy} sx={{ textTransform: 'none', color: '#657487', px: 2, borderRadius: 2 }} onClick={() => { setStep(step - 1); setError(''); }}>Back</Button> : null}
          <Button type="submit" variant="contained" disableElevation disabled={!loaded || busy} endIcon={!busy && <SvgIcon sx={{ fontSize: 18 }}><path d="m13 5-1.4 1.4 4.6 4.6H4v2h12.2l-4.6 4.6L13 19l7-7z" /></SvgIcon>} sx={{ minHeight: 48, px: 3, width: step === 0 ? '100%' : 'auto', maxWidth: step === 0 ? 320 : 'none', bgcolor: '#34475c', fontWeight: 600, textTransform: 'none', borderRadius: '12px', '&:hover': { bgcolor: '#26394e' } }}>{busy ? <><CircularProgress size={16} color="inherit" sx={{ mr: 1 }} />Saving…</> : ['Get started', 'Continue', 'Enter my workspace'][step]}</Button>
        </Box>
      </Box>
    </Paper>
  </Box>;
}
