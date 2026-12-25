import { useEffect, useRef, useState } from 'react';

export default function useDemoPlayback() {
  const panel = useRef(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!window.IntersectionObserver || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    // Rearm only after a full exit so a small scroll cannot undo Skip.
    const startAt = 0.35;
    let armed = true;
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) {
          armed = true;
          setPlaying(false);
        } else if (armed && entry.intersectionRatio >= startAt) {
          armed = false;
          setPlaying(true);
        }
      }
    }, { threshold: [0, startAt], rootMargin: '-64px 0px 0px' });
    observer.observe(panel.current);
    return () => observer.disconnect();
  }, []);

  return [panel, playing, setPlaying];
}
