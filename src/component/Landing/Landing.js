import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Box, Drawer, IconButton, SvgIcon, useMediaQuery } from '@mui/material';
import { Link, useLocation } from 'react-router-dom';
import './Landing.css';
import StudyToolsDemo from './StudyToolsDemo';
import Comparison from './Comparison';
import CourseDemo from './CourseDemo';
import useDemoPlayback from './useDemoPlayback';

function PracticeDemo() {
  const [panel, playing] = useDemoPlayback();

  return (
    <figure ref={panel} className={playing ? 'iq-practice is-playing' : 'iq-practice'} aria-label="Example practice chat">
      <div className="iq-mascot">
        <img src="/iq-study.png" width="1536" height="1024" loading="lazy" alt="Qubi holding the chat panel" />
      </div>
      <div className="iq-chat">
        <p>How many edges does a tree with 8 vertices have?</p>
        <p className="iq-answer">7 edges.</p>
        <p className="iq-feedback">Correct! A tree with n vertices has n&nbsp;−&nbsp;1 edges.</p>
      </div>
    </figure>
  );
}

const features = [
  {
    label: 'Courses and materials',
    title: 'Organize your semester by course',
    description: 'Upload your materials together. IQLocker suggests where each file belongs so you spend less time sorting.',
    points: ['Select multiple PDFs and text files at once', 'Review and adjust suggested course matches', 'Find your notes and readings in each course folder'],
    visual: <CourseDemo image="/courses-preview.png" />,
  },
  {
    label: 'Deadlines and planning',
    title: 'Stay ahead of your deadlines',
    description: 'IQLocker scans your syllabus for key dates and adds them to your calendar once you confirm them.',
    points: [
      'Review assignment deadlines, quiz dates, and exams in one place',
      'Get reminders and check off tasks as you go',
      'A planned Gantt chart will show when tasks overlap so you can start early',
    ],
    visual: (
      <img className="locker-band-preview locker-timeline" src="/study-timeline.png"
        width="1672" height="941" loading="lazy"
        alt="Gantt chart preview showing an eight-week paper project from research to submission, with a milestone in week seven" />
    ),
  },
  {
    label: 'Study Assistant',
    title: 'Turn course material into practice',
    description: 'Qubi turns your notes into practice quizzes so you can see what to review.',
    points: ['Ask questions and check their source citations', 'Summarize materials or create practice quizzes', 'Compare your notes with course references'],
    visual: <PracticeDemo />,
  },
  {
    label: 'Study Tools',
    title: 'Keep your study tools in one place',
    description: 'Find your notes, review readings, and test yourself with practice quizzes.',
    points: [
      'Save links to reference materials for each course',
      'Check calculations and convert units as you work',
      'Create mind maps to connect ideas across your notes',
    ],
    visual: <StudyToolsDemo />,
  },
];

const roadmap = [
  ['Support more documents', 'Explore scanned PDFs, handwriting recognition, more file types, and better PDF accessibility.'],
  ['Make schedules easier to maintain', 'Explore syllabus revision comparisons, recurring deadlines, better conflict alerts, and calendar export.'],
  ['Make study tools more personal', 'Explore searching within a folder, editing notes in the app, and tailoring study recommendations to course context and quiz results.'],
  ['Plan across semesters', 'Explore a remaining-semesters view once graduation term and enrollment assumptions can be represented reliably.'],
];

const navigation = [
  ['#platform', 'Platform'],
  ['#compare', 'Compare'],
  ['#pricing', 'Pricing'],
  ['#about', 'About'],
];

export default function Landing() {
  const { hash, key } = useLocation();
  const compact = useMediaQuery('(max-width:900px)');
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const [menuOpen, setMenuOpen] = useState(false);
  const [active, setActive] = useState(hash);
  const desktopNav = useRef(null);

  useEffect(() => {
    const sections = navigation.map(([target]) => document.getElementById(target.slice(1)));
    const update = () => {
      const threshold = parseFloat(getComputedStyle(sections[0]).scrollMarginTop) || 0;
      const atEnd = window.scrollY > 0 &&
        window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 1;
      const current = sections.filter(section => section.getBoundingClientRect().top <= threshold + 1);
      setActive(atEnd ? '#about' : current.length ? '#' + current[current.length - 1].id : '');
    };
    if (hash) {
      document.getElementById(hash.slice(1))?.scrollIntoView?.();
      setActive(hash === '#roadmap' ? '#about' : hash);
    } else {
      update();
    }
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [hash, key]);

  useLayoutEffect(() => {
    const nav = desktopNav.current;
    const link = nav?.querySelector('[aria-current]');
    if (!link) return;
    const align = () => {
      nav.style.setProperty('--link-x', link.offsetLeft + 'px');
      nav.style.setProperty('--link-width', link.offsetWidth + 'px');
    };
    align();
    window.addEventListener('resize', align);
    return () => window.removeEventListener('resize', align);
  }, [active, compact]);

  const closeMenu = () => setMenuOpen(false);
  const sectionLinks = navigation.map(([target, label]) => (
    <Link key={target} to={target} aria-current={active === target ? 'location' : undefined}
      onClick={closeMenu}>
      {label}
    </Link>
  ));
  const brand = (
    <Link to="/" className="locker-brand" aria-label="IQLocker" onClick={() => window.scrollTo(0, 0)}>
      <span aria-hidden="true">IQ</span>Locker
    </Link>
  );
  const accountLinks = (
    <div className="locker-account-links">
      <Link className="locker-signin" to="/signin" onClick={closeMenu}>Sign in</Link>
      <Link className="locker-start-free" to="/signup" onClick={closeMenu}>Start free</Link>
    </div>
  );
  return <div className="locker-landing">
    <header className="locker-header">
      <div className="locker-nav">
        <div className="locker-nav-left">
          {brand}
          {!compact && <nav ref={desktopNav} aria-label="Site navigation">{sectionLinks}</nav>}
        </div>
        {compact ? (
          <IconButton aria-label="Open navigation menu" aria-expanded={menuOpen}
            aria-controls={menuOpen ? 'landing-mobile-navigation' : undefined}
            onClick={() => setMenuOpen(true)} color="inherit">
            <SvgIcon><path d="M4 6h16M4 12h16M4 18h16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></SvgIcon>
          </IconButton>
        ) : accountLinks}
      </div>
    </header>
    {compact && <Drawer anchor="right" open={menuOpen} onClose={closeMenu}
      transitionDuration={reducedMotion ? 0 : undefined}
      slotProps={{ paper: { sx: { width: 'min(320px, 88vw)', bgcolor: '#e8eef5', color: '#243448', p: 2 } } }}>
      <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
        <IconButton aria-label="Close navigation menu" onClick={closeMenu}>
          <SvgIcon><path d="m6 6 12 12M18 6 6 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></SvgIcon>
        </IconButton>
      </Box>
      <nav id="landing-mobile-navigation" aria-label="Site navigation" className="locker-drawer-nav">
        {sectionLinks}
        {accountLinks}
      </nav>
    </Drawer>}
    <main>
      <section className="locker-hero" aria-labelledby="locker-title">
        <div className="locker-wrap">
          <p className="locker-kicker">Your academic workspace</p>
          <h1 id="locker-title">Get organized for the semester.</h1>
          <p className="locker-intro">
            <strong>Your academic life, all in one place.</strong><br />
            Every tool you need for school.
          </p>
          <div className="locker-actions">
            <Link className="locker-primary" to="/signup">Create an account</Link>
            <Link className="locker-secondary" to="#platform">Explore the platform</Link>
          </div>
        </div>
        <div className="locker-wrap locker-showcase">
          <figure>
            <div className="locker-showcase-stage">
              <div className="locker-dashboard-crop">
                <img src={process.env.PUBLIC_URL + '/dashboard-showcase.jpg'}
                  alt="Example IQLocker dashboard for Student, with four courses, a calendar, and a proposed sidebar with Planner, Review inbox, and Pinned courses."
                  width={1672} height={941} decoding="async" />
              </div>
              <div className="locker-showcase-callouts">
                <div>
                  <span>Planner</span>
                  <strong>Graph theory quiz</strong>
                  <small>Next up · Dec 27</small>
                </div>
                <div>
                  <span>Pinned courses</span>
                  <strong>2 shortcuts</strong>
                  <small>Open your go-to courses</small>
                </div>
                <div className="locker-review-callout">
                  <span>Review inbox</span>
                  <strong>2 items to review</strong>
                  <small>Suggested dates and course files</small>
                </div>
              </div>
            </div>
          </figure>
        </div>
      </section>
      <section id="platform" className="locker-platform" aria-label="Platform">
        {features.map(({ label, title, description, points, visual }) => (
          <article className="locker-band" key={title}>
            <div className="locker-wrap locker-split">
              <div className="locker-band-copy">
                <p className="locker-section-label">{label}</p>
                <h2>{title}</h2>
                <p>{description}</p>
                <ul className="locker-checklist">
                  {points.map(point => <li key={point}>{point}</li>)}
                </ul>
              </div>
              {visual}
            </div>
          </article>
        ))}
      </section>
      <Comparison />
      <section className="locker-info-band" id="pricing" aria-labelledby="locker-pricing-title">
        <div className="locker-wrap locker-split">
          <div className="locker-band-copy">
            <h2 id="locker-pricing-title">Pricing</h2>
            <p>IQLocker hasn’t announced pricing yet.</p>
          </div>
          <div className="locker-band-preview">
            <h3>Get started with IQLocker</h3>
            <Link className="locker-start-free" to="/signup">Start free</Link>
          </div>
        </div>
      </section>
      <section className="locker-info-band locker-info-light" id="about" aria-labelledby="locker-about-title">
        <div className="locker-wrap locker-split">
          <div className="locker-band-copy">
            <h2 id="locker-about-title">About IQLocker</h2>
            <p>IQLocker is an academic workspace that helps students organize course materials, track reviewed deadlines, and study from their own sources.</p>
          </div>
          <div className="locker-band-preview">
            <h3>What we’re exploring next</h3>
            <p>Broader document support, easier schedule updates, and more personal study tools.</p>
            <a href="#roadmap">See the product roadmap</a>
          </div>
        </div>
      </section>
      <section className="locker-features locker-wrap" id="roadmap" aria-labelledby="locker-roadmap-title">
        <h2 id="locker-roadmap-title">Product roadmap</h2>
        <p className="locker-section-intro">These ideas are under consideration. Release dates are open.</p>
        <div className="locker-roadmap-grid">
          {roadmap.map(([title, description]) => <article key={title}>
            <h3>{title}</h3><p>{description}</p>
          </article>)}
        </div>
      </section>
    </main>
    <footer className="locker-footer locker-wrap">
      {brand}<Link to="/signup">Create an account</Link>
    </footer>
  </div>;
}
