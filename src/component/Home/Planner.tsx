import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  MenuItem,
  Paper,
  SvgIcon,
  TextField,
  Typography,
} from '@mui/material';
import { api } from '../../utils/api';
import { courseOptions } from '../Courses/courseData';
import SyllabusCalendar from './SyllabusCalendar';

type Course = { _id: string; name: string; semester: string };
type Draft = { title: string; courseId: string; date: string; time: string; zone: string; kind: string };
type Row = Draft & {
  key: string;
  version: number;
  end: string;
  materialId?: string;
  done: boolean;
  overdue: boolean;
  action: string;
  muted: boolean;
  reason: string;
  risk: string;
  actionText: string;
  history: Array<{ at: string; title?: string; date?: string; done?: boolean; action?: string }>;
};
type Settings = {
  enabled: boolean;
  reviews: boolean;
  zone: string;
  quietStart: number;
  quietEnd: number;
  leadHours: number;
};
type Plan = {
  rows: Row[];
  courses: Course[];
  next: string | null;
  reviews: number;
  pending: number;
  settings: Settings;
  recent: Array<{ _id: string; title: string; processingStatus: string; createdAt?: string }>;
};
type Props = { basePath: string; onUnauthorized: () => void };
const endpoint = '/api/v1/planner';
const line = { display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'center' } as const;
const surface = { p: 2, mb: 2, borderColor: '#e0e5eb', borderRadius: 2, overflowWrap: 'anywhere' };
const dateLabel = (r: Row) =>
  [r.date, r.end !== r.date && '– ' + r.end, r.time && r.time + ' ' + r.zone].filter(Boolean).join(' ');
const config = () => courseOptions(undefined);
const updateWork = (row: Row, change: object) =>
  api.patch(endpoint + '/' + encodeURIComponent(row.key), { version: row.version, ...change }, config());


export function usePlanner(onUnauthorized: () => void, active = true) {
  const [plan, setPlan] = useState<Plan>();
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const reload = useCallback(() => setRevision((n) => n + 1), []);
  useEffect(() => {
    if (!active) return;
    const controller = new AbortController();
    setError('');
    api
      .get(endpoint, courseOptions(controller.signal))
      .then(({ data }) => {
        if (controller.signal.aborted) return;
        if (!Array.isArray(data?.rows)) throw Error();
        setPlan(data);
      })
      .catch((err) => {
        if (!controller.signal.aborted)
          err.response?.status === 401 ? onUnauthorized() : setError('Unable to load your planner.');
      });
    const refresh = () => {
      if (!document.hidden) reload();
    };
    const timer = window.setInterval(refresh, 60000);
    window.addEventListener('focus', refresh);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
    };
  }, [active, revision, onUnauthorized, reload]);
  return { plan, error, reload };
}
type State = ReturnType<typeof usePlanner>;
export function PlannerStatus({ state }: { state: State }) {
  return state.error ? (
    <Alert severity="error" action={<Button onClick={state.reload}>Retry</Button>}>
      {state.error}
    </Alert>
  ) : !state.plan ? (
    <Typography role="status">Loading planner…</Typography>
  ) : null;
}
export function Recent({ state, basePath, showStatus }: { state: State; basePath: string; showStatus: boolean }) {
  return (
    <Box sx={{ height: 200, overflowY: 'auto', px: 2, py: 1 }}>
      {!state.plan?.recent.length && state.plan && (
        <Typography variant="body2" sx={{ py: 1 }}>No recent materials</Typography>
      )}
      {state.plan?.recent.map((material) => (
        <Box
          key={material._id}
          sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, py: 0.5 }}
        >
          <Button
            component={Link}
            to={basePath + '/materials#material-' + material._id}
            startIcon={
              <SvgIcon>
                <path d="M6 3h8l4 4v14H6z M14 3v5h4 M9 12h6 M9 16h6"
                  fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" />
              </SvgIcon>
            }
            sx={{
              flex: 1, minWidth: 0, minHeight: 52, px: 1.5, py: 1,
              justifyContent: 'flex-start', fontSize: 15, textTransform: 'none',
              overflowWrap: 'anywhere', textAlign: 'left',
              '& .MuiButton-startIcon': { flexShrink: 0, mr: 1.5, color: '#647b95' },
              '& .MuiButton-startIcon > svg': { fontSize: 26 },
            }}
          >
            <Box sx={{ minWidth: 0 }}>
              {material.title}
              {material.createdAt && (
                <Typography component="time" dateTime={material.createdAt} variant="caption"
                  sx={{ display: 'block', color: 'text.secondary' }}>
                  Uploaded {new Date(material.createdAt).toLocaleDateString()}
                </Typography>
              )}
            </Box>
          </Button>
          {showStatus && <Typography variant="caption" sx={{ flexShrink: 0 }}>{material.processingStatus}</Typography>}
        </Box>
      ))}
    </Box>
  );
}

export default function Planner({ basePath, onUnauthorized }: Props) {
  const state = usePlanner(onUnauthorized);
  const { plan, reload } = state;
  const [filter, setFilter] = useState('Open');
  const [draft, setDraft] = useState<Draft>();
  const [editing, setEditing] = useState<Row>();
  const [prefs, setPrefs] = useState<Settings>();
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState<Row>();
  const save = async (fn: () => Promise<unknown>) => {
    setSaving(true);
    setError('');
    try {
      await fn();
      setDraft(undefined);
      setPrefs(undefined);
      setRemoving(undefined);
      reload();
    } catch (e) {
      const res = (e as { response?: { status: number; data: { message?: string } } }).response;
      if (res?.status === 401) onUnauthorized();
      else
        setError(
          typeof res?.data?.message === 'string'
            ? res.data.message
            : 'Could not save your changes. Try again.',
        );
      if (res?.status === 409) reload();
    } finally {
      setSaving(false);
    }
  };
  const update = (r: Row, change: object) => save(() => updateWork(r, change));
  const open = (r?: Row) => {
    setError('');
    setEditing(r);
    setDraft({
      title: r?.title || '',
      kind: r?.kind || 'task',
      date: r?.date || '',
      time: r?.time || '',
      zone: r?.zone || plan?.settings.zone || 'UTC',
      courseId: r?.courseId || plan?.courses[0]?._id || '',
    });
  };
  const visible = plan?.rows.filter((r) =>
    filter === 'Completed' ? r.done : !r.done && (filter === 'Open' || r.overdue === (filter === 'Overdue')),
  );
  const alert = error && <Alert severity="error">{error}</Alert>;
  return (
    <>
      <PlannerStatus state={state} />
      {plan && (
        <Paper variant="outlined" sx={surface}>
          <Box sx={{ ...line, justifyContent: 'space-between' }}>
            <Typography component="h2" sx={{ fontWeight: 700 }}>
              My work
            </Typography>
            <Box sx={line}>
              <Button
                onClick={() => {
                  setError('');
                  setPrefs(plan.settings);
                }}
              >
                Reminder settings
              </Button>
              {plan.courses.length ? (
                <Button variant="contained" onClick={() => open()}>
                  Add item
                </Button>
              ) : (
                <Button component={Link} to={basePath + '/courses'}>
                  Create a course first
                </Button>
              )}
            </Box>
          </Box>
          <Box sx={line}>
            {['Open', 'Upcoming', 'Overdue', 'Completed'].map((f) => (
              <Button
                size="small"
                key={f}
                aria-pressed={f === filter}
                variant={f === filter ? 'outlined' : 'text'}
                onClick={() => setFilter(f)}
              >
                {f}
              </Button>
            ))}
          </Box>
          {!draft && !prefs && !removing && alert}
          {!visible?.length && (
            <Typography sx={{ my: 2 }} color="text.secondary">
              No {filter.toLowerCase()} items.
            </Typography>
          )}
          {visible?.map((r) => (
            <Box key={r.key} sx={{ ...line, py: 1.5, borderTop: '1px solid #eee' }}>
              <Checkbox
                checked={r.done}
                disabled={saving}
                slotProps={{ input: { 'aria-label': (r.done ? 'Reopen ' : 'Complete ') + r.title } }}
                onChange={() => update(r, { done: !r.done })}
              />
              <Box sx={{ flex: '1 1 230px' }}>
                <Typography sx={{ fontWeight: 600 }}>{r.title}</Typography>
                <Typography variant="body2" color={r.overdue ? 'error' : 'text.secondary'}>
                  {plan.courses.find((c) => c._id === r.courseId)?.name} · {r.kind} ·{' '}
                  {r.done ? 'Completed' : r.reason} · {dateLabel(r)} {r.risk}
                </Typography>
                {r.history.length > 0 && (
                  <details>
                    <summary>History</summary>
                    {r.history.map((h, i) => (
                      <Typography key={i} variant="body2">
                        {new Date(h.at).toLocaleString()} ·{' '}
                        {h.done !== undefined ? (h.done ? 'Completed' : 'Reopened') : h.title || h.action}{' '}
                        {h.date}
                      </Typography>
                    ))}
                  </details>
                )}
                {!r.done &&
                  (r.muted ? (
                    <Button disabled={saving} onClick={() => update(r, { action: 'open' })}>
                      Restore suggestion
                    </Button>
                  ) : (
                    <Box sx={line}>
                      <Typography variant="body2">
                        {r.key === plan.next ? 'Next · ' : ''}
                        {r.actionText}
                      </Typography>
                      {r.action === 'accepted' ? (
                        <Typography variant="caption">Accepted</Typography>
                      ) : (
                        <Button disabled={saving} onClick={() => update(r, { action: 'accepted' })}>
                          Accept
                        </Button>
                      )}
                      <Button disabled={saving} onClick={() => update(r, { action: 'snoozed' })}>
                        Snooze 1h
                      </Button>
                      <Button disabled={saving} onClick={() => update(r, { action: 'dismissed' })}>
                        Dismiss reminder
                      </Button>
                    </Box>
                  ))}
              </Box>
              {!r.done && ['exam', 'assignment'].includes(r.kind) && (
                <Button
                  onClick={() => {
                    setEditing(undefined);
                    setError('');
                    setDraft({
                      courseId: r.courseId,
                      title: (r.kind === 'exam' ? 'Review for ' : 'Draft ') + r.title.slice(0, 140),
                      kind: 'task',
                      date: '',
                      time: '',
                      zone: r.zone,
                    });
                  }}
                >
                  Plan a task
                </Button>
              )}
              {r.materialId ? (
                <Button component={Link} to={basePath + '/upcoming?materialId=' + r.materialId + '#calendar'}>
                  Review source
                </Button>
              ) : (
                <Box>
                  <Button onClick={() => open(r)}>Edit</Button>
                  <Button
                    color="error"
                    onClick={() => {
                      setError('');
                      setRemoving(r);
                    }}
                  >
                    Delete
                  </Button>
                </Box>
              )}
            </Box>
          ))}
        </Paper>
      )}
      <div id="calendar">
        <SyllabusCalendar
          basePath={basePath}
          onUnauthorized={onUnauthorized}
          work={plan?.rows || []}
          onReview={reload}
          onEdit={open}
        />
      </div>
      {draft && (
        <Dialog open fullWidth onClose={() => !saving && setDraft(undefined)}>
          <DialogTitle>{editing ? 'Edit item' : 'Add item'}</DialogTitle>
          <DialogContent sx={{ display: 'grid', gap: 2 }}>
            {alert}
            <TextField
              label="Title"
              autoFocus
              required
              sx={{ mt: 1 }}
              value={draft.title}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
            />
            <TextField
              select
              disabled={!!editing}
              label="Course"
              value={draft.courseId}
              onChange={(e) => setDraft({ ...draft, courseId: e.target.value })}
            >
              {plan?.courses.map((c) => (
                <MenuItem key={c._id} value={c._id}>
                  {c.name} · {c.semester}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              label="Type"
              value={draft.kind}
              onChange={(e) => setDraft({ ...draft, kind: e.target.value })}
            >
              {['task', 'assignment', 'exam', 'event'].map((k) => (
                <MenuItem key={k} value={k}>
                  {k}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              label="Date"
              required
              type="date"
              slotProps={{ inputLabel: { shrink: true } }}
              value={draft.date}
              onChange={(e) => setDraft({ ...draft, date: e.target.value })}
            />
            <TextField
              label="Time (optional)"
              type="time"
              slotProps={{ inputLabel: { shrink: true } }}
              value={draft.time}
              onChange={(e) => setDraft({ ...draft, time: e.target.value })}
            />
            <TextField
              label="Time zone"
              value={draft.zone}
              onChange={(e) => setDraft({ ...draft, zone: e.target.value })}
            />
          </DialogContent>
          <DialogActions>
            <Button disabled={saving} onClick={() => setDraft(undefined)}>
              Cancel
            </Button>
            <Button
              disabled={saving || !draft.title.trim() || !draft.date}
              onClick={() =>
                editing ? update(editing, { edit: draft }) : save(() => api.post(endpoint, draft, config()))
              }
            >
              Save item
            </Button>
          </DialogActions>
        </Dialog>
      )}
      {prefs && (
        <Dialog open onClose={() => !saving && setPrefs(undefined)}>
          <DialogTitle>Reminder settings</DialogTitle>
          <DialogContent sx={{ display: 'grid', gap: 2 }}>
            {alert}
            <FormControlLabel
              label="Deadline reminders"
              control={
                <Checkbox
                  checked={prefs.enabled}
                  onChange={(_, enabled) => setPrefs({ ...prefs, enabled })}
                />
              }
            />
            <FormControlLabel
              label="Document reviews"
              control={
                <Checkbox
                  checked={prefs.reviews}
                  onChange={(_, reviews) => setPrefs({ ...prefs, reviews })}
                />
              }
            />
            <TextField
              label="Time zone"
              helperText="For example, America/New_York"
              value={prefs.zone}
              onChange={(e) => setPrefs({ ...prefs, zone: e.target.value })}
            />
            <Button
              onClick={() => setPrefs({ ...prefs, zone: Intl.DateTimeFormat().resolvedOptions().timeZone })}
            >
              Use device time zone
            </Button>
            <TextField
              select
              label="Remind me before"
              value={prefs.leadHours}
              onChange={(e) => setPrefs({ ...prefs, leadHours: Number(e.target.value) })}
            >
              {[1, 6, 12, 24, 48, 72, 168].map((n) => (
                <MenuItem key={n} value={n}>
                  {n} hours
                </MenuItem>
              ))}
            </TextField>
            {(['quietStart', 'quietEnd'] as const).map((k) => (
              <TextField
                key={k}
                select
                label={k === 'quietStart' ? 'Quiet hours start' : 'Quiet hours end'}
                value={prefs[k]}
                onChange={(e) => setPrefs({ ...prefs, [k]: Number(e.target.value) })}
              >
                {Array.from({ length: 24 }, (_, i) => (
                  <MenuItem key={i} value={i}>
                    {i}:00
                  </MenuItem>
                ))}
              </TextField>
            ))}
            <Typography variant="caption">
              Set both hours to the same value to disable quiet hours.
            </Typography>
          </DialogContent>
          <DialogActions>
            <Button disabled={saving} onClick={() => setPrefs(undefined)}>
              Cancel
            </Button>
            <Button
              disabled={saving}
              onClick={() => save(() => api.put(endpoint + '/settings', prefs, config()))}
            >
              Save settings
            </Button>
          </DialogActions>
        </Dialog>
      )}
      {removing && (
        <Dialog open onClose={() => !saving && setRemoving(undefined)}>
          <DialogTitle>Delete {removing.title}?</DialogTitle>
          <DialogContent>{alert}</DialogContent>
          <DialogActions>
            <Button disabled={saving} onClick={() => setRemoving(undefined)}>
              Cancel
            </Button>
            <Button
              disabled={saving}
              color="error"
              onClick={() => save(() => api.delete(endpoint + '/' + removing.key, config()))}
            >
              Confirm delete
            </Button>
          </DialogActions>
        </Dialog>
      )}
    </>
  );
}
