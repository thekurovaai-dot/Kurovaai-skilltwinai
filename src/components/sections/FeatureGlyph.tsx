/**
 * Small procedural diagrams, one per SkillTwin feature, drawn in the same
 * node-and-orbit language as the intelligence core. Purely illustrative:
 * they carry no data.
 */
export function FeatureGlyph({ index, className }: { index: number; className?: string }) {
  const stroke = 'rgb(167 139 250 / 0.55)';
  const faint = 'rgb(255 255 255 / 0.12)';
  const ember = '#F2A65A';

  const glyphs = [
    // assessment: radar of four axes
    <g key="a">
      {[0, 1, 2, 3].map((i) => (
        <line key={i} x1="60" y1="56" x2={60 + Math.cos((i * Math.PI) / 2) * 44} y2={56 + Math.sin((i * Math.PI) / 2) * 44} stroke={faint} />
      ))}
      <circle cx="60" cy="56" r="44" fill="none" stroke={faint} />
      <circle cx="60" cy="56" r="26" fill="none" stroke={faint} />
      <polygon points="60,20 94,56 60,78 34,56" fill="rgb(167 139 250 / 0.15)" stroke={stroke} />
      <circle cx="94" cy="56" r="3.5" fill={ember} />
    </g>,
    // skill intelligence: clustered nodes
    <g key="b">
      {[
        [30, 30], [52, 22], [44, 48], [86, 34], [102, 56], [80, 66], [140, 40], [160, 30], [154, 62],
      ].map(([x, y], i, arr) => (
        <g key={i}>
          {i % 3 !== 0 && <line x1={arr[i - 1]![0]} y1={arr[i - 1]![1]} x2={x} y2={y} stroke={stroke} />}
          <circle cx={x} cy={y} r={i % 3 === 0 ? 5 : 3.5} fill={i % 3 === 0 ? ember : '#fff'} fillOpacity={i % 3 === 0 ? 1 : 0.8} />
        </g>
      ))}
    </g>,
    // simulation: three diverging paths
    <g key="c">
      <circle cx="20" cy="56" r="5" fill={ember} />
      {[18, 56, 94].map((y, i) => (
        <g key={i}>
          <path d={`M25 56 C 70 56, 90 ${y}, 160 ${y}`} fill="none" stroke={i === 1 ? stroke : faint} strokeWidth="1.5" />
          <circle cx="164" cy={y} r="4" fill="#fff" fillOpacity={i === 1 ? 0.9 : 0.35} />
        </g>
      ))}
    </g>,
    // roadmap: milestones on a line
    <g key="d">
      <line x1="16" y1="56" x2="176" y2="56" stroke={faint} strokeWidth="1.5" />
      <line x1="16" y1="56" x2="96" y2="56" stroke={ember} strokeWidth="1.5" />
      {[16, 56, 96, 136, 176].map((x, i) => (
        <circle key={x} cx={x} cy="56" r={i === 2 ? 6 : 4} fill={i <= 2 ? ember : 'none'} stroke={i <= 2 ? 'none' : stroke} strokeWidth="1.5" />
      ))}
    </g>,
    // assistant: two speech nodes
    <g key="e">
      <rect x="12" y="20" width="96" height="30" rx="10" fill="none" stroke={faint} />
      <rect x="64" y="60" width="112" height="30" rx="10" fill="rgb(167 139 250 / 0.12)" stroke={stroke} />
      {[84, 100, 116].map((x) => (
        <circle key={x} cx={x} cy="75" r="2.5" fill="#C4B5FD" />
      ))}
    </g>,
    // resume: document with highlighted lines
    <g key="f">
      <rect x="50" y="8" width="76" height="96" rx="6" fill="none" stroke={faint} />
      {[26, 38, 50, 62, 74, 86].map((y, i) => (
        <line key={y} x1="62" y1={y} x2={i % 2 ? 104 : 114} y2={y} stroke={i === 2 || i === 3 ? ember : faint} strokeWidth="2" strokeLinecap="round" />
      ))}
      <circle cx="140" cy="44" r="9" fill="none" stroke={stroke} />
      <line x1="146" y1="50" x2="156" y2="60" stroke={stroke} strokeWidth="1.5" />
    </g>,
    // gap analysis: required vs current bars
    <g key="g">
      {[0, 1, 2, 3].map((i) => {
        const y = 18 + i * 24;
        const req = [120, 100, 140, 90][i]!;
        const cur = [96, 100, 70, 40][i]!;
        return (
          <g key={i}>
            <rect x="20" y={y} width={req} height="8" rx="4" fill={faint} />
            <rect x="20" y={y} width={cur} height="8" rx="4" fill={cur >= req ? '#C4B5FD' : ember} fillOpacity="0.85" />
            <line x1={20 + req} y1={y - 4} x2={20 + req} y2={y + 12} stroke="#fff" strokeOpacity="0.5" />
          </g>
        );
      })}
    </g>,
    // progress tracking: rising arc
    <g key="h">
      <path d="M16 96 C 60 92, 90 70, 120 46 S 160 16, 176 12" fill="none" stroke={stroke} strokeWidth="1.5" />
      {[[16, 96], [60, 88], [98, 64], [136, 34], [176, 12]].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="4" fill={i === 4 ? ember : '#fff'} fillOpacity={i === 4 ? 1 : 0.7} />
      ))}
    </g>,
  ];

  return (
    <svg viewBox="0 0 192 112" className={className} aria-hidden>
      {glyphs[index % glyphs.length]}
    </svg>
  );
}
