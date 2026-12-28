// LrnNest's own pixel art, drawn as text grids and rendered as crisp SVG (no image files).
// Each letter is a colour; "." is empty; "#" follows the surrounding text colour.
const INK = '#221a3a';
const COLORS = {
  '#': 'currentColor', k: INK, v: '#5b43d6', l: '#ab9cff', m: '#ffc145',
  w: '#fffdf8', g: '#39c98a', d: '#1f8f68', r: '#ff6f61', b: '#8a5a3c', t: '#c58a5c', s: '#62c6f2'
};

const SPRITES = {
  // Pip, the LrnNest owl
  owl: [
    '..kk........kk..',
    '..kvk......kvk..',
    '..kvvkkkkkkvvk..',
    '..kvvvvvvvvvvk..',
    '.kvwwwvvvvwwwvk.',
    '.kwwkkwvvwkkwwk.',
    '.kwwkkwmmwkkwwk.',
    '.kvwwwvmmvwwwvk.',
    '.kvvvvvvvvvvvvk.',
    'kvkvlllllllvvkvk',
    'kvkllvllvllllkvk',
    'kvkvllllllllvkvk',
    '.kkvvllvllvvvkk.',
    '...kvvvvvvvvk...',
    '....mm....mm....',
    '................'
  ],
  nest: [
    '....ssss........',
    '...ssssss.sss...',
    '...sssssssssss..',
    'bt.ssssssssss.tb',
    'btbtbtbtbtbtbtbt',
    '.ttbbttbbttbbtt.',
    '..bbttbbttbbtt..',
    '....bbbbbbbb....'
  ],
  star: ['....mm....', '....mm....', '...mmmm...', 'mmmmmmmmmm', '.mmmmmmmm.', '..mmmmmm..', '..mmmmmm..', '.mmm..mmm.', '.mm....mm.'],
  flame: ['....r.....', '....rr....', '...rrr..r.', '..rrrr.rr.', '.rrrmrrrr.', '.rrmmmrrr.', 'rrmmmmmrr.', 'rrmmwmmrr.', '.rmwwwmr..', '..rrrrr...'],
  trophy: ['.kkkkkkkk.', 'kkmmmmmmkk', 'k.mwmmmm.k', 'kkmwmmmmkk', '..mmmmmm..', '...mmmm...', '....mm....', '....mm....', '..kkkkkk..', '.kkkkkkkk.'],
  book: ['kkkk..kkkk', 'kwwwkkwwwk', 'kwvvwwvvwk', 'kwwwwwwwwk', 'kwvvwwvvwk', 'kwwwwwwwwk', 'kwvvwwvvwk', 'kwwwkkwwwk', 'kkkk..kkkk'],
  video: ['..........', 'kkkkkkk...', 'kssssskk.k', 'ksswsskkkk', 'ksssssksrk', 'kssssskkkk', 'kkkkkkk..k', '..........'],
  medal: ['rr....ss', '.rr..ss.', '..rrss..', '..kkkk..', '.kxxxxk.', 'kxxwxxxk', 'kxxxxxxk', '.kxxxxk.', '..kkkk..'],
  cap: ['....kkkk....', '..kkvvvvkk..', 'kkvvvvvvvvkk', '..kkvvvvkkm.', '...kvvvvk.m.', '...kvkkvk.m.', '...kkkkkk.mm'],
  shield: ['kkkkkkkkkk', 'kssssssssk', 'ksswwsssk.', 'kswwssssk.', 'kssssssssk', '.kssssssk.', '..kssssk..', '...kkkk...'],
  sun: ['....##....', '.#..##..#.', '..#....#..', '...####...', '##.####.##', '##.####.##', '...####...', '..#....#..', '.#..##..#.', '....##....'],
  moon: ['...####...', '..###.....', '.###......', '####......', '####......', '####......', '.####...#.', '..#######.', '...#####..'],
  soundOn: ['....#.....', '...##...#.', '..###.#..#', '#####..#.#', '#####..#.#', '#####..#.#', '..###.#..#', '...##...#.', '....#.....'],
  soundOff: ['....#.....', '...##.....', '..###.....', '#####.#..#', '#####..##.', '#####.#..#', '..###.....', '...##.....', '....#.....'],
  lock: ['..kkkk..', '.k....k.', '.k....k.', 'kkkkkkkk', 'kmmmmmmk', 'kmmkkmmk', 'kmmkkmmk', 'kmmmmmmk', 'kkkkkkkk'],
  // Menu icons, one colour
  home: ['....##....', '...####...', '..######..', '.########.', '##########', '.#......#.', '.#..##..#.', '.#..##..#.', '.###..###.'],
  courses: ['####..####', '#...##...#', '#.#.##.#.#', '#...##...#', '#.#.##.#.#', '#...##...#', '####..####', '....##....'],
  groups: ['..##..##..', '.####.###.', '..##..##..', '..........', '.####.###.', '##########', '##########'],
  live: ['#######...', '#.....#..#', '#.##..#.##', '#.##..####', '#.....#.##', '#######..#'],
  tasks: ['.########.', '.#......#.', '.#.####.#.', '.#......#.', '.#.####.#.', '.#......#.', '.#.##...#.', '.#......#.', '.########.'],
  ranks: ['##########', '#.######.#', '#.######.#', '##########', '..######..', '...####...', '....##....', '..######..'],
  building: ['....##....', '..######..', '##########', '.#.#..#.#.', '.########.', '.#.#..#.#.', '.########.', '.###..###.', '##########']
};

function Pixels({ rows, x = 0, y = 0, size = 1, fills = {} }) {
  return rows.flatMap((row, r) => [...row].map((c, i) => (
    COLORS[c] || fills[c] ? <rect key={`${r}-${i}`} x={x + i * size} y={y + r * size} width={size} height={size} fill={fills[c] || COLORS[c]} /> : null
  )));
}

export function Sprite({ name, className = 'h-6 w-6' }) {
  const rows = SPRITES[name];
  return (
    <svg viewBox={`0 0 ${rows[0].length} ${rows.length}`} className={`pixelated shrink-0 ${className}`} aria-hidden="true">
      <Pixels rows={rows} />
    </svg>
  );
}

// The same name always gets the same art.
const hash = (text = '') => [...text].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7);

const FEATHERS = ['#5b43d6', '#ff6f61', '#39c98a', '#62c6f2', '#ffc145', '#8a5a3c', '#d85ca8', '#685e8c'];
const BACKDROPS = ['#e4dfff', '#ffe9b8', '#d3f4e4', '#d6f0fc', '#ffdcd7'];
const BIRD = [
  '............', '....kkkk....', '...kffffk...', '..kffffffk..', '..kwkffwkk..', '..kffmmffk..',
  '.kffllllffk.', '.kfllllllfk.', '.kffllllffk.', '..kffffffk..', '...kmkkmk...', '............'
];
const CRESTS = [['.....kk.....'], ['....k..k....'], ['...k.kk.k...'], ['............']];

/** Every student is a little bird, coloured from their name. */
export function Avatar({ name, className = 'h-8 w-8' }) {
  const h = hash(name?.replace(/ \((you|host)\)$/, '')); // same bird wherever the name appears
  const feather = FEATHERS[h % FEATHERS.length];
  const rows = [CRESTS[(h >>> 5) % CRESTS.length][0], ...BIRD.slice(1)];
  return (
    <svg viewBox="0 0 12 12" className={`pixelated shrink-0 border border-ink ${className}`} aria-hidden="true">
      <rect width="12" height="12" fill={BACKDROPS[(h >>> 9) % BACKDROPS.length]} />
      {rows.flatMap((row, y) => [...row].map((c, x) => {
        const fill = c === 'f' ? feather : COLORS[c];
        return fill ? <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill={fill} /> : null;
      }))}
    </svg>
  );
}

/** A group's banner: a mirrored 5x5 emblem. */
export function Crest({ name, className = 'h-10 w-10' }) {
  const h = hash(name);
  const cells = [];
  for (let y = 0; y < 5; y += 1) {
    for (let x = 0; x < 3; x += 1) {
      if ((h >>> (y * 3 + x)) & 1 || (x === 2 && y === 2)) {
        cells.push([x + 1, y + 1]);
        if (x < 2) cells.push([5 - x, y + 1]);
      }
    }
  }
  return (
    <svg viewBox="0 0 7 7" className={`pixelated shrink-0 border border-ink ${className}`} aria-hidden="true">
      <rect width="7" height="7" fill={FEATHERS[(h >>> 17) % FEATHERS.length]} />
      {cells.map(([x, y]) => <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill="#fffdf8" />)}
    </svg>
  );
}

const SKIES = [['#2d2070', '#4932b4', '#ffc145'], ['#62c6f2', '#d6f0fc', '#fffdf8'], ['#ff6f61', '#ffc145', '#fffdf8'], ['#1f8f68', '#39c98a', '#d3f4e4']];

/** A small landscape that is different for every course. */
export function Landscape({ name, className = 'h-16 w-full' }) {
  const h = hash(name);
  const [sky, low, sun] = SKIES[h % SKIES.length];
  return (
    <svg viewBox="0 0 64 16" preserveAspectRatio="xMidYMid slice" className={`pixelated ${className}`} aria-hidden="true">
      <rect width="64" height="16" fill={sky} />
      <rect y="9" width="64" height="7" fill={low} />
      <rect x={8 + (h % 44)} y="3" width="4" height="4" fill={sun} />
      {Array.from({ length: 16 }, (_, i) => {
        const height = 2 + ((h >>> (i % 24)) & 3) + (i % 3 === 0 ? 1 : 0);
        return <rect key={i} x={i * 4} y={16 - height} width="4" height={height} fill="#221a3a" />;
      })}
    </svg>
  );
}

const METALS = ['#ffc145', '#cfd6e6', '#d58a55'];

export function Medal({ rank, className = 'h-6 w-6' }) {
  return (
    <svg viewBox="0 0 8 9" className={`pixelated ${className}`} role="img" aria-label={`Rank ${rank}`}>
      <Pixels rows={SPRITES.medal} fills={{ x: METALS[rank - 1] }} />
    </svg>
  );
}

export function Logo({ className = 'text-2xl' }) {
  return (
    <span className={`inline-flex items-center gap-2 font-tag ${className}`}>
      <Sprite name="owl" className="h-[1.4em] w-[1.4em]" />
      <span>LrnNest</span>
    </span>
  );
}

/** Pip saying something. */
export function OwlSays({ children }) {
  return (
    <div className="mb-6 flex items-end gap-3">
      <Sprite name="owl" className="h-16 w-16" />
      <p className="border bg-white px-4 py-3 font-pixel shadow text-gray-900">{children}</p>
    </div>
  );
}

const STARS = [[8, 7], [23, 16], [39, 5], [57, 12], [74, 4], [92, 18], [108, 8], [121, 22], [150, 30], [14, 30], [66, 26], [84, 33]];
const BUILDINGS = [[6, 52, 22], [30, 44, 16], [48, 58, 26], [76, 50, 18]];

/** The night campus: lit hostel windows, a big tree, and Pip in the nest. */
export function CampusScene({ className = '' }) {
  return (
    <svg viewBox="0 0 160 90" className={`pixelated w-full ${className}`} role="img" aria-label="Pixel art: an owl in a nest on a tree above a campus at night">
      <rect width="160" height="90" fill="#2d2070" />
      <rect y="46" width="160" height="44" fill="#3a2890" />
      <rect y="66" width="160" height="24" fill="#4932b4" />
      {STARS.map(([x, y], i) => (
        <rect key={x} x={x} y={y} width="1" height="1" fill="#fffdf8" className={i % 3 === 0 ? 'px-twinkle' : undefined} />
      ))}
      {/* moon */}
      <path fill="#ffc145" d="M72 9h8v2h3v3h2v8h-2v3h-3v2h-8v-2h-3v-3h-2v-8h2v-3h3z" />
      <path fill="#2d2070" d="M78 9h2v2h3v3h2v5h-5v-2h-3v-6h1z" />

      {BUILDINGS.map(([x, y, w]) => (
        <g key={x}>
          <rect x={x} y={y} width={w} height={78 - y} fill={INK} />
          <rect x={x + 2} y={y - 3} width={w - 4} height="3" fill={INK} />
          {Array.from({ length: Math.floor((w - 3) / 5) * Math.floor((74 - y) / 7) }, (_, i) => {
            const perRow = Math.floor((w - 3) / 5);
            return <rect key={i} x={x + 3 + (i % perRow) * 5} y={y + 4 + Math.floor(i / perRow) * 7} width="2" height="3" fill={(i * 7 + x) % 5 < 2 ? '#ffc145' : '#51486f'} />;
          })}
        </g>
      ))}

      {/* ground */}
      <rect y="76" width="160" height="3" fill="#39c98a" />
      <rect y="79" width="160" height="11" fill="#1f8f68" />
      {[4, 19, 37, 63, 88, 101, 149].map((x) => <rect key={x} x={x} y="82" width="3" height="1" fill="#39c98a" />)}

      {/* tree */}
      <path fill="#8a5a3c" d="M122 76V54h-14v-4h14v-8h8v34h3v3h-14v-3z" />
      <path fill="#1f8f68" d="M112 22h28v4h8v6h6v16h-6v5h-12v-4h-8v-4h-8v-4h-10v-4h-6V28h8z" />
      <path fill="#39c98a" d="M116 22h20v4h-20zM108 30h10v4h-10zM130 32h14v4h-14zM120 39h8v3h-8zM143 42h6v3h-6z" />

      {/* Pip in the nest, on the low branch */}
      <Pixels rows={SPRITES.owl} x={97} y={30} />
      <g className="px-wink">
        <rect x="101" y="35" width="2" height="2" fill="#5b43d6" />
        <rect x="107" y="35" width="2" height="2" fill="#5b43d6" />
      </g>
      <Pixels rows={SPRITES.nest} x={97} y={44} />
    </svg>
  );
}
