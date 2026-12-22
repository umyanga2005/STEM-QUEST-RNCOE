/**
 * Crisp inline SVG STEM schematics for DiagramLabelActivity and the Admin Visual Editor.
 * ViewBox 0 0 400 260 matching x (0..100%) -> 0..400 and y (0..100%) -> 0..260.
 */
export function DiagramLabelScene({ diagramId = 'custom-blueprint', diagramTitle = 'STEM Schematic' }) {
  return (
    <svg
      className="diagram-label-svg"
      viewBox="0 0 400 260"
      role="img"
      aria-label={diagramTitle}
    >
      <defs>
        <pattern id="dl-grid" width="20" height="20" patternUnits="userSpaceOnUse">
          <path d="M 20 0 L 0 0 0 20" fill="none" stroke="rgba(148, 163, 184, 0.1)" strokeWidth="1" />
        </pattern>
      </defs>

      <rect width="400" height="260" fill="#081224" />
      <rect width="400" height="260" fill="url(#dl-grid)" />

      {diagramId === 'plant-cell' && (
        <g strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          {/* Outer cell wall */}
          <rect x="44" y="28" width="312" height="204" rx="28" fill="rgba(16, 185, 129, 0.08)" stroke="#34d399" />
          {/* Plasma membrane */}
          <rect x="56" y="40" width="288" height="180" rx="22" fill="rgba(14, 165, 233, 0.06)" stroke="#38bdf8" strokeDasharray="6 4" />
          {/* Central vacuole */}
          <path d="M 190 78 C 250 65, 315 88, 312 145 C 310 190, 250 202, 198 188 C 175 182, 168 100, 190 78 Z" fill="rgba(56, 189, 248, 0.18)" stroke="#38bdf8" />
          {/* Nucleus */}
          <circle cx="122" cy="112" r="36" fill="rgba(168, 85, 247, 0.22)" stroke="#c084fc" />
          <circle cx="122" cy="112" r="13" fill="rgba(192, 132, 252, 0.45)" stroke="#e9d5ff" />
          {/* Chloroplasts */}
          <ellipse cx="110" cy="182" rx="26" ry="12" fill="rgba(34, 197, 94, 0.35)" stroke="#4ade80" />
          <ellipse cx="290" cy="64" rx="24" ry="11" fill="rgba(34, 197, 94, 0.35)" stroke="#4ade80" />
        </g>
      )}

      {diagramId === 'series-circuit' && (
        <g strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
          {/* Closed copper circuit loop */}
          <rect x="68" y="48" width="264" height="164" rx="14" fill="none" stroke="#38bdf8" />
          {/* Battery source on left wire (x=68, y=130) */}
          <rect x="50" y="106" width="36" height="48" fill="#081224" stroke="none" />
          <line x1="48" y1="118" x2="88" y2="118" stroke="#fbbf24" strokeWidth="4" />
          <line x1="58" y1="138" x2="78" y2="138" stroke="#fbbf24" strokeWidth="3" />
          <text x="44" y="104" fill="#fbbf24" fontSize="13" fontWeight="700">+</text>
          {/* Switch at top (x=200, y=48) */}
          <rect x="165" y="34" width="70" height="24" fill="#081224" stroke="none" />
          <circle cx="172" cy="48" r="5" fill="#38bdf8" />
          <circle cx="228" cy="48" r="5" fill="#38bdf8" />
          <line x1="176" y1="46" x2="220" y2="28" stroke="#34d399" strokeWidth="3.5" />
          {/* Resistor on right wire (x=332, y=130) */}
          <rect x="314" y="96" width="36" height="68" fill="#081224" stroke="none" />
          <polyline points="332,96 318,108 346,120 318,132 346,144 318,156 332,164" fill="none" stroke="#f472b6" />
          {/* Bulb / Load on bottom wire (x=200, y=212) */}
          <circle cx="200" cy="212" r="22" fill="rgba(251, 191, 36, 0.16)" stroke="#fbbf24" />
          <path d="M 190 212 L 210 212 M 200 202 L 200 222" stroke="#fde68a" strokeWidth="2.5" />
        </g>
      )}

      {diagramId === 'lever-fulcrum' && (
        <g strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
          {/* Baseline */}
          <line x1="36" y1="212" x2="364" y2="212" stroke="rgba(148, 163, 184, 0.4)" strokeWidth="2" />
          {/* Fulcrum triangle */}
          <polygon points="168,212 200,152 232,212" fill="rgba(56, 189, 248, 0.2)" stroke="#38bdf8" />
          {/* Lever beam */}
          <line x1="60" y1="168" x2="344" y2="112" stroke="#e2e8f0" strokeWidth="8" />
          {/* Load mass at left end */}
          <rect x="58" y="122" width="48" height="40" rx="6" fill="rgba(244, 63, 94, 0.25)" stroke="#fb7185" />
          {/* Effort force arrow at right end */}
          <line x1="330" y1="54" x2="330" y2="104" stroke="#34d399" strokeWidth="4" />
          <polyline points="318,90 330,104 342,90" fill="none" stroke="#34d399" strokeWidth="4" />
        </g>
      )}

      {diagramId === 'right-triangle' && (
        <g strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
          {/* Right triangle vertices: (84, 206), (84, 62), (316, 206) */}
          <polygon points="84,206 84,62 316,206" fill="rgba(56, 189, 248, 0.1)" stroke="#38bdf8" />
          {/* Right-angle square marker */}
          <polyline points="84,184 106,184 106,206" fill="none" stroke="#34d399" strokeWidth="2.5" />
          {/* Arc at acute angle theta */}
          <path d="M 272 206 A 44 44 0 0 1 280 183" fill="none" stroke="#fbbf24" strokeWidth="2.5" />
        </g>
      )}

      {diagramId === 'water-cycle' && (
        <g strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          {/* Sun */}
          <circle cx="72" cy="58" r="24" fill="rgba(251, 191, 36, 0.28)" stroke="#fbbf24" />
          {/* Cloud */}
          <path d="M 184 68 C 172 68, 166 56, 174 47 C 178 34, 198 30, 210 38 C 224 28, 248 36, 250 52 C 264 54, 266 72, 250 74 L 184 74 Z" fill="rgba(226, 232, 240, 0.18)" stroke="#cbd5e1" />
          {/* Mountain & runoff slope */}
          <polygon points="244,218 312,110 368,218" fill="rgba(16, 185, 129, 0.18)" stroke="#34d399" />
          {/* Ocean */}
          <path d="M 32 198 Q 95 186 155 198 T 264 202 L 264 226 L 32 226 Z" fill="rgba(14, 165, 233, 0.28)" stroke="#38bdf8" />
          {/* Evaporation arrow */}
          <path d="M 106 184 C 102 152, 114 128, 112 104" fill="none" stroke="#38bdf8" strokeDasharray="5 4" />
          <polyline points="104,114 112,102 120,114" fill="none" stroke="#38bdf8" />
          {/* Precipitation drops */}
          <line x1="205" y1="86" x2="205" y2="118" stroke="#7dd3fc" strokeDasharray="4 4" />
          <line x1="230" y1="86" x2="230" y2="118" stroke="#7dd3fc" strokeDasharray="4 4" />
        </g>
      )}

      {diagramId === 'custom-blueprint' && (
        <g strokeWidth="2.5">
          <rect x="40" y="34" width="320" height="192" rx="12" fill="rgba(14, 165, 233, 0.05)" stroke="rgba(56, 189, 248, 0.35)" />
          <line x1="200" y1="34" x2="200" y2="226" stroke="rgba(148, 163, 184, 0.18)" strokeDasharray="6 6" />
          <line x1="40" y1="130" x2="360" y2="130" stroke="rgba(148, 163, 184, 0.18)" strokeDasharray="6 6" />
          <circle cx="200" cy="130" r="64" fill="none" stroke="rgba(56, 189, 248, 0.24)" />
        </g>
      )}
    </svg>
  )
}

export default DiagramLabelScene
