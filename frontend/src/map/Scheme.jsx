import React from 'react';
function StreetPattern() {
  return (
    <svg className="streets" viewBox="0 0 760 640" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <pattern
          id="blocks"
          width="143"
          height="103"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(-21)"
        >
          <rect width="143" height="103" fill="#e9eded" stroke="#fff" strokeWidth="9" />
          <path
            stroke="#d7dfe3"
            strokeWidth="9"
            fill="none"
            d="M22 18H69M77 18H123V40M23 31V77H65M80 76H125V58M43 40H96V52"
          />
          <path stroke="#cddfd5" strokeWidth="12" d="M66 58H38" />
        </pattern>
      </defs>
      <rect width="760" height="640" fill="url(#blocks)" />
      <path
        d="M36 197L192 138L230 234L79 297Z M521 359L689 294L764 379L548 471Z M320 28L463 0L490 65L351 109Z"
        fill="#c6e1d1"
      />
      <g fill="none" stroke="#fff" strokeWidth="13">
        <path d="M-20 440L784 129M-20 330L781 22M-10 541L776 239M138 -10L370 610M385 -20L602 547M509 -10L740 569" />
        <path d="M-20 100L88 338L230 445L518 490L800 414" />
      </g>
      <path d="M-30 531Q119 410 325 529T811 446L801 664H-15Z" fill="#cbe1d4" />
      <path d="M-30 580Q119 453 325 568T811 486" stroke="#aad4ed" strokeWidth="78" fill="none" />
      <path d="M161 455L267 671" stroke="#fff" strokeWidth="12" />
      <g fill="#75858d" fontSize="13" fontFamily="Arial,sans-serif">
        <text x="226" y="350" transform="rotate(-21 226 350)">
          проспект Мира
        </text>
        <text x="327" y="411" transform="rotate(-21 327 411)">
          проспект Ленина
        </text>
        <text x="428" y="80" transform="rotate(69 428 80)">
          ул. 30 лет Победы
        </text>
        <text x="72" y="230" fill="#577c69">
          Парк
        </text>
        <text x="465" y="608" fill="#447897" letterSpacing="4">
          ОБЬ
        </text>
      </g>
    </svg>
  );
}

export function Scheme({ rows, point, choose, open, highlight, setHighlight }) {
  const box = { west: 73.339, east: 73.47, south: 61.212, north: 61.287 };
  // При ручном вводе дальних координат расширяем видимую область.
  for (const p of [...rows, point].filter(Boolean)) {
    box.west = Math.min(box.west, p.lng - 0.006);
    box.east = Math.max(box.east, p.lng + 0.006);
    box.south = Math.min(box.south, p.lat - 0.006);
    box.north = Math.max(box.north, p.lat + 0.006);
  }
  const position = (p) => ({
    left: ((p.lng - box.west) / (box.east - box.west)) * 100 + '%',
    top: ((box.north - p.lat) / (box.north - box.south)) * 100 + '%',
  });
  function pick(e) {
    if (!choose) return;
    const rect = e.currentTarget.getBoundingClientRect();
    choose({
      lat: box.north - ((e.clientY - rect.top) / rect.height) * (box.north - box.south),
      lng: box.west + ((e.clientX - rect.left) / rect.width) * (box.east - box.west),
    });
  }
  return (
    <div className={'scheme ' + (choose ? 'pick' : '')} onClick={pick}>
      <StreetPattern />
      {rows.map((r) => (
        <button
          type="button"
          className={'pin ' + r.status + (highlight === r.id ? ' highlighted' : '')}
          onMouseEnter={() => setHighlight?.(r.id)}
          onMouseLeave={() => setHighlight?.(null)}
          onFocus={() => setHighlight?.(r.id)}
          onBlur={() => setHighlight?.(null)}
          key={r.id}
          style={position(r)}
          title={r.title}
          aria-label={'№ ' + r.id + ' ' + r.title}
          onClick={(e) => {
            e.stopPropagation();
            choose ? choose(r) : open(r.id);
          }}
        >
          {r.id}
        </button>
      ))}
      {point && <span className="target" style={position(point)} />}
      <small className="map-credit">Условная схема · координаты приблизительные</small>
    </div>
  );
}
