import { useMemo } from 'react';
import { Link } from '../lib/router';
import { InstallButton } from './Shell';

// The bower: two arched walls of twigs, with blue finds laid out between them.
function twigs(side: 1 | -1) {
  let seed = side === 1 ? 7 : 23;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: 46 }, (_, i) => {
    const t = i / 45;
    const foot = 600 - side * (560 - t * 210 + (rand() - 0.5) * 26);
    const height = 250 + Math.sin(t * Math.PI) * 170 + rand() * 60;
    const lean = side * (30 + t * 34 + rand() * 58);
    const y = 470 + rand() * 14;
    return {
      d: `M${foot.toFixed(1)} ${y.toFixed(1)}q${(-side * 26 + (rand() - 0.5) * 30).toFixed(1)} ${(-height * 0.6).toFixed(1)} ${lean.toFixed(1)} ${(-height).toFixed(1)}`,
      width: 2.5 + rand() * 4.5, tone: Math.floor(rand() * 3),
    };
  });
}

const finds = [
  // Bottle cap
  <g key="cap" transform="translate(352 470) rotate(-14)">{Array.from({ length: 16 }, (_, i) => <circle key={i} cx={31 * Math.cos(i * Math.PI / 8)} cy={31 * Math.sin(i * Math.PI / 8)} r="6.5" fill="#2233c4" />)}<circle r="31" fill="#2b3fe0" /><circle r="20" fill="none" stroke="#8fa0ff" strokeWidth="3" /></g>,
  // Clothes peg
  <g key="peg" transform="translate(432 486) rotate(72)"><path d="M-11-42h9v84h-7l-4-20zM11-42H2v84h7l4-20z" fill="#4a7bf0" /><path d="M-14-8h28" stroke="#cfd6e8" strokeWidth="5" /></g>,
  // Marble
  <g key="marble" transform="translate(508 492)"><circle r="20" fill="#1b2a9c" /><path d="M-13-8c9-11 19 13 27 3" stroke="#7fc4ff" strokeWidth="6" fill="none" strokeLinecap="round" /><circle cx="-7" cy="-9" r="4" fill="#fff" opacity=".85" /></g>,
  // Button
  <g key="button" transform="translate(576 478) rotate(20)"><circle r="27" fill="#6d8bff" /><circle r="19" fill="#5574f2" /><g fill="#1b2a9c"><circle cx="-6" cy="-6" r="3.2" /><circle cx="6" cy="-6" r="3.2" /><circle cx="-6" cy="6" r="3.2" /><circle cx="6" cy="6" r="3.2" /></g></g>,
  // Feather
  <g key="feather" transform="translate(668 480) rotate(64)"><path d="M0-58c20 22 21 62 1 96C-20 6-20-34 0-58Z" fill="#2b3fe0" /><path d="M0-46V62" stroke="#a9b8ff" strokeWidth="3" strokeLinecap="round" /><path d="m0-14 11-9M0 4l12-10M0 4l-12-10M0-14l-10-9" stroke="#a9b8ff" strokeWidth="2" /></g>,
  // Berries
  <g key="berries" transform="translate(768 478)"><path d="M-14 4C-8-20 4-30 20-36M8 8C6-14 10-26 20-36" stroke="#8a7a3a" strokeWidth="4" fill="none" strokeLinecap="round" /><circle cx="-15" cy="10" r="14" fill="#3a2f9e" /><circle cx="9" cy="14" r="14" fill="#4b41c4" /><circle cx="-19" cy="5" r="3" fill="#cfd0ff" /><circle cx="5" cy="9" r="3" fill="#cfd0ff" /></g>,
  // Drinking straw
  <g key="straw" transform="translate(850 492) rotate(-8)" fill="none" strokeLinecap="round" strokeLinejoin="round"><path d="M-46 6h70l22-22" stroke="#4fa3ff" strokeWidth="11" /><path d="M-46 6h70l22-22" stroke="#e8f2ff" strokeWidth="3" strokeDasharray="8 12" /></g>,
];

export function Hero() {
  const walls = useMemo(() => [...twigs(1), ...twigs(-1)], []);
  return (
    <section className="hero">
      <svg className="hero-art" viewBox="0 0 1200 540" aria-hidden="true" preserveAspectRatio="xMidYMax slice">
        <g fill="none" strokeLinecap="round">{walls.map((t, i) => <path key={i} d={t.d} strokeWidth={t.width} className={`twig t${t.tone}`} />)}</g>
        {finds}
      </svg>
      <div className="hero-copy">
        <h1>Keep what catches your eye</h1>
        <p>A bowerbird gathers blue things and arranges them just so. Bower does that for any picture or video you like.</p>
        <div className="row center"><Link className="button big" href="/signup">Create an account</Link><InstallButton className="button quiet big" /></div>
      </div>
    </section>
  );
}
