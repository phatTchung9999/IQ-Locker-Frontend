import { useState } from 'react';
import { Box, ButtonBase, SvgIcon } from '@mui/material';

const confetti = [
  [-62, -52], [-43, -81], [-24, -62], [-8, -94], [17, -75], [40, -90],
  [59, -57], [-54, -29], [-29, -98], [8, -108], [33, -49], [65, -33],
];
const colors = ['#c38b2e', '#6586a8', '#85a58c', '#d9ae65'];

export default function WelcomeCelebration() {
  const [burst, setBurst] = useState(0);
  return <Box sx={{
    justifySelf: 'center', position: 'relative', width: 184, height: 136,
    display: 'grid', placeItems: 'end center', mt: 0, mb: 1,
    '@keyframes welcomePop': {
      from: { opacity: 0, transform: 'translateY(22px) scale(.65)' },
      '65%': { opacity: 1, transform: 'translateY(-8px) scale(1.08)' },
      to: { opacity: 1, transform: 'translateY(0) scale(1)' },
    },
    '@keyframes welcomeConfetti': {
      '0%': { opacity: 0, transform: 'translate(0, 12px) scale(.4)' },
      '12%': { opacity: 1 },
      '65%': { opacity: 1, transform: 'translate(var(--burst-x), var(--burst-y)) rotate(var(--burst-turn)) scale(1)' },
      '100%': { opacity: 0, transform: 'translate(var(--burst-x), calc(var(--burst-y) + 24px)) rotate(calc(var(--burst-turn) + 90deg)) scale(.7)' },
    },
    '@media (prefers-reduced-motion: reduce)': { '& *': { animation: 'none' } },
  }}>
    {confetti.map(([x, y], index) => <Box key={`${burst}-${index}`} component="span" aria-hidden="true" sx={{
      position: 'absolute', pointerEvents: 'none', left: '50%', top: 76, width: 6, height: index % 3 ? 9 : 6,
      borderRadius: index % 3 ? '2px' : '50%', bgcolor: colors[index % colors.length], opacity: 0,
      '--burst-x': `${x}px`, '--burst-y': `${y}px`, '--burst-turn': `${index % 2 ? 160 : -140}deg`,
      animation: `welcomeConfetti 1300ms ease-out ${(burst === 0 ? 450 : 0) + index * 25}ms both`,
    }} />)}
    <ButtonBase type="button" disableRipple aria-label="Replay celebration" onClick={() => setBurst(value => value + 1)} sx={{ width: 92, height: 92, display: 'grid', placeItems: 'center', bgcolor: '#fff3dc', borderRadius: '30px', border: '1px solid #f5e6c9', boxShadow: '0 0 0 12px #fffbf3', color: '#ad751e', '&:hover': { bgcolor: '#ffedc8' }, '&.Mui-focusVisible': { outline: '3px solid #496788', outlineOffset: 5 } }}>
      <Box data-testid="celebration-burst" key={burst} sx={{ display: 'grid', placeItems: 'center', animation: 'welcomePop 650ms cubic-bezier(.2,.7,.3,1) both' }}>
      <SvgIcon sx={{ fontSize: 52 }} viewBox="0 0 24 24">
        <path d="M2 22 6.3 9.7l8 8L2 22Z" fill="currentColor" />
        <path d="m8 12 4 4M10 9l2-2m3 7 2-2M13 3l1 2-1 2m5-5-1 4 2 1m2 3-3 1" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="7" cy="5" r="1" /><circle cx="20" cy="16" r="1" /><circle cx="21" cy="5" r="1" />
      </SvgIcon>
      </Box>
    </ButtonBase>
  </Box>;
}
