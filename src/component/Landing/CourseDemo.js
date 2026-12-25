import useDemoPlayback from './useDemoPlayback';
import './CourseDemo.css';

const courses = ['Engineering Probability', 'Discrete Mathematics', 'Computer Science'];

const files = [
  'Notes (2)', 'Week 01', 'Lab final', 'Quiz 3', 'Reading',
  'Syllabus', 'Draft 4', 'Slides', 'Week 07', 'Notes',
  'Lab (1)', 'Review', 'Essay', 'Lecture 6', 'Final v2',
];

export default function CourseDemo({ image }) {
  const [panel, playing, setPlaying] = useDemoPlayback();

  return (
    <div ref={panel} className="locker-band-preview course-demo">
      <img src={image} width="1672" height="941" alt="Planned folder upload demo showing a semester’s files organized into three course folders" />
      <div className="course-results">
        {courses.map(name => (
          <div key={name}>{name}<small>Fall 2026</small></div>
        ))}
      </div>
      {playing && (
        <svg viewBox="0 0 800 450" aria-hidden="true" onAnimationEnd={event => {
          if (event.animationName === 'course-reveal') setPlaying(false);
        }}>
          <rect width="800" height="450" fill="#eef4fb" />
          <rect x="287" y="48" width="470" height="354" rx="23" fill="white" />
          <text x="320" y="101" fontSize="27" fontWeight="750">IQLocker</text>
          <rect className="course-zone" x="319" y="129" width="406" height="239" rx="16" strokeDasharray="10 8" strokeWidth="3" />
          <path d="M522 254v-58m-23 23 23-23 23 23m-59 26v22h72v-22" stroke="#547ba4" fill="none" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
          <text x="522" y="316" textAnchor="middle" fontSize="23">Drop your folder here</text>
          <g className="course-folder">
            <path d="M76 250V157Q76 147 86 147H134L151 164H216Q226 164 226 174V250Z" fill="#588bc6" />
            <rect x="86" y="174" width="130" height="70" rx="5" fill="white" />
            <path d="M76 187H226V249Q226 260 215 260H87Q76 260 76 249Z" fill="#96c8f6" stroke="#659cd4" strokeWidth="2" />
            <text x="151" y="296" fontSize="23" fontWeight="600" textAnchor="middle">Fall semester</text>
          </g>
          <g className="course-files">
            <rect width="800" height="450" fill="#f8fafc" />
            <path d="M39 21L27 33L39 45" fill="none" stroke="#536782" strokeWidth="3" />
            <text x="62" y="42" fontWeight="650" fontSize="26">Fall semester</text>
            <path d="M0 65H800" stroke="#d9e2ee" />
            {files.map((name, i) => {
              const type = (i * 7 + Math.floor(i / 5)) % 3;
              return (
                <g key={name} transform={`translate(${83 + (i % 5) * 157 + (i * 29 % 39) - 18} ${120 + Math.floor(i / 5) * 120 + (i * 17 % 25) - 12})`}>
                  <g transform={`rotate(${i * 23 % 35 - 17})`}>
                    <path d="M-24 -31H9L24 -16V32H-24Z" fill="white" stroke="#bdccdd" strokeWidth="2" />
                    <path d="M9 -31V-16H24M-14 -8H14M-14 0H8" fill="none" stroke="#bdccdd" strokeWidth="3" />
                    <rect x="-31" y="7" width="48" height="22" rx="4" fill={['#ce5961','#4776bd','#238579'][type]} />
                    <text x="-7" y="23" fill="white" fontSize="15" fontWeight="700" textAnchor="middle">{['PDF','TXT','PDF'][type]}</text>
                  </g>
                  <text y="61" fontSize="19" textAnchor="middle">{name}</text>
                </g>
              );
            })}
          </g>
          <path className="course-pointer" d="M0 0L4 42L15 31L25 51L35 46L25 27L41 26Z" fill="#152b46" stroke="white" strokeWidth="3" strokeLinejoin="round" />
          <g className="course-sorting">
            <rect width="800" height="450" fill="#eef4fb" />
            <text x="400" y="215" textAnchor="middle" fontSize="30" fontWeight="650">Organizing by course…</text>
            <rect x="220" y="250" width="360" height="12" rx="6" fill="#d4e2ef" />
            <rect className="course-progress" x="220" y="250" width="360" height="12" rx="6" fill="#4776bd" />
          </g>
        </svg>
      )}
      <button type="button" onClick={() => setPlaying(!playing)} aria-label={playing ? 'Skip folder demo' : 'Play folder demo'}>
        {playing ? 'Skip' : 'Replay'}
      </button>
    </div>
  );
}
