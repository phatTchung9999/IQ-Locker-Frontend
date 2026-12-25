import Study, { Search } from '../Study/Study';
import UserManagement from '../Admin/UserManagement';
import MaterialsWorkspace from '../Materials/MaterialsWorkspace';
import { HorizonCalendar } from './SyllabusCalendar';
import Planner, { PlannerStatus, Recent, usePlanner } from './Planner';
import { useCallback, useEffect, useRef, useState } from 'react';
import Courses from '../Courses/Courses';
import HomeCourses from '../Courses/HomeCourses';
import Profile from '../Profile/Profile';
import useAvatar from '../../hooks/useAvatar';
import Notifications from '../Navbar/Notifications';
import { Link as RouterLink, Navigate, useNavigate, useParams } from 'react-router-dom';
import {
  Avatar, Box, Button, Divider, Drawer,
  IconButton, List, ListItemButton, ListItemIcon, ListItemText, Menu, MenuItem,
  Paper, SvgIcon, Tooltip, Typography, useMediaQuery,
} from '@mui/material';
import { accountPath } from '../../utils/account';
import { api } from '../../utils/api';
import { courseOptions } from '../Courses/courseData';

const paths = {
  search: 'M21 21l-5-5 M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0',
  study: 'M3 4h6l3 3 3-3h6v15h-6l-3 2-3-2H3z M12 7v14',
  home: 'M3 10.5 12 3l9 7.5V21h-6v-7H9v7H3z',
  courses: 'M3 4h7a3 3 0 0 1 3 3v14a4 4 0 0 0-4-2H3z M21 4h-5a3 3 0 0 0-3 3v14a4 4 0 0 1 4-2h4z',
  materials: 'M4 3h10l6 6v12H4z M14 3v6h6 M8 13h8 M8 17h6',
  upcoming: 'M4 5h16v16H4z M8 3v4 M16 3v4 M4 10h16 M8 14h2 M14 14h2 M8 17h2',
  menu: 'M4 6h16 M4 12h16 M4 18h16',
  chevron: 'm9 5 7 7-7 7',
  arrow: 'M5 12h14 m-5-5 5 5-5 5',
  logout: 'M10 4H4v16h6 M10 12h11 m-5-5 5 5-5 5',
  incomplete: 'M21 12a9 9 0 1 1-9-9',
  person: 'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M4 21v-2a8 8 0 0 1 16 0v2',
  close: 'm6 6 12 12 M6 18 18 6',
};

function Icon({ name, ...props }) {
  return <SvgIcon {...props} viewBox="0 0 24 24"><path d={paths[name]} fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" /></SvgIcon>;
}

const features = [
  { key: 'home', label: 'Home', suffix: '' },
  { key: 'courses', label: 'Courses', suffix: '/courses' },
  { key: 'materials', label: 'Materials', suffix: '/materials' },
  { key: 'study', label: 'Study assistant', title: 'Qubi, your study assistant', suffix: '/study' },
  { key: 'upcoming', label: 'Upcoming deadlines', suffix: '/upcoming' },
];
const cardStyle = { border: '1px solid #e2e5e9', borderRadius: '14px', boxShadow: 'none', bgcolor: '#fff' };
const actionStyle = { color: '#40566e', textTransform: 'none', fontSize: 12, fontWeight: 600 };

function HeaderSearch({ basePath, onUnauthorized }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const button = useRef(null);

  const [response, setResponse] = useState(null);
  const term = query.trim();
  const current = response?.term === term ? response : null;
  const results = current?.results ?? [];

  useEffect(() => {
    if (!open || !term) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const { data } = await api.get('/api/v1/study/search', {
          ...courseOptions(controller.signal), params: { q: term },
        });
        if (controller.signal.aborted) return;
        const materialPath = id => basePath + '/materials#material-' + id;
        const matches = [
          ...data.courses.map(row => ({ title: row.name, kind: 'Course', to: basePath + '/courses/' + row._id })),
          ...data.folders.map(row => ({ title: row.name, kind: 'Folder', to: basePath + '/courses/' + row.course + '/folders/' + row._id })),
          ...data.documents.map(row => ({ title: row.title, kind: 'File', to: materialPath(row._id) })),
          ...data.work.map(row => ({ title: row.title, kind: 'Planner', to: basePath + '/upcoming' })),
          ...data.passages.map(row => ({ title: row.title, kind: 'Passage', detail: row.quote, to: materialPath(row.document) })),
        ];
        setResponse({ term, results: matches });
      } catch (error) {
        if (controller.signal.aborted) return;
        if (error.response?.status === 401) onUnauthorized();
        else setResponse({ term, error: true });
      }
    }, 250);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [basePath, onUnauthorized, open, term]);

  const close = () => {
    setOpen(false);
    setQuery('');
    setResponse(null);
  };

  return <Box
    component="form"
    role="search"
    onBlur={(event) => {
      if (open && !event.currentTarget.contains(event.relatedTarget)) close();
    }}
    onSubmit={(event) => event.preventDefault()}
    onKeyDown={(event) => {
      if (event.key === 'Escape' && open) {
        event.preventDefault();
        close();
        requestAnimationFrame(() => button.current?.focus());
      }
    }}
    sx={{
      position: 'relative', ml: 'auto', minWidth: 0, flexShrink: 0, height: 40,
      width: open ? { xs: '56%', sm: 320 } : 40,
      border: '1px solid', borderColor: open ? '#d9e0e8' : 'transparent',
      borderRadius: '10px', bgcolor: open ? '#fff' : 'transparent',
      transition: 'width 200ms ease, border-color 200ms ease, background-color 200ms ease',
      '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
    }}
  >
    {open && <Box
      component="input"
      autoFocus
      id="workspace-search"
      aria-label="Search workspace"
      aria-controls={term ? "workspace-search-results" : undefined}
      placeholder="Search workspace"
      maxLength={120}
      value={query}
      onChange={(event) => setQuery(event.target.value)}
      sx={{
        position: 'absolute', inset: 0, width: '100%', height: '100%',
        pl: query ? 1.5 : 5, pr: 1.5, border: 0, borderRadius: 'inherit',
        bgcolor: 'transparent', color: '#283240', font: 'inherit', fontSize: 13,
        '&::placeholder': { color: '#687687', opacity: 1 },
        '&:focus-visible': { outline: '2px solid #829bb6', outlineOffset: -1 },
      }}
    />}
    <IconButton
      ref={button}
      type="button"
      aria-label="Open search"
      aria-expanded={open}
      aria-controls={open ? 'workspace-search' : undefined}
      aria-hidden={open || undefined}
      tabIndex={open ? -1 : 0}
      onClick={() => setOpen(true)}
      sx={{
        position: 'absolute', top: '50%', left: open ? 0 : 'calc(100% - 38px)',
        transform: 'translateY(-50%)', width: 38, height: 38,
        color: open ? '#687687' : '#526174', opacity: open && query ? 0 : 1,
        pointerEvents: open ? 'none' : 'auto',
        transition: 'left 200ms ease, color 200ms ease, opacity 120ms ease',
        '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
      }}
    >
      <Icon name="search" />
    </IconButton>
    {open && term && <Paper
      id="workspace-search-results"
      aria-label="Search suggestions"
      component="section"
      variant="outlined"
      sx={{
        position: 'absolute', top: 'calc(100% + 6px)', right: 0, zIndex: 10,
        width: { xs: 'min(320px, calc(100vw - 32px))', sm: '100%' },
        maxHeight: 'min(360px, 55vh)', overflowY: 'auto', borderRadius: 2,
      }}
    >
      {results.length ? <List dense disablePadding>
        {results.map((result, index) => <ListItemButton
          key={index}
          component={RouterLink}
          to={result.to}
          onMouseDown={(event) => event.preventDefault()}
          onClick={close}
        >
          <ListItemText primary={result.title} secondary={result.detail ? result.kind + ' · ' + result.detail : result.kind}
            sx={{ overflowWrap: 'anywhere', '& .MuiListItemText-secondary': { display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' } }} />
        </ListItemButton>)}
      </List> : <Typography role="status" variant="body2" sx={{ p: 1.5, color: '#526174' }}>
        {current?.error ? 'Search unavailable' : current ? 'No matching items' : 'Searching…'}
      </Typography>}
    </Paper>}

  </Box>;
}

function HomeCard({ title, to, action, children, columns = 4 }) {
  return <Box component="section" sx={{ display: 'flex', flexDirection: 'column', minWidth: 0, gridColumn: { xs: '1 / -1', lg: `span ${columns}` } }}>
    <Typography component="h2" sx={{ fontSize: 15, fontWeight: 600, mb: 1.5 }}>{title}</Typography>
    <Paper sx={{ ...cardStyle, flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      <Box sx={{ flex: 1 }}>{children}</Box>
      <Divider sx={{ borderColor: '#eef0f3' }} />
      <Button component={RouterLink} to={to} sx={{ ...actionStyle, width: '100%', py: 1.5 }}>{action}</Button>
    </Paper>
  </Box>;
}

function EmptyState({ icon, title, compact = false }) {
  return <Box sx={{ textAlign: 'center', py: compact ? 3 : 5, px: 2 }}>
    <Box sx={{ width: 48, height: 48, mx: 'auto', mb: 2, borderRadius: '14px', bgcolor: '#f0f2f5', color: '#7d8998', display: 'grid', placeItems: 'center' }}><Icon name={icon} /></Box>
    <Typography sx={{ fontSize: 14, fontWeight: 600, color: '#4d5867' }}>{title}</Typography>
  </Box>;
}

export default function Home({ user, onLogout, onUserUpdate }) {
  const [expanded, setExpanded] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountAnchor, setAccountAnchor] = useState(null);
  const desktop = useMediaQuery('(min-width:900px)');
  const { '*': section } = useParams();
  const navigate = useNavigate();
  const basePath = accountPath(user);
  const currentSection = section?.replace(/\/$/, '') || '';
  const courseDetail = /^courses\/([^/]+)(?:\/folders\/([^/]+))?$/.exec(currentSection);
  const current = courseDetail ? features.find((feature) => feature.key === 'courses') : [...features, { key: 'search', label: 'Search', suffix: '/search' }, { key: 'profile', label: 'My profile', suffix: '/profile' }, ...(user.role === 'admin' ? [{ key: 'users', label: 'User management', suffix: '/user-management' }] : [])].find((feature) => feature.suffix === (currentSection ? `/${currentSection}` : ''));
  const firstName = user.fullname.trim().split(/\s+/)[0];
  const initials = user.fullname.trim().split(/\s+/).map((part) => Array.from(part)[0]).filter(Boolean);
  const avatar = `${initials[0]}${initials.length > 1 ? initials[initials.length - 1] : ''}`.toUpperCase();
  const wide = !desktop || expanded;
  const railWidth = expanded ? 244 : 76;
  const missingDetails = [
    ['school', 'School'], ['major', 'Major'],
  ].filter(([field]) => typeof user[field] !== 'string' || !user[field].trim()).map(([, label]) => label);

  const signOut = useCallback(() => {
    setAccountAnchor(null);
    onLogout();
    navigate('/signin', { replace: true });
  }, [onLogout, navigate]);

  const avatarState = useAvatar(user.email, signOut);

  const dashboard = usePlanner(signOut, current?.key === "home");
  const navigation = <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%', boxSizing: 'border-box', overflowY: 'auto', px: 1.5, py: 2.5 }}>
    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: wide ? 'space-between' : 'center', mb: 3, minHeight: 38 }}>
      {wide && <Typography sx={{ ml: 1, fontWeight: 800, letterSpacing: '-.7px', fontSize: 20, color: '#34475c' }}>IQLocker</Typography>}
      <Tooltip title={desktop ? (expanded ? 'Collapse navigation' : 'Expand navigation') : 'Close navigation'} placement="right">
        <IconButton aria-label={desktop ? (expanded ? 'Collapse navigation' : 'Expand navigation') : 'Close navigation'}
          aria-expanded={desktop ? expanded : mobileOpen} aria-controls="locker-navigation"
          onClick={() => desktop ? setExpanded(!expanded) : setMobileOpen(false)}
          sx={{ color: wide ? '#526174' : '#26394e', width: 40, height: 40, border: wide ? 'none' : '3px solid #26394e', borderRadius: wide ? '50%' : '8px' }}>
          {wide ? <Icon name={desktop ? 'chevron' : 'close'} sx={{ transform: desktop ? 'rotate(180deg)' : 'none', fontSize: 20 }} /> : <Typography sx={{ fontWeight: 800, fontSize: 13 }}>IQ</Typography>}
        </IconButton>
      </Tooltip>
    </Box>
    <List id="locker-navigation" sx={{ p: 0, display: 'grid', gap: 0.8 }}>
      {features.map((feature) => <Tooltip key={feature.key} title={wide ? '' : feature.label} placement="right">
        <ListItemButton component={RouterLink} to={basePath + feature.suffix} onClick={() => setMobileOpen(false)}
          selected={current?.key === feature.key} aria-label={feature.label} aria-current={current?.key === feature.key ? 'page' : undefined}
          sx={{ borderRadius: '9px', px: wide ? 1.5 : 0, minHeight: 46, justifyContent: wide ? 'flex-start' : 'center', color: '#778290',
            '&.Mui-selected': { bgcolor: '#e2e7ee', color: '#34475c' }, '&.Mui-selected:hover': { bgcolor: '#dce3ec' } }}>
          <ListItemIcon sx={{ color: 'inherit', minWidth: wide ? 36 : 0 }}><Icon name={feature.key} sx={{ fontSize: 21 }} /></ListItemIcon>
          {wide && <ListItemText primary={feature.label} slotProps={{ primary: { sx: { fontSize: 12, fontWeight: current?.key === feature.key ? 600 : 400, whiteSpace: 'nowrap' } } }} />}
        </ListItemButton>
      </Tooltip>)}
    </List>
    <Box sx={{ mt: 'auto', pt: 3 }}>
      <Divider sx={{ mb: 2, borderColor: '#e0e4e8' }} />
      <Notifications key={user.email} wide={wide} basePath={basePath} onUnauthorized={signOut} onNavigate={() => setMobileOpen(false)} />
      <Tooltip title={wide ? '' : 'Account'} placement="right">
        <Button aria-label="Account menu" aria-haspopup="menu" aria-expanded={Boolean(accountAnchor)} aria-controls={accountAnchor ? 'account-menu' : undefined}
          onClick={(event) => setAccountAnchor(event.currentTarget)}
          sx={{ minWidth: 0, width: '100%', display: 'flex', gap: 1.25, justifyContent: wide ? 'flex-start' : 'center', textTransform: 'none', color: '#34475c', borderRadius: '9px', px: wide ? 1 : 0, py: 1 }}>
          <Avatar src={avatarState.url || undefined} alt={`${user.fullname} avatar`} slotProps={{ img: { onError: avatarState.imageError } }} sx={{ width: 34, height: 34, bgcolor: '#dbe1e8', color: '#485b70', fontSize: 12, fontWeight: 700 }}>{avatar}</Avatar>
          {wide && <Box sx={{ textAlign: 'left', overflow: 'hidden' }}><Typography noWrap sx={{ fontSize: 12, fontWeight: 600 }}>{user.fullname}</Typography><Typography sx={{ fontSize: 10, color: '#8b95a2' }}>Your account</Typography></Box>}
        </Button>
      </Tooltip>
    </Box>
  </Box>;

  if (!current) return <Navigate to={basePath} replace />;

  return <Box sx={{ minHeight: '100svh', bgcolor: '#f5f6f8', color: '#283240', '& *': { boxSizing: 'border-box' } }}>
    <Box component="a" href="#main-content" sx={{ position: 'fixed', left: -10000, top: 8, zIndex: 1500, '&:focus': { left: 90, bgcolor: '#fff', p: 1 } }}>Skip to content</Box>
    <Box component="nav" aria-label="Main navigation" sx={{ position: 'fixed', top: 0, left: 0, bottom: 0, zIndex: 1100, width: railWidth, display: { xs: 'none', md: 'block' }, borderRight: '1px solid #dfe3e8', bgcolor: '#eef0f3', transition: 'width 220ms ease', '@media (prefers-reduced-motion: reduce)': { transition: 'none' } }}>{desktop && navigation}</Box>
    <Drawer open={!desktop && mobileOpen} onClose={() => setMobileOpen(false)} slotProps={{ paper: { sx: { width: 260, bgcolor: '#eef0f3' } } }}><Box component="nav" aria-label="Main navigation" sx={{ height: '100%' }}>{!desktop && navigation}</Box></Drawer>
    <Box sx={{ ml: { xs: 0, md: `${railWidth}px` }, transition: 'margin-left 220ms ease', '@media (prefers-reduced-motion: reduce)': { transition: 'none' } }}>
      <Box component="header" sx={{ minHeight: 64, px: { xs: 2, sm: 3 }, borderBottom: '1px solid #e5e8ec', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, bgcolor: '#fafbfc' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0 }}>
          <IconButton aria-label="Open navigation" onClick={() => setMobileOpen(true)} sx={{ display: { md: 'none' }, color: '#526174' }}><Icon name="menu" /></IconButton>
          <Typography noWrap sx={{ fontSize: { xs: 11, sm: 13 }, fontWeight: 600 }}>My workspace<Box component="span" sx={{ color: '#a4adb8', mx: 1.5 }}>/</Box><Box component="span" sx={{ color: '#8893a1', fontWeight: 400 }}>{current.label}</Box></Typography>
        </Box>
        <HeaderSearch key={user.email} basePath={basePath} onUnauthorized={signOut} />
      </Box>
      <Box component="main" id="main-content" tabIndex={-1} sx={{ width: { xs: '100%', md: '96%' }, mx: 'auto', minWidth: 0, p: { xs: 2, sm: 3 }, outline: 'none' }}>
        {current.key === 'home' && missingDetails.length > 0 && <Paper component="section" aria-labelledby="profile-setup-title" sx={{ ...cardStyle, p: { xs: 2, sm: 2.5 }, mb: 3, display: 'flex', alignItems: { xs: 'flex-start', sm: 'center' }, gap: 2.5, flexWrap: 'wrap', borderColor: '#e7bd69', bgcolor: '#fff6e5' }}>
          <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 2, flex: 1, minWidth: { xs: '100%', sm: 280 } }}>
            <Box aria-hidden="true" sx={{ width: 42, height: 42, borderRadius: '12px', bgcolor: '#ffedc8', color: '#996415', display: 'grid', placeItems: 'center', flexShrink: 0 }}><Icon name="incomplete" sx={{ fontSize: 24 }} /></Box>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography component="h2" id="profile-setup-title" sx={{ fontSize: 15, fontWeight: 600, color: '#694818' }}>Finish setting up your account</Typography>
              <Typography sx={{ fontSize: 11, color: '#846a3e', mt: 1 }}>Still needed: {missingDetails.join(', ')}.</Typography>
            </Box>
          </Box>
          <Button component={RouterLink} to={`${basePath}/profile`} variant="outlined" endIcon={<Icon name="arrow" />} sx={{ ...actionStyle, color: '#795016', borderColor: '#d2a653', '&:hover': { borderColor: '#aa7627', bgcolor: '#ffedc8' }, borderRadius: '8px', px: 2, py: 1, whiteSpace: 'nowrap' }}>Complete profile</Button>
        </Paper>}
        <Typography component="h1" sx={{ fontSize: { xs: 28, sm: 34 }, fontWeight: 700, letterSpacing: '-1px', mb: 2.5 }}>{current.key === 'home' ? `Welcome home, ${firstName}.` : current.title || current.label}</Typography>

        {current.key === 'study' ? <Study key={user.email} basePath={basePath} onUnauthorized={signOut}/> : current.key === 'search' ? <Search key={user.email} basePath={basePath} onUnauthorized={signOut}/> : current.key === 'users' ? <UserManagement key={user.email} user={user} onUnauthorized={signOut} onUserUpdate={onUserUpdate} /> : current.key === 'materials' ? <MaterialsWorkspace key={user.email} basePath={basePath} onUnauthorized={signOut} /> : current.key === 'courses' ? <Courses defaultSemester={user.setupSemester} key={user.email} courseId={courseDetail?.[1]} folderId={courseDetail?.[2]} basePath={basePath} onUnauthorized={signOut} /> : current.key === 'profile' ? <Profile avatarState={avatarState} user={user} onUserUpdate={onUserUpdate} onLogout={onLogout} /> : current.key === 'home' ? <>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'repeat(8, minmax(0, 1fr))' }, columnGap: 2.5, rowGap: 3 }}>
            <HomeCard columns={5} title="Your courses" to={`${basePath}/courses`} action="View courses">
              <HomeCourses key={user.email} basePath={basePath} onUnauthorized={signOut} />
            </HomeCard>
            <HomeCard columns={3} title="On the horizon" to={`${basePath}/upcoming`} action="View upcoming deadlines">
              <HorizonCalendar key={user.email} rows={dashboard.plan?.rows} />
              <PlannerStatus state={dashboard} />
            </HomeCard>
            <HomeCard columns={8} title="Recent materials" to={`${basePath}/materials`} action="View all materials">
              <Recent state={dashboard} basePath={basePath} showStatus={user.role === 'admin'} />
            </HomeCard>
          </Box>
        </> : current.key === 'upcoming' ? <Planner key={user.email} basePath={basePath} onUnauthorized={signOut} /> : <Paper sx={cardStyle}><EmptyState icon={current.key} title="No items yet" /><Divider sx={{ borderColor: '#eef0f3' }} /><Box sx={{ textAlign: 'center', p: 1.5 }}><Button component={RouterLink} to={basePath} sx={actionStyle}>Back to home</Button></Box></Paper>}
      </Box>
    </Box>
    <Menu id="account-menu" anchorEl={accountAnchor} open={Boolean(accountAnchor)} onClose={() => setAccountAnchor(null)} anchorOrigin={{ vertical: 'top', horizontal: 'right' }} transformOrigin={{ vertical: 'bottom', horizontal: 'left' }}>
      <Box sx={{ px: 2, py: 1, maxWidth: 260 }}><Typography sx={{ fontSize: 13, fontWeight: 600, overflowWrap: 'anywhere' }}>{user.fullname}</Typography><Typography sx={{ color: '#8893a1', fontSize: 11, overflowWrap: 'anywhere' }}>{user.email}</Typography></Box>
      <Divider />
      <MenuItem component={RouterLink} to={`${basePath}/profile`} onClick={() => { setAccountAnchor(null); setMobileOpen(false); }} sx={{ fontSize: 13 }}><ListItemIcon><Icon name="person" fontSize="small" /></ListItemIcon>My profile</MenuItem>
      {user.role === 'admin' && <MenuItem component={RouterLink} to={`${basePath}/user-management`} onClick={() => { setAccountAnchor(null); setMobileOpen(false); }} sx={{ fontSize: 13 }}><ListItemIcon><Icon name="person" fontSize="small" /></ListItemIcon>User management</MenuItem>}
      <MenuItem onClick={signOut} sx={{ fontSize: 13 }}><ListItemIcon><Icon name="logout" fontSize="small" /></ListItemIcon>Log out</MenuItem>
    </Menu>
  </Box>;
}
