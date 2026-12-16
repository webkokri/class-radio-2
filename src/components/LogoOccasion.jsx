/* The logo on a Canadian occasion (see data/occasions.js): a hat or prop on the logo, a few things floating around it. */
const Santa = () => (
  <svg className="oc-hat oc-hat--santa" viewBox="0 0 50 34" aria-hidden="true">
    <path d="M5 26C6 12 16 3 28 3c8 0 13 4 15 11 1 3 1 8 1 12z" fill="#d6202b" stroke="#8d1019" strokeWidth="1.2" />
    <rect x="2" y="23" width="46" height="9" rx="4.500" fill="#fff" stroke="#c9d6e6" strokeWidth="1" />
    <circle className="oc-pom" cx="44" cy="10" r="5.500" fill="#fff" stroke="#c9d6e6" strokeWidth="1" />
  </svg>
);
const Party = () => (
  <svg className="oc-hat oc-hat--party" viewBox="0 0 40 44" aria-hidden="true">
    <path d="M20 5L35 40H5z" fill="#ffb400" stroke="#b97a00" strokeWidth="1.200" strokeLinejoin="round" />
    <path d="M13 24l14-6M9.500 33l21-9" stroke="#ff4d6d" strokeWidth="3" strokeLinecap="round" fill="none" />
    <circle className="oc-pom" cx="20" cy="5" r="4" fill="#2f9bff" />
  </svg>
);
const Bunny = () => (
  <svg className="oc-hat oc-hat--bunny" viewBox="0 0 52 34" aria-hidden="true">
    <g className="oc-ear oc-ear--l"><ellipse cx="17" cy="15" rx="6" ry="14" fill="#fff" stroke="#c9d6e6" strokeWidth="1.200" /><ellipse cx="17" cy="16" rx="2.800" ry="9" fill="#ffb3c8" /></g>
    <g className="oc-ear oc-ear--r"><ellipse cx="35" cy="15" rx="6" ry="14" fill="#fff" stroke="#c9d6e6" strokeWidth="1.200" /><ellipse cx="35" cy="16" rx="2.800" ry="9" fill="#ffb3c8" /></g>
  </svg>
);
const Witch = () => (
  <svg className="oc-hat oc-hat--witch" viewBox="0 0 50 38" aria-hidden="true">
    <path d="M15 28L27 2l4 3 6 23z" fill="#3a1f5c" stroke="#1d0f33" strokeWidth="1.200" strokeLinejoin="round" />
    <path d="M14.500 24h22l.8 4h-24z" fill="#ff7a1a" />
    <ellipse cx="25" cy="30" rx="22" ry="5" fill="#2a1646" stroke="#1d0f33" strokeWidth="1.200" />
  </svg>
);
const Leprechaun = () => (
  <svg className="oc-hat oc-hat--leprechaun" viewBox="0 0 44 36" aria-hidden="true">
    <rect x="11" y="3" width="22" height="24" rx="2.500" fill="#1f9d4d" stroke="#0e6a31" strokeWidth="1.200" />
    <rect x="11" y="19" width="22" height="6" fill="#0e6a31" />
    <rect x="19" y="18.500" width="6" height="7" rx="1" fill="#ffd24a" stroke="#c99a00" strokeWidth="0.800" />
    <ellipse cx="22" cy="28" rx="19" ry="4.500" fill="#1f9d4d" stroke="#0e6a31" strokeWidth="1.200" />
  </svg>
);
const Poppy = () => (
  <svg className="oc-poppy" viewBox="0 0 30 40" aria-hidden="true">
    <path d="M15 22c0 8-2 12-6 17" stroke="#2f7d32" strokeWidth="2" strokeLinecap="round" fill="none" />
    <g fill="#d4142a" stroke="#8c0b1a" strokeWidth="0.800">
      <circle cx="15" cy="7.500" r="6" /><circle cx="22.500" cy="13" r="6" /><circle cx="19.500" cy="21" r="6" /><circle cx="10.500" cy="21" r="6" /><circle cx="7.500" cy="13" r="6" />
    </g>
    <circle cx="15" cy="15.500" r="3.800" fill="#1b1b1b" />
  </svg>
);

const Shirt = () => (
  <svg className="oc-poppy oc-shirt" viewBox="0 0 34 32" aria-hidden="true">
    <path d="M11 2c1.500 3 3.500 4 6 4s4.500-1 6-4l9 5-3.500 8-3.500-2v17H9V13l-3.500 2L2 7z" fill="#ff7a1a" stroke="#c4560a" strokeWidth="1.200" strokeLinejoin="round" />
  </svg>
);
/* a knitted toque: body, ribbed cuff, pom-pom */
const Toque = ({ body, cuff, pom, leaf, name }) => (
  <svg className={`oc-hat oc-hat--${name}`} viewBox="0 0 50 34" aria-hidden="true">
    <path d="M6 26C6 10 16 3 26 3s20 7 20 23z" fill={body} stroke="#00000033" strokeWidth="1" />
    <rect x="3" y="22" width="44" height="9" rx="4.500" fill={cuff} stroke="#00000033" strokeWidth="1" />
    <path d="M10 23v7M16 23v7M22 23v7M28 23v7M34 23v7M40 23v7" stroke="#00000022" strokeWidth="1.200" />
    <circle className="oc-pom" cx="26" cy="3.500" r="5.500" fill={pom} stroke="#00000033" strokeWidth="1" />
    {leaf && <text x="26" y="19" fontSize="12" textAnchor="middle">🍁</text>}
  </svg>
);
const Maple = () => <Toque name="maple" body="#fff" cuff="#e8112d" pom="#e8112d" leaf />;
const FamilyToque = () => <Toque name="toque" body="#2f7bff" cuff="#fff" pom="#fff" />;
const Bow = () => (
  <svg className="oc-hat oc-hat--bow" viewBox="0 0 48 26" aria-hidden="true">
    <path d="M24 15C16 0 2 3 4 12c2 8 14 6 20 3zM24 15c8-15 22-12 20-3-2 8-14 6-20 3z" fill="#d6202b" stroke="#8d1019" strokeWidth="1.200" />
    <path d="M20 17l-6 8M28 17l6 8" stroke="#d6202b" strokeWidth="3.500" strokeLinecap="round" />
    <circle cx="24" cy="15" r="4.500" fill="#ffc400" stroke="#b97a00" strokeWidth="1" />
  </svg>
);
const Crown = () => (
  <svg className="oc-hat oc-hat--crown" viewBox="0 0 52 30" aria-hidden="true">
    <path d="M4 26L7 8l11 9 8-13 8 13 11-9 3 18z" fill="#ffc400" stroke="#b97a00" strokeWidth="1.400" strokeLinejoin="round" />
    <rect x="4" y="24" width="44" height="5" rx="2" fill="#e0a800" stroke="#b97a00" strokeWidth="1" />
    <circle cx="26" cy="19" r="2.600" fill="#d6202b" /><circle cx="14" cy="21" r="2" fill="#2f7bff" /><circle cx="38" cy="21" r="2" fill="#1fb85a" />
  </svg>
);
const TopHat = () => (
  <svg className="oc-hat oc-hat--tophat" viewBox="0 0 52 32" aria-hidden="true">
    <rect x="14" y="2" width="24" height="22" rx="2.500" fill="#1d1d26" stroke="#000" strokeWidth="1" />
    <rect x="14" y="16" width="24" height="5" fill="#d6202b" />
    <ellipse cx="26" cy="25" rx="22" ry="4.500" fill="#1d1d26" stroke="#000" strokeWidth="1" />
  </svg>
);
const HardHat = () => (
  <svg className="oc-hat oc-hat--hardhat" viewBox="0 0 52 30" aria-hidden="true">
    <path d="M6 24C6 10 14 4 26 4s20 6 20 20z" fill="#ffc400" stroke="#b97a00" strokeWidth="1.300" />
    <rect x="22" y="3" width="8" height="21" fill="#e0a800" />
    <rect x="2" y="22" width="48" height="5.500" rx="2.700" fill="#ffc400" stroke="#b97a00" strokeWidth="1.300" />
  </svg>
);
const Pilgrim = () => (
  <svg className="oc-hat oc-hat--pilgrim" viewBox="0 0 52 32" aria-hidden="true">
    <path d="M14 3h24l3 21H11z" fill="#2b2b33" stroke="#000" strokeWidth="1" />
    <rect x="12" y="17" width="28" height="5.500" fill="#d9822b" />
    <rect x="22" y="16" width="8" height="7.500" rx="1" fill="none" stroke="#ffd24a" strokeWidth="1.800" />
    <ellipse cx="26" cy="25" rx="23" ry="4.500" fill="#2b2b33" stroke="#000" strokeWidth="1" />
  </svg>
);
const Flowers = () => (
  <svg className="oc-hat oc-hat--flowers" viewBox="0 0 52 22" aria-hidden="true">
    <path d="M3 18Q26-4 49 18" fill="none" stroke="#3a9a4a" strokeWidth="2.600" strokeLinecap="round" />
    {[[9, 13, '#ff7aa8'], [17, 7.500, '#fff'], [26, 5.500, '#ffd23b'], [35, 7.500, '#ff9ac1'], [43, 13, '#fff']].map(([x, y, c]) => (
      <g key={x}>
        <circle cx={x} cy={y} r="4.800" fill={c} stroke="#00000022" strokeWidth="0.800" />
        <circle cx={x} cy={y} r="1.800" fill={c === '#ffd23b' ? '#e0731a' : '#ffd23b'} />
      </g>
    ))}
  </svg>
);
const Hearts = () => {
  const heart = 'M0 4C0-2 7-2 7 3 7-2 14-2 14 4c0 6-7 9-7 12C7 13 0 10 0 4z';
  return (
    <svg className="oc-hat oc-hat--hearts" viewBox="0 0 52 32" aria-hidden="true">
      <path d="M20 31C19 22 14 16 11 14M32 31C33 22 38 16 41 14" fill="none" stroke="#c2185b" strokeWidth="2" strokeLinecap="round" />
      <g className="oc-ear oc-ear--l"><path d={heart} transform="translate(2 0)" fill="#ff3d7f" stroke="#a3124f" strokeWidth="1" /></g>
      <g className="oc-ear oc-ear--r"><path d={heart} transform="translate(36 0)" fill="#ff6fa5" stroke="#a3124f" strokeWidth="1" /></g>
    </svg>
  );
};

const HATS = { maple: Maple, toque: FamilyToque, bow: Bow, crown: Crown, tophat: TopHat, hardhat: HardHat, pilgrim: Pilgrim, flowers: Flowers, hearts: Hearts, santa: Santa, party: Party, bunny: Bunny, witch: Witch, leprechaun: Leprechaun };

/* hat: worn on top · top: an emoji above · corner: an emoji beside · float: things drifting up or down ·
   flakes / bursts: snow and fireworks · bats: flying across · poppy: pinned on */
const LOOKS = {
  familyday: { hat: 'toque', corner: '⛸️', flakes: true },
  lunarnewyear: { top: '🏮', bursts: true, float: ['✨', '🧧', '✨'], dir: 'up' },
  vaisakhi: { corner: '🌾', float: ['🌼', '🧡', '🌾'], dir: 'up' },
  eidfitr: { top: '🌙', float: ['⭐', '✨', '⭐'], dir: 'up' },
  eidadha: { top: '🌙', float: ['⭐', '✨', '🕌'], dir: 'up' },
  indigenous: { corner: '☀️', spin: true, float: ['🪶', '🪶'], dir: 'down' },
  labourday: { hat: 'hardhat', corner: '🛠️' },
  orangeshirt: { shirt: true, float: ['🧡'], dir: 'up' },
  diwali: { corner: '🪔', flicker: true, bursts: true, float: ['✨', '⭐', '✨'], dir: 'up' }, // sparks, not flying lamps
  hanukkah: { corner: '🕎', float: ['✨', '💙', '⭐'], dir: 'up' },
  christmas: { hat: 'santa', flakes: true },
  boxingday: { hat: 'bow', corner: '🎁', flakes: true },
  newyear: { hat: 'party', bursts: true, float: ['🎉', '✨', '🎊'], dir: 'up' },
  valentines: { hat: 'hearts', corner: '💘', float: ['❤️', '💖', '💕', '💗'], dir: 'up' },
  stpatricks: { hat: 'leprechaun', float: ['☘️', '🍀', '☘️'], dir: 'down' },
  easter: { hat: 'bunny', corner: '🥚' },
  mothersday: { hat: 'flowers', corner: '💐', float: ['🌸', '🌸'], dir: 'down' },
  victoriaday: { hat: 'crown', bursts: true },
  fathersday: { hat: 'tophat', float: ['⭐', '🏆'], dir: 'up' },
  canadaday: { hat: 'maple', corner: '🍁', bursts: true, float: ['🍁', '🍁', '🍁'], dir: 'down' },
  thanksgiving: { hat: 'pilgrim', corner: '🥧', float: ['🍂', '🍁', '🍂'], dir: 'down' },
  halloween: { hat: 'witch', corner: '🎃', bats: true },
  remembrance: { poppy: true },
};

export default function LogoOccasion({ id }) {
  const look = LOOKS[id];
  if (!look) return null;
  const Hat = HATS[look.hat];
  return (
    <>
      {Hat && <Hat />}
      {look.top && <span className="oc-top">{look.top}</span>}
      {look.corner && <span className={`oc-corner ${look.spin ? 'oc-corner--spin' : ''} ${look.flicker ? 'oc-corner--flicker' : ''}`}>{look.corner}</span>}
      {look.poppy && <Poppy />}
      {look.shirt && <Shirt />}
      {look.float && (
        <span className={`oc-float oc-float--${look.dir}`}>
          {[0, 1, 2, 3, 4].map((k) => <i key={k}>{look.float[k % look.float.length]}</i>)}
        </span>
      )}
      {look.flakes && <span className="lw-fall lw-flakes">{[0, 1, 2, 3, 4, 5].map((k) => <i key={k}>❄</i>)}</span>}
      {look.bursts && <span className="oc-bursts"><i /><i /><i /></span>}
      {look.bats && <span className="oc-bats"><i>🦇</i><i>🦇</i></span>}
    </>
  );
}
