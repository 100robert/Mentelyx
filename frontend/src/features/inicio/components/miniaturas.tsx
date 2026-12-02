/**
 * Miniaturas de las tarjetas de Inicio (estilo galería de Figma o Miro): dibujos SVG ligeros, sin imágenes pesadas,
 * que anticipan lo que hay dentro de cada pizarra. Decorativas: el texto de la tarjeta dice lo mismo.
 */
export type Miniatura = 'grafico' | 'modelo' | 'molecula' | 'documento' | 'obra' | 'linea' | 'pizarra-numerica' | 'pizarra-letras';

const Cuadricula = () => (
  <>
    <defs>
      <pattern id="mx-cuadricula" width="16" height="16" patternUnits="userSpaceOnUse">
        <path d="M16 0H0V16" fill="none" stroke="var(--min-linea)" strokeWidth="1" />
      </pattern>
    </defs>
    <rect width="320" height="180" fill="url(#mx-cuadricula)" />
  </>
);

export function MiniaturaPizarra({ tipo }: { tipo: Miniatura }) {
  if (tipo === 'obra')
    return (
      <span className="miniatura miniatura-imagen" aria-hidden="true">
        <img src="/recursos/obras/hokusai-gran-ola-760.webp" alt="" loading="lazy" decoding="async" />
      </span>
    );
  return (
    <svg className="miniatura" viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      {(tipo === 'grafico' || tipo === 'pizarra-numerica') && <Cuadricula />}
      {tipo === 'grafico' && (
        <>
          <path d="M40 150H290M60 165V20" stroke="var(--min-tinta)" strokeWidth="1.5" fill="none" />
          <path d="M70 40C110 150 170 160 200 120S260 40 285 30" stroke="var(--min-acento)" strokeWidth="3" fill="none" strokeLinecap="round" />
          <path d="M110 150L250 60" stroke="var(--min-tinta)" strokeWidth="2" strokeDasharray="6 5" />
          <circle cx="176" cy="108" r="5" fill="var(--min-tinta)" />
          <text x="196" y="160" fill="var(--min-tinta)" fontSize="15" fontStyle="italic">f′(x) = 2x − 4</text>
        </>
      )}
      {tipo === 'pizarra-numerica' && (
        <>
          <text x="40" y="62" fill="var(--min-tinta)" fontSize="20" fontStyle="italic">2x + 3 = 7</text>
          <text x="40" y="98" fill="var(--min-tinta)" fontSize="20" fontStyle="italic">2x = 4</text>
          <path d="M36 112h110" stroke="var(--min-acento)" strokeWidth="3" strokeLinecap="round" />
          <path d="M190 60c30-30 70 40 100 0" stroke="var(--min-azul)" strokeWidth="3" fill="none" strokeLinecap="round" />
        </>
      )}
      {tipo === 'pizarra-letras' && (
        <>
          {[44, 68, 92, 116, 140].map((y, k) => (
            <path key={y} d={`M36 ${y}h${[220, 180, 240, 150, 200][k]}`} stroke="var(--min-linea-fuerte)" strokeWidth="6" strokeLinecap="round" />
          ))}
          <path d="M34 68h150" stroke="var(--min-resaltado)" strokeWidth="14" opacity="0.7" />
          <circle cx="266" cy="116" r="18" fill="none" stroke="var(--min-azul)" strokeWidth="3" />
        </>
      )}
      {tipo === 'modelo' && (
        <g fill="none" strokeLinejoin="round">
          <path d="M160 30l70 40v60l-70 40-70-40V70z" fill="var(--min-panel)" stroke="var(--min-tinta)" strokeWidth="2" />
          <path d="M90 70l70 40 70-40M160 110v60" stroke="var(--min-tinta)" strokeWidth="2" />
          <rect x="140" y="60" width="40" height="30" rx="4" fill="var(--min-acento)" opacity="0.85" />
          <path d="M160 110v-20" stroke="var(--min-tinta)" strokeWidth="6" strokeLinecap="round" />
          <circle cx="160" cy="135" r="14" stroke="var(--min-tinta)" strokeWidth="3" />
        </g>
      )}
      {tipo === 'molecula' && (
        <g>
          {[
            [160, 50],
            [95, 125],
            [225, 125],
            [160, 150],
          ].map(([x, y]) => (
            <path key={`${x}${y}`} d={`M160 100L${x} ${y}`} stroke="var(--min-tinta)" strokeWidth="6" strokeLinecap="round" />
          ))}
          <circle cx="160" cy="100" r="26" fill="var(--min-tinta)" />
          {[
            [160, 50],
            [95, 125],
            [225, 125],
            [160, 150],
          ].map(([x, y]) => (
            <circle key={`h${x}${y}`} cx={x} cy={y} r="16" fill="var(--min-panel)" stroke="var(--min-tinta)" strokeWidth="2" />
          ))}
        </g>
      )}
      {tipo === 'documento' && (
        <g>
          <rect x="110" y="26" width="110" height="140" rx="6" fill="var(--min-panel)" stroke="var(--min-linea-fuerte)" strokeWidth="2" transform="rotate(-6 165 96)" />
          <rect x="120" y="20" width="110" height="140" rx="6" fill="var(--min-panel)" stroke="var(--min-tinta)" strokeWidth="2" />
          {[48, 66, 84, 102, 120].map((y, k) => (
            <path key={y} d={`M134 ${y}h${[80, 64, 76, 50, 70][k]}`} stroke="var(--min-linea-fuerte)" strokeWidth="5" strokeLinecap="round" />
          ))}
          <path d="M132 84h70" stroke="var(--min-resaltado)" strokeWidth="12" opacity="0.7" />
        </g>
      )}
      {tipo === 'linea' && (
        <g>
          <path d="M30 100H290" stroke="var(--min-tinta)" strokeWidth="3" />
          {[60, 120, 180, 240].map((x, k) => (
            <g key={x}>
              <circle cx={x} cy="100" r="9" fill={k === 2 ? 'var(--min-acento)' : 'var(--min-panel)'} stroke="var(--min-tinta)" strokeWidth="3" />
              <path d={`M${x - 26} ${k % 2 ? 132 : 58}h52`} stroke="var(--min-linea-fuerte)" strokeWidth="6" strokeLinecap="round" />
              <text x={x} y={k % 2 ? 158 : 40} textAnchor="middle" fill="var(--min-tinta)" fontSize="13">
                {['1918', '1920', '1923', '1924'][k]}
              </text>
            </g>
          ))}
        </g>
      )}
    </svg>
  );
}
