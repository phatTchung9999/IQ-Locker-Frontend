import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  FormControlLabel,
  MenuItem,
  Paper,
  TextField,
  Typography,
} from '@mui/material';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../../utils/api';
import { courseOptions } from '../Courses/courseData';

type Props = { basePath: string; onUnauthorized: () => void };
type Source = {
  title: string;
  document: string;
  quote: string;
  line: number | null;
  page: number | null;
  start: number;
};
type Course = { _id: string; name: string; semester: string };
type Document = { _id: string; title: string; course?: string };
type Activity = { _id: string; state: string; question: string; mode: string; createdAt: string };
type Library = {
  courses: Course[];
  documents: Document[];
  history: Activity[];
  enabled: boolean;
  external: boolean;
};
type Result = {
  id: string;
  state: string;
  question: string;
  mode: string;
  text: string;
  citations?: Source[];
  submitted?: string;
  attempts: number;
  questions?: {
    question: string;
    response?: string;
    answer?: string;
    source?: Source;
    explanation?: string;
    correct?: boolean;
  }[];
  scores?: Record<string, { total: number; correct: number }>;
  findings?: { note: Source; source: Source; reason: string }[];
  decisions?: Record<number, string>;
  provider?: boolean;
};
type Matches = {
  documents: Document[];
  folders: ({ course: string } & Course)[];
  courses: Course[];
  work: { key: string; title: string; date: string }[];
  passages: Source[];
};
const path = '/api/v1/study';
const config = () => courseOptions(undefined);
const panel = {
  p: { xs: 2, md: 3 },
  borderRadius: 2,
  borderColor: '#e0e5eb',
  minWidth: 0,
  overflowWrap: 'anywhere',
};
const stack = { display: 'grid', gap: 2, minWidth: 0, alignContent: 'start' };
const modes = [
  ['ask', 'Ask a question'],
  ['summary', 'Summarize'],
  ['plan', 'Plan study time'],
  ['quiz', 'Practice quiz'],
  ['compare', 'Review notes'],
];
const label = (mode: string) => modes.find((m) => m[0] === mode)?.[1];
function Citation({ source, basePath, index }: { source: Source; basePath: string; index?: number }) {
  return (
    <Box
      component="blockquote"
      sx={{ m: 0, pl: 1.5, borderLeft: '2px solid #b3c3d3', overflowWrap: 'anywhere' }}
    >
      <Link to={basePath + '/materials#material-' + source.document}>
        {index !== undefined ? '[' + (index + 1) + '] ' : ''}
        {source.title}
      </Link>
      <Typography variant="caption">
        {' '}
        ·{' '}
        {source.page ? 'Page ' + source.page : source.line ? 'Line ' + source.line : 'Offset ' + source.start}
      </Typography>
      <Typography variant="body2">{source.quote}</Typography>
    </Box>
  );
}
export function Search({ basePath, onUnauthorized }: Props) {
  const [params, setParams] = useSearchParams();
  const q = params.get('q') || '';
  const [query, setQuery] = useState(q);
  const [matches, setMatches] = useState<Matches>();
  const [error, setError] = useState(false);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    setMatches(undefined);
    setError(false);
    setQuery(q);
    if (!q) return;
    const controller = new AbortController();
    api
      .get(path + '/search', { ...courseOptions(controller.signal), params: { q } })
      .then(({ data }) => {
        if (!controller.signal.aborted) setMatches(data);
      })
      .catch((e) => {
        if (!controller.signal.aborted) e.response?.status === 401 ? onUnauthorized() : setError(true);
      });
    return () => controller.abort();
  }, [q, onUnauthorized, revision]);
  return (
    <Paper variant="outlined" sx={{ ...panel, ...stack }}>
      <Box
        component="form"
        onSubmit={(e) => {
          e.preventDefault();
          setParams({ q: query.trim() });
          setRevision((n) => n + 1);
        }}
        sx={{ display: 'flex', gap: 1 }}
      >
        <TextField
          autoFocus
          fullWidth
          label="Courses, files, folders, work or passages"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <Button type="submit" disabled={!query.trim() || query.length > 120}>
          Search
        </Button>
      </Box>
      {error ? (
        <Alert severity="error">Search unavailable. Try again.</Alert>
      ) : (
        q && !matches && <Typography role="status">Searching…</Typography>
      )}
      {matches && (
        <>
          {Object.values(matches).every((group) => !group.length) && (
            <Typography>No matching items.</Typography>
          )}
          {matches.courses.map((c) => (
            <Link key={c._id} to={basePath + '/courses/' + c._id}>
              Course · {c.name} · {c.semester}
            </Link>
          ))}
          {matches.folders.map((f) => (
            <Link key={f._id} to={basePath + '/courses/' + f.course + '/folders/' + f._id}>
              Folder · {f.name}
            </Link>
          ))}
          {matches.documents.map((d) => (
            <Link key={d._id} to={basePath + '/materials#material-' + d._id}>
              File · {d.title}
            </Link>
          ))}
          {matches.work.map((w) => (
            <Link key={w.key} to={basePath + '/upcoming'}>
              Planner · {w.title} · {w.date}
            </Link>
          ))}
          {matches.passages.map((s, i) => (
            <Citation key={i} source={s} basePath={basePath} />
          ))}
        </>
      )}
    </Paper>
  );
}

export default function Study({ basePath, onUnauthorized }: Props) {
  const [library, setLibrary] = useState<Library>();
  const [mode, setMode] = useState('ask');
  const [question, setQuestion] = useState('');
  const [course, setCourse] = useState('');
  const [docs, setDocs] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [count, setCount] = useState(5);
  const [parent, setParent] = useState('');
  const [consent, setConsent] = useState(false);
  const [id, setId] = useState('');
  const [result, setResult] = useState<Result>();
  const [answers, setAnswers] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const generation = useRef(0);
  const fail = useCallback(
    (e: { response?: { status: number; data?: { message?: string } } }) => {
      if (e.response?.status === 401) onUnauthorized();
      else
        setError(
          typeof e.response?.data?.message === 'string'
            ? e.response.data.message
            : 'Unable to load this activity. Try again.',
        );
    },
    [onUnauthorized],
  );
  useEffect(() => {
    const controller = new AbortController();
    api
      .get(path, courseOptions(controller.signal))
      .then(({ data }) => {
        if (!controller.signal.aborted) setLibrary(data);
      })
      .catch((e) => {
        if (!controller.signal.aborted) fail(e);
      });
    return () => controller.abort();
  }, [fail, revision]);
  useEffect(() => {
    if (!id) return;
    const controller = new AbortController();
    let timer: number;
    const load = async () => {
      try {
        const { data } = await api.get(path + '/' + id, courseOptions(controller.signal));
        if (controller.signal.aborted) return;
        setResult(data);
        if (['queued', 'processing'].includes(data.state)) timer = window.setTimeout(load, 2000);
        else setRevision((n) => n + 1);
      } catch (e) {
        if (!controller.signal.aborted) fail(e as Parameters<typeof fail>[0]);
      }
    };
    void load();
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [id, fail]);
  const open = (key: string) => {
    generation.current++;
    setError('');
    setAnswers([]);
    setParent('');
    if (key !== id) {
      setResult(undefined);
      setId(key);
    }
  };
  const submit = async (response?: object) => {
    const current = generation.current;
    setBusy(true);
    setError('');
    try {
      const { data } = response
        ? await api.patch(path + '/' + id, response, config())
        : await api.post(
            path,
            { mode, question, course, documents: docs, count, note, parent, consent },
            config(),
          );
      if (current !== generation.current) return;
      if (response) setResult(data);
      else {
        open(data.id);
        setConsent(false);
      }
      setRevision((n) => n + 1);
    } catch (e) {
      if (current === generation.current) fail(e as Parameters<typeof fail>[0]);
    } finally {
      setBusy(false);
    }
  };
  const available = library?.documents.filter((d) => !course || d.course === course) || [];
  const requires = ['summary', 'quiz', 'compare'].includes(mode);
  const pending = result && ['queued', 'processing'].includes(result.state);
  const disabled =
    busy ||
    !library?.enabled ||
    (library.external && !consent) ||
    (requires && !docs.length) ||
    (mode === 'compare' && !note) ||
    (mode === 'ask' && !question.trim());
  return (
    <Box sx={{ ...stack, gridTemplateColumns: { xs: '1fr', lg: 'minmax(0,1fr) 270px' } }}>
      <Box sx={stack}>
        {error && (
          <Alert
            severity="error"
            action={
              <Button
                onClick={() => {
                  setError('');
                  setRevision((n) => n + 1);
                  setId('');
                  setResult(undefined);
                }}
              >
                Reset
              </Button>
            }
          >
            {error}
          </Alert>
        )}
        {!library && !error && <Typography role="status">Loading study materials…</Typography>}
        {library && (
          <Paper variant="outlined" sx={{ ...panel, ...stack }}>
            {!library.enabled && (
              <Alert severity="info">New activities are paused. Saved results are still available.</Alert>
            )}
            <TextField
              select
              label="Activity"
              value={mode}
              onChange={(e) => {
                setMode(e.target.value);
                setParent('');
                setNote('');
                setQuestion('');
              }}
            >
              {modes.map(([value, title]) => (
                <MenuItem key={value} value={value}>
                  {title}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              label="Course"
              value={course}
              onChange={(e) => {
                setCourse(e.target.value);
                setDocs([]);
                setNote('');
                setParent('');
              }}
            >
              <MenuItem value="">All courses</MenuItem>
              {library.courses.map((c) => (
                <MenuItem key={c._id} value={c._id}>
                  {c.name} · {c.semester}
                </MenuItem>
              ))}
            </TextField>
            {mode === 'compare' && (
              <TextField
                select
                label="Notes to check"
                value={note}
                onChange={(e) => {
                  setNote(e.target.value);
                  setDocs(docs.filter((d) => d !== e.target.value));
                }}
              >
                {available.map((d) => (
                  <MenuItem key={d._id} value={d._id}>
                    {d.title}
                  </MenuItem>
                ))}
              </TextField>
            )}
            <details open={requires}>
              <summary>
                References ·{' '}
                {docs.length ? docs.length + ' selected' : requires ? 'choose 1–8' : 'all available'}
              </summary>
              <Box sx={{ display: 'grid', maxHeight: 230, overflow: 'auto' }}>
                {!available.length && (
                  <Link to={basePath + '/materials'}>Upload a document and wait for text extraction</Link>
                )}
                {available
                  .filter((d) => d._id !== note)
                  .map((d) => (
                    <FormControlLabel
                      key={d._id}
                      label={d.title}
                      control={
                        <Checkbox
                          checked={docs.includes(d._id)}
                          disabled={docs.length >= 8 && !docs.includes(d._id)}
                          onChange={(_, checked) => {
                            setParent('');
                            setDocs(checked ? [...docs, d._id] : docs.filter((v) => v !== d._id));
                          }}
                        />
                      }
                    />
                  ))}
              </Box>
            </details>
            {mode === 'quiz' && (
              <TextField
                select
                label="Question count"
                value={count}
                onChange={(e) => setCount(Number(e.target.value))}
              >
                {Array.from({ length: 10 }, (_, i) => (
                  <MenuItem key={i} value={i + 1}>
                    {i + 1}
                  </MenuItem>
                ))}
              </TextField>
            )}
            {mode !== 'compare' && (
              <TextField
                multiline
                minRows={2}
                label={
                  parent ? 'Follow-up question' : mode === 'ask' ? 'Question' : 'Topic or focus (optional)'
                }
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                slotProps={{ htmlInput: { maxLength: 1000 } }}
              />
            )}
            {parent && <Button onClick={() => setParent('')}>Start new conversation</Button>}
            {library.external && (
              <FormControlLabel
                label="Allow the configured AI provider to process this request, relevant excerpts and academic context."
                control={<Checkbox checked={consent} onChange={(_, checked) => setConsent(checked)} />}
              />
            )}
            <Button variant="contained" disabled={disabled} onClick={() => submit()}>
              Start activity
            </Button>
          </Paper>
        )}
        {id && (!result || pending) && !error && (
          <Typography role="status">
            {result?.state === 'processing' ? 'Working on your activity…' : 'Queued for processing…'}
          </Typography>
        )}
        {result?.state === 'failed' && (
          <Alert severity="error">
            Processing failed after {result.attempts} attempts. Check your sources and start a new activity.
          </Alert>
        )}
        {result?.state === 'ready' && (
          <Paper variant="outlined" sx={{ ...panel, ...stack }}>
            <Typography component="h2" variant="h6">
              {result.question || label(result.mode)}
            </Typography>
            <Typography sx={{ whiteSpace: 'pre-wrap' }}>{result.text}</Typography>
            {result.citations?.map((source, i) => (
              <Citation key={i} source={source} index={i} basePath={basePath} />
            ))}
            {result.mode === 'ask' && (
              <Button
                onClick={() => {
                  setMode('ask');
                  setParent(result.id);
                  setQuestion('');
                }}
              >
                Ask a follow-up
              </Button>
            )}
            {result.questions?.map((q, i) => (
              <Box key={i} sx={stack}>
                <Typography>
                  {i + 1}. {q.question}
                </Typography>
                {result.submitted && q.source ? (
                  <>
                    <Typography>
                      {q.correct ? 'Correct' : 'Review'} · Your answer was {q.response}. Expected {q.answer}.
                    </Typography>
                    <Typography>{q.explanation}</Typography>
                    <Citation source={q.source} basePath={basePath} />
                  </>
                ) : (
                  <TextField
                    label={'Answer ' + (i + 1)}
                    value={answers[i] || ''}
                    onChange={(e) => {
                      const copy = answers.slice();
                      copy[i] = e.target.value;
                      setAnswers(copy);
                    }}
                  />
                )}
              </Box>
            ))}
            {!!result.questions?.length && !result.submitted && (
              <Button
                disabled={busy || result.questions.some((_, i) => !answers[i]?.trim())}
                onClick={() => submit({ answers })}
              >
                Submit answers
              </Button>
            )}
            {Object.entries(result.scores || {}).map(([topic, score]) => (
              <Typography key={topic}>
                {topic} · {score.correct}/{score.total} correct
              </Typography>
            ))}
            {result.findings?.map((f, i) => (
              <Box key={i} sx={stack}>
                <Typography>{f.reason}</Typography>
                <Citation source={f.note} basePath={basePath} />
                <Citation source={f.source} basePath={basePath} />
                <Box>
                  {['accepted', 'dismissed', 'revisit'].map((decision, j) => (
                    <Button
                      key={decision}
                      disabled={busy}
                      aria-pressed={result.decisions?.[i] === decision}
                      variant={result.decisions?.[i] === decision ? 'contained' : 'text'}
                      onClick={() => submit({ index: i, decision })}
                    >
                      {['Accept', 'Dismiss', 'Revisit'][j]}
                    </Button>
                  ))}
                </Box>
              </Box>
            ))}
          </Paper>
        )}
      </Box>
      <Paper variant="outlined" sx={{ ...panel, ...stack }}>
        <Typography component="h2" sx={{ fontWeight: 700 }}>
          Recent activities
        </Typography>
        {library && !library.history.length && (
          <Typography variant="body2">Your saved results will appear here.</Typography>
        )}
        {library?.history.map((h) => (
          <Button
            key={h._id}
            disabled={busy}
            sx={{ display: 'block', textAlign: 'left', textTransform: 'none' }}
            onClick={() => open(h._id)}
          >
            {h.question || label(h.mode)}
            <Typography component="span" sx={{ display: 'block' }} variant="caption">
              {new Date(h.createdAt).toLocaleDateString()} · {h.state}
            </Typography>
          </Button>
        ))}
      </Paper>
    </Box>
  );
}
