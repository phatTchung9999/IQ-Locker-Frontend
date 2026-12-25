import useDemoPlayback from './useDemoPlayback';
import './StudyToolsDemo.css';

const tools = [
  ['Storage', 163, 64, 224, 147, 'M6 19a5 5 0 0 1-1-9.9A7 7 0 0 1 18.5 8a5.5 5.5 0 0 1 0 11H6M12 16V9m-3 3 3-3 3 3'],
  ['Course links', 377, 64, 316, 147, 'M10 14a5 5 0 0 0 7 0l4-4a5 5 0 0 0-7-7l-2 2M14 10a5 5 0 0 0-7 0l-4 4a5 5 0 0 0 7 7l2-2'],
  ['Quizzes', 457, 210, 333, 210, 'M8 4H4v18h16V4h-4M8 2h8v5H8zM8 14l3 3 5-6'],
  ['Mind maps', 377, 356, 315, 272, 'M9 2h6v6H9zM12 8v5M5 17v-4h14v4M2 17h6v5H2zM16 17h6v5h-6z'],
  ['Converter', 163, 356, 225, 272, 'M3 7h18l-5-5m5 15H3l5 5'],
  ['School tools', 83, 210, 207, 210, 'M4 2h16v20H4zM8 6h8v3H8zM8 13h.2m3.8 0h.2m3.8 0h.2M8 17h.2m3.8 0h.2m3.8 0h.2'],
];

export default function StudyToolsDemo() {
  const [panel, playing] = useDemoPlayback();
  return (
    <svg ref={panel} viewBox="0 0 540 420" role="img"
      aria-label="IQLocker study tools concept with Qubi connected to storage, course links, quizzes, mind maps, a converter and school tools"
      className={`locker-band-preview study-tools-demo${playing ? ' is-playing' : ''}`}>
      {tools.map(([name, x, y, startX, startY, icon], index) => (
        <g key={name} style={{ '--delay': `${index * 240}ms` }}>
          <path className="tool-line" d={`M${startX} ${startY}L${x} ${y}`} pathLength="1" stroke="#83a8ce" strokeWidth="2.5" />
          <circle cx={startX} cy={startY} r="3.2" fill="#83a8ce" />
          <circle className="tool-pulse" cx={startX} cy={startY} r="5" fill="#259675"
            style={{ '--dx': `${x - startX}px`, '--dy': `${y - startY}px` }} />
          <g transform={`translate(${x} ${y})`}>
            <g className="tool-tile">
              <rect x="-69" y="-47" width="138" height="94" rx="17" fill="white" stroke="#cad9e9" />
              <circle cy="-13" r="22" fill={index % 2 ? '#def6ef' : '#e5f0ff'} />
              <path transform="translate(-12 -25)" d={icon} stroke={index % 2 ? '#1b7561' : '#365d85'}
                fill="none" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
              <text y="32" fill="#243448" fontSize={name === 'School tools' ? 17 : 18} fontWeight="600">{name}</text>
            </g>
          </g>
        </g>
      ))}
      <image href="/qubi.png" x="190" y="130" width="160" height="160" style={{ mixBlendMode: 'multiply' }} />
      <g className="qubi-eyelids" fill="#011d46">
        <rect x="248" y="177" width="11" height="22" />
        <rect x="281" y="177" width="11" height="22" />
      </g>
    </svg>
  );
}
