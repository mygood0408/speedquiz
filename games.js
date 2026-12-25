/* 게임 선택 화면 · 윷놀이 · 사다리 타기 · 경마 (app.js 의 공용 함수를 쓴다) */
const rnd = n => Math.floor(Math.random() * n);
const strong = c => c.replace('80% 85%', '65% 50%');
const opts = (name, list, cur) => `<div class="opt" role="group">${list.map(([v, label]) => `<button data-${name}="${v}" class="${v === cur ? 'sel' : ''}" aria-pressed="${v === cur}">${label}</button>`).join('')}</div>`;
const pickOpt = (name, obj, key, redraw, cast = Number) => $$(`[data-${name}]`).forEach(b => b.onclick = () => { obj[key] = cast(b.dataset[name]); redraw(); });
const fullscreen = () => document.documentElement.requestFullscreen?.().catch(() => {});

const fanfare = () => { [523, 659, 784, 1046].forEach((f, i) => beep(f, i < 3 ? .16 : .6, 'triangle', .4, i * .16)); navigator.vibrate?.([150, 80, 300]); };

/* ---------- 게임 선택 ---------- */
const GAMES = [
  ['quiz', '스피드 퀴즈', '#ffd6d6', '❓', () => setup()],
  ['yut', '윷놀이', '#ffe0c2', '🪵', () => yutSetup()],
  ['ladder', '사다리 타기', '#d9f4d6', '🪜', () => ladderSetup()],
  ['croc', '악어 이빨', '#d6e8ff', '🐊', () => { audio(); fullscreen(); crocStart(); }],
  ['race', '경마', '#ecdcff', '🏇', () => derbySetup()]
];
function home() {
  stop();
  document.body.classList.add('any');
  screen.orientation?.unlock?.();
  app.innerHTML = `<div class="home"><div class="big">무슨 놀이 할까?</div>
    <div class="games">${GAMES.map(([id, name, color, icon, go]) => `<button class="card" id="g-${id}" style="background:${color}"><span>${icon}</span>${name}</button>`).join('')}</div></div>`;
  GAMES.forEach(([id, , , , go]) => $(`#g-${id}`).onclick = go);
}

/* 팀 칸 + 게임별 설정이 있는 공통 준비 화면 */
function prepare(title, panel, redraw, bind, start, startLabel = '시작 ▶', anyWay = false, extra = '') {
  stop();
  document.body.classList.toggle('any', anyWay); // 세로도 되는 화면은 그리기 전에 표시해야 글자 크기를 맞게 잰다
  const scroll = $('.options')?.scrollTop || 0;
  app.innerHTML = `<div class="screen"><div class="cols">${teamsBox()}
    <div class="box options"><div>${title}</div>${panel}</div></div>
    <div class="bar"><button id="games">◀ 게임</button>${extra}<button class="wide go" id="start" ${roster.teams.length < 2 ? 'disabled' : ''}>${roster.teams.length < 2 ? '2개 이상 필요해요' : startLabel}</button></div></div>`;
  $('.options').scrollTop = scroll;
  bindTeams(redraw); bind();
  $('#games').onclick = home;
  $('#start').onclick = () => { tidyTeams(); audio(); fullscreen(); start(); };
}

/* ========== 윷놀이 ========== */
const PIECES = { animal: ['동물', ['🐴', '🐰', '🐢', '🐶', '🐱', '🐘']], stone: ['색깔 돌', ['', '', '', '', '', '']], car: ['탈것', ['🚗', '🚌', '🚒', '🚜', '🚓', '🚕']], fruit: ['과일', ['🍎', '🍌', '🍇', '🍓', '🍊', '🍉']] };
const yut = load('sq.yut', { count: 4, kind: 'animal', app: 1, back: 1, die: 1, move: 1, swap: 1 });
function yutSetup() {
  useRoster();
  const redraw = () => { save('sq.yut', yut); save('sq.cfg', cfg); yutSetup(); };
  const row = (label, name, list, key) => `<div class="row"><b>${label}</b>${opts(name, list, yut[key])}</div>`;
  const nums = [[0, '없음'], [1, '1'], [2, '2'], [3, '3']];
  prepare('윷놀이 설정',
    row('말 개수', 'count', [1, 2, 3, 4].map(n => [n, n]), 'count') +
    row('말 종류', 'kind', Object.entries(PIECES).map(([k, v]) => [k, v[0]]), 'kind') +
    row('윷', 'app', [[1, '앱에서 던지기'], [0, '진짜 윷 + 판만']], 'app') +
    row('백도', 'back', [[1, '있음'], [0, '없음']], 'back') +
    row('💀 죽는 칸', 'die', nums, 'die') + row('➡️ 이동 칸', 'move', nums, 'move') + row('🔄 바꾸는 칸', 'swap', nums, 'swap'),
    redraw, () => {
      ['count', 'app', 'back', 'die', 'move', 'swap'].forEach(k => pickOpt(k, yut, k, redraw));
      pickOpt('kind', yut, 'kind', redraw, String);
    }, yutStart);
}

// 말판: 0~19 바깥(0 = 출발·도착, 반시계 방향), 20~28 지름길, 22 = 한가운데
const YP = (() => {
  const p = [], step = [[92, 92, 0, -16.8], [92, 8, -16.8, 0], [8, 8, 0, 16.8], [8, 92, 16.8, 0]];
  for (let i = 0; i < 20; i++) { const [x, y, dx, dy] = step[i / 5 | 0]; p[i] = [x + dx * (i % 5), y + dy * (i % 5)]; }
  const q = (x0, y0, x1, y1, k) => [x0 + (x1 - x0) * k / 6, y0 + (y1 - y0) * k / 6];
  [[20, 1], [21, 2], [22, 3], [23, 4], [24, 5]].forEach(([n, k]) => p[n] = q(92, 8, 8, 92, k));
  [[25, 1], [26, 2], [27, 4], [28, 5]].forEach(([n, k]) => p[n] = q(8, 8, 92, 92, k));
  return p;
})();
const PATH_A = [1, 2, 3, 4, 5, 20, 21, 22, 23, 24, 15], PATH_B = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 25, 26, 22, 27, 28, 0];
// 순간 이동한 말이 뒤로/앞으로 갈 수 있도록 지나온 길을 만들어 준다
const trailTo = n => n >= 20 ? (PATH_A.includes(n) ? PATH_A : PATH_B).slice(0, (PATH_A.includes(n) ? PATH_A : PATH_B).indexOf(n) + 1) : Array.from({ length: n }, (_, i) => i + 1);
function nextNode(pos, prev, first) {
  if (first) { if (pos === 5) return 20; if (pos === 10) return 25; if (pos === 22) return 27; }
  if (pos === 21) return 22; if (pos === 26) return 22;
  if (pos === 22) return prev === 21 ? 23 : 27;
  if (pos === 24) return 15; if (pos === 28) return 0;
  return pos === 19 ? 0 : pos + 1;
}
// 말을 steps 칸 움직였을 때 거치는 칸들. 'out' = 다 돌았다
function route(trail, steps) {
  if (steps < 0) { const t = trail.slice(0, -1); return [t.length ? t : [trail[0] === 0 ? 19 : 0]]; }
  const seq = []; let t = trail;
  for (let k = 0; k < steps; k++) {
    const pos = t[t.length - 1];
    if (pos === 0) { seq.push('out'); break; }
    t = [...t, t.length ? nextNode(pos, t[t.length - 2], k === 0) : 1];
    seq.push(t);
  }
  return seq;
}
const YUT_NAME = { 1: '도', 2: '개', 3: '걸', 4: '윷', 5: '모', '-1': '백도' };

let Y; // 진행 중인 판
function yutStart() {
  const n = cfg.teams.length, icons = PIECES[yut.kind][1];
  const free = shuffle(Array.from({ length: 29 }, (_, i) => i).filter(i => ![0, 5, 10, 15, 22].includes(i)));
  const special = {};
  ['die', 'move', 'swap'].forEach(type => { for (let k = 0; k < yut[type]; k++) special[free.pop()] = { type }; });
  Object.values(special).filter(s => s.type === 'move').forEach(s => s.to = free.pop()); // 도착 칸은 특수 칸이 아니다
  Y = {
    order: shuffle(cfg.teams.map((_, i) => i)), turn: 0, throws: 1, value: null, sticks: null, msg: '', busy: false, swap: null, winner: null, special,
    pieces: Array.from({ length: n }, (_, t) => Array.from({ length: yut.count }, () => ({ t, trail: [], out: false, icon: icons[t] })))
  };
  yutDraw();
}
const yTeam = () => Y.order[Y.turn];
const posOf = p => p.trail[p.trail.length - 1];
const onBoard = t => Y.pieces[t].filter(p => !p.out && p.trail.length);
// 같은 칸의 내 말은 업고 함께 간다
function movable() {
  if (Y.value === null || Y.busy || Y.swap) return [];
  const t = yTeam(), groups = new Map();
  onBoard(t).forEach(p => (groups.get(posOf(p)) || groups.set(posOf(p), []).get(posOf(p))).push(p));
  const list = [...groups.values()], home = Y.pieces[t].find(p => !p.out && !p.trail.length);
  if (home && Y.value > 0) list.push([home]);
  return list;
}
function yutDraw() {
  const t = yTeam(), can = movable(), team = cfg.teams[t];
  const line = (a, b, extra = '') => `<line x1="${YP[a][0]}" y1="${YP[a][1]}" x2="${YP[b][0]}" y2="${YP[b][1]}" ${extra}/>`;
  const marks = { die: '💀', move: '➡️', swap: '🔄' };
  const cells = YP.map(([x, y], i) => {
    const big = [0, 5, 10, 15, 22].includes(i), s = Y.special[i];
    return `<circle cx="${x}" cy="${y}" r="${big ? 6.2 : 4.2}" class="cell${s ? ' ' + s.type : ''}"/>${s ? `<text x="${x}" y="${y}" class="mark">${marks[s.type]}</text>` : ''}`;
  }).join('');
  const arrows = Object.entries(Y.special).filter(([, s]) => s.type === 'move').map(([i, s]) => line(i, s.to, 'class="jump" marker-end="url(#arrow)"')).join('');
  const groups = new Map();
  Y.pieces.flat().filter(p => !p.out && p.trail.length).forEach(p => { const k = p.t + ':' + posOf(p); groups.set(k, [...(groups.get(k) || []), p]); });
  const tokens = [...groups.values()].map(g => {
    const [x, y] = YP[posOf(g[0])], can1 = can.findIndex(c => c.includes(g[0]));
    return `<g class="piece${can1 >= 0 ? ' can' : ''}" ${can1 >= 0 ? `data-pick="${can1}"` : ''}><circle cx="${x}" cy="${y}" r="5.4" fill="${strong(cfg.colors[g[0].t])}"/><text x="${x}" y="${y}" class="mark">${g[0].icon}</text>${g.length > 1 ? `<circle cx="${x + 4.4}" cy="${y - 4.4}" r="2.8" fill="#fff"/><text x="${x + 4.4}" y="${y - 4.4}" class="num">${g.length}</text>` : ''}</g>`;
  }).join('');
  const sticks = Y.sticks ? `<div class="sticks">${Y.sticks.map((f, i) => `<i class="${f ? 'flat' : ''}">${f ? '✕✕' : ''}${i === 0 && yut.back ? '<b>●</b>' : ''}</i>`).join('')}</div>` : '';
  let action = '';
  const home = can.findIndex(g => !g[0].trail.length);
  if (Y.winner !== null) action = `<button class="go big" id="again">다시 하기</button>`;
  else if (Y.swap) action = `<div>어느 팀 말과 바꿀까요?</div>${Y.swap.targets.map((g, i) => `<button data-swap="${i}" style="background:${cfg.colors[g[0].t]}">${esc(cfg.teams[g[0].t])} ${g[0].icon} ${g.length}개</button>`).join('')}<button data-swap="-1">안 바꿈</button>`;
  else if (Y.value !== null) action = `<div class="sub">반짝이는 말을 누르세요</div>${home >= 0 ? `<button class="go" data-pick="${home}">새 말 내기</button>` : ''}`;
  else if (yut.app) action = `<button class="go big" id="throw" ${Y.busy ? 'disabled' : ''}>윷 던지기</button>`;
  else action = `<div class="sub">나온 윷을 누르세요</div><div class="opt">${[1, 2, 3, 4, 5].concat(yut.back ? [-1] : []).map(v => `<button data-val="${v}">${YUT_NAME[v]}</button>`).join('')}<button data-val="0">낙</button></div>`;
  app.innerHTML = `<div class="yut">
    <svg class="board" viewBox="0 0 100 103" aria-label="윷판">
      <defs><marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="4" markerHeight="4" orient="auto"><path d="M0 0L10 5L0 10z" fill="#c92a2a"/></marker></defs>
      <path class="road" d="M8 8H92V92H8ZM8 8L92 92M92 8L8 92"/>${arrows}${cells}<text x="90" y="100.8" class="start">출발·도착</text>${tokens}
    </svg>
    <div class="panel">
      <div class="box" style="background:${cfg.colors[Y.winner ?? t]}"><div class="big">${Y.winner !== null ? '🏆 ' + esc(cfg.teams[Y.winner]) + ' 승리!' : esc(team) + ' 차례'}</div></div>
      <div class="home-pieces">${Y.order.map(i => `<div style="background:${cfg.colors[i]}" class="${i === t ? 'now' : ''}">${esc(cfg.teams[i])} <b>${PIECES[yut.kind][1][i] || '●'}</b> 대기 ${Y.pieces[i].filter(p => !p.out && !p.trail.length).length} · 완주 ${Y.pieces[i].filter(p => p.out).length}</div>`).join('')}</div>
      ${sticks}
      <div class="result">${Y.msg}</div>
      ${action}
      <button id="quit">✕ 그만</button>
    </div></div>`;
  $('#quit').onclick = () => { if (Y.winner !== null || confirm('윷놀이를 그만할까요?')) yutSetup(); };
  $('#again')?.addEventListener('click', yutStart);
  $('#throw')?.addEventListener('click', yutThrow);
  $$('[data-val]').forEach(b => b.onclick = () => yutGot(+b.dataset.val));
  $$('[data-pick]').forEach(b => b.onclick = () => yutMove(can[b.dataset.pick]));
  $$('[data-swap]').forEach(b => b.onclick = () => yutSwap(+b.dataset.swap));
}
function yutThrow() {
  Y.busy = true; Y.msg = '…'; let k = 0;
  timer = setInterval(() => {
    Y.sticks = [0, 1, 2, 3].map(() => rnd(2)); beep(500 + rnd(400), .04, 'square', .2);
    if (++k < 8) return yutDraw();
    clearInterval(timer); Y.busy = false;
    const flat = Y.sticks.reduce((a, b) => a + b, 0);
    yutGot(flat === 0 ? 5 : flat === 1 && Y.sticks[0] && yut.back ? -1 : flat);
  }, 90);
}
function yutGot(v) {
  if (!v) { Y.msg = '낙! 다음 팀'; Y.throws = 1; return yutEnd(); }
  Y.value = v;
  if (v >= 4) Y.throws++; // 윷·모는 한 번 더
  Y.msg = `${YUT_NAME[v]}! ${v < 0 ? '뒤로 1칸' : v + '칸'}`;
  beep(v >= 4 ? 1046 : 784, .25, 'triangle', .4);
  if (!movable().length) { Y.msg += ' · 움직일 말이 없어요'; return yutEnd(); }
  yutDraw();
}
function yutMove(group) {
  if (!group || Y.busy) return;
  const value = Y.value, seq = route(group[0].trail, value);
  Y.value = null; Y.busy = true; Y.msg = `${YUT_NAME[value]}`;
  let k = 0;
  const step = () => {
    const s = seq[k++];
    if (s === 'out') group.forEach(p => { p.out = true; p.trail = []; });
    else group.forEach(p => p.trail = [...s]);
    beep(660, .05, 'sine', .3); yutDraw();
    if (k < seq.length) return void (timer = setTimeout(step, 220));
    timer = setTimeout(() => yutLand(group, value), 250);
  };
  step();
}
// 도착한 칸의 상대 말을 잡는다
function capture(group) {
  const pos = posOf(group[0]), caught = Y.pieces.flat().filter(p => p.t !== group[0].t && !p.out && p.trail.length && posOf(p) === pos);
  caught.forEach(p => p.trail = []);
  return caught.length > 0;
}
function yutLand(group, value) {
  Y.busy = false;
  if (group[0].out) { Y.msg = '🎉 완주!'; beep(1318, .35, 'triangle', .4); return yutAfter(false); }
  const s = Y.special[posOf(group[0])];
  if (s?.type === 'die') {
    group.forEach(p => p.trail = []); Y.msg = '💀 죽는 칸! 처음으로'; beep(160, .5, 'sawtooth', .4); navigator.vibrate?.(300);
    return yutAfter(false);
  }
  if (s?.type === 'move') { group.forEach(p => p.trail = trailTo(s.to)); Y.msg = '➡️ 화살표를 따라 이동!'; beep(880, .3, 'triangle', .4); }
  const got = capture(group);
  if (got) { Y.msg = '💥 잡았다!'; beep(200, .25, 'square', .4); navigator.vibrate?.(200); }
  const bonus = got && value < 4; // 윷·모로 잡으면 잡은 몫은 더 던지지 않는다
  if (s?.type === 'swap') {
    const map = new Map();
    Y.pieces.flat().filter(p => p.t !== group[0].t && !p.out && p.trail.length).forEach(p => { const k = p.t + ':' + posOf(p); map.set(k, [...(map.get(k) || []), p]); });
    if (map.size) { Y.swap = { group, targets: [...map.values()], bonus }; Y.msg = '🔄 자리 바꾸는 칸!'; return yutDraw(); }
  }
  yutAfter(bonus);
}
function yutSwap(i) {
  const { group, targets, bonus } = Y.swap; Y.swap = null;
  if (i >= 0) {
    const other = targets[i], mine = [...group[0].trail], theirs = [...other[0].trail];
    group.forEach(p => p.trail = [...theirs]); other.forEach(p => p.trail = [...mine]);
    Y.msg = '🔄 자리를 바꿨어요'; beep(988, .3, 'triangle', .4);
  }
  yutAfter(bonus);
}
function yutAfter(bonus) {
  const t = yTeam();
  if (Y.pieces[t].every(p => p.out)) { Y.winner = t; fanfare(); return yutDraw(); }
  if (bonus) { Y.throws++; Y.msg += ' 한 번 더!'; }
  yutEnd();
}
// 던질 기회를 하나 쓰고, 없으면 다음 팀
function yutEnd() {
  Y.value = null;
  if (--Y.throws > 0) return yutDraw();
  Y.busy = true; yutDraw();
  timer = setTimeout(() => { Y.busy = false; Y.turn = (Y.turn + 1) % Y.order.length; Y.throws = 1; Y.sticks = null; Y.msg = ''; yutDraw(); }, 1100);
}

/* ========== 사다리 타기 ========== */
const LADDER_MAX = 13;
const lad = load('sq.ladder', { items: ['당첨 🎉'] });
if (!lad.teams) Object.assign(lad, { teams: [...cfg.teams], members: cfg.members.map(m => [...m]), colors: [...cfg.colors] });
const sets = load('sq.ladsets', []); // 저장한 설정 { id, name, teams, members, colors, items, records: [{ at, rows: [[팀, 결과]] }] }
const items = () => lad.teams.map((_, i) => lad.items[i] ?? '꽝');
const saveLad = () => { save('sq.ladder', lad); save('sq.ladsets', sets); };
const copy = x => JSON.parse(JSON.stringify(x));
// 저장한 그대로일 때만 '같은 설정'으로 본다
const curSet = () => sets.find(s => s.id === lad.cur && JSON.stringify([s.teams, s.members, s.items]) === JSON.stringify([lad.teams, lad.members, items()]));
const when = t => { const x = new Date(t); return `${x.getMonth() + 1}/${x.getDate()} ${String(x.getHours()).padStart(2, '0')}:${String(x.getMinutes()).padStart(2, '0')}`; };
function popup(html) {
  $('dialog')?.remove();
  const d = document.createElement('dialog');
  d.className = 'pop'; d.innerHTML = html; d.onclose = () => d.remove();
  app.append(d); d.showModal();
  return d;
}
const closeBtn = '<form method="dialog"><button>닫기</button></form>';

function ladderSetup() {
  useRoster(lad, LADDER_MAX, 'sq.ladder');
  const redraw = () => { saveLad(); ladderSetup(); };
  prepare(`사다리 밑에 넣을 것${curSet() ? ` <small>📁 ${esc(curSet().name)}</small>` : ''}`,
    items().map((v, i) => `<input class="item" data-item="${i}" maxlength="12" value="${esc(v)}" aria-label="${i + 1}번 내용">`).join('') + '<div class="sub">자리는 게임할 때 무작위로 섞여요</div>',
    redraw, () => {
      $$('[data-item]').forEach(el => el.oninput = () => { lad.items = items(); lad.items[el.dataset.item] = el.value; save('sq.ladder', lad); });
      $('#load').onclick = loadPopup;
      $('#keep').onclick = () => { tidyTeams(); askSave(ladderSetup); };
      $('#history').onclick = () => { tidyTeams(); historyPopup(); };
    },
    ladderStart, '만들기 ▶', true, '<button id="load">📂 불러오기</button><button id="keep">💾 설정 저장</button><button id="history">📒 결과 기록</button>');
}
// 이름이 같으면 덮어쓰고 그 설정의 기록은 남긴다
function askSave(after) {
  const d = popup(`<div>💾 설정 저장</div><input class="item" maxlength="12" value="${esc(sets.find(s => s.id === lad.cur)?.name || '')}" placeholder="설정 이름" aria-label="설정 이름">
    <small>팀 이름·팀원·밑에 넣은 것을 저장해요</small><div class="bar"><button class="go" id="ok">저장</button>${closeBtn}</div>`);
  const input = d.querySelector('input'), done = () => {
    const name = input.value.trim() || `설정 ${sets.length + 1}`;
    let set = sets.find(s => s.name === name);
    if (!set) sets.push(set = { id: Date.now(), name, records: [] });
    Object.assign(set, copy({ teams: lad.teams, members: lad.members, colors: lad.colors, items: items() }));
    lad.cur = set.id; saveLad(); d.close(); d.remove(); after(set);
  };
  d.querySelector('#ok').onclick = done;
  input.onkeydown = e => { if (e.key === 'Enter') done(); };
}
function loadPopup() {
  const d = popup(`<div>📂 불러오기</div>${sets.map(s => `<div class="saved"><button data-load="${s.id}">📁 ${esc(s.name)} <small>${s.teams.length}칸 · 기록 ${s.records.length}</small></button><button data-drop="${s.id}" aria-label="${esc(s.name)} 삭제">✕</button></div>`).join('') || '<small>저장한 설정이 없어요</small>'}${closeBtn}`);
  d.querySelectorAll('[data-load]').forEach(b => b.onclick = () => {
    const s = sets.find(x => x.id === +b.dataset.load);
    Object.assign(lad, copy({ teams: s.teams, members: s.members, colors: s.colors, items: s.items }), { cur: s.id });
    open.clear(); editing = -1; saveLad(); ladderSetup();
  });
  d.querySelectorAll('[data-drop]').forEach(b => b.onclick = () => {
    const k = sets.findIndex(x => x.id === +b.dataset.drop);
    if (!confirm(`'${sets[k].name}' 설정과 그 기록을 지울까요?`)) return;
    sets.splice(k, 1); saveLad(); ladderSetup(); loadPopup();
  });
}
function historyPopup() {
  const set = curSet();
  const names = set ? [...new Set([...set.teams, ...set.records.flatMap(r => r.rows.map(x => x[0]))])] : [];
  const body = !set ? '<small>설정을 먼저 저장하거나 불러오세요</small>'
    : !set.records.length ? '<small>아직 저장한 기록이 없어요</small>'
      : `<div class="scroll"><table><tr><th>날짜</th>${names.map(n => `<th>${esc(n)}</th>`).join('')}<th></th></tr>${set.records.map((r, k) => { const m = new Map(r.rows); return `<tr><td>${when(r.at)}</td>${names.map(n => `<td>${esc(m.get(n) ?? '-')}</td>`).join('')}<td><button class="mini" data-rdel="${k}" aria-label="기록 삭제">✕</button></td></tr>`; }).join('')}</table></div>`;
  const d = popup(`<div>📒 결과 기록${set ? ' · ' + esc(set.name) : ''}</div>${body}${closeBtn}`);
  d.querySelectorAll('[data-rdel]').forEach(b => b.onclick = () => {
    if (!confirm('이 기록을 지울까요?')) return;
    set.records.splice(+b.dataset.rdel, 1); saveLad(); historyPopup();
  });
}

let LD;
function ladderStart() {
  const n = lad.teams.length, count = n > 6 ? 20 : 12;
  let rungs;
  do {
    rungs = Array.from({ length: count }, () => {
      const row = new Set();
      shuffle(Array.from({ length: n - 1 }, (_, i) => i)).forEach(i => { if (!row.has(i - 1) && !row.has(i + 1) && Math.random() < .45) row.add(i); });
      return row;
    });
  } while (Array.from({ length: n - 1 }, (_, i) => i).some(i => rungs.filter(r => r.has(i)).length < 2));
  LD = { rungs, items: shuffle([...items()]), pick: Array(n).fill(null), shown: {}, saved: false }; // pick[기둥] = 팀
  ladderDraw();
}
// names[c] 팀이 c번 사다리를 타고 ends[c] 자리에 간다. 무작위로 다시 섞되
// 자기 이름(4) > 바로 지난 기록과 같은 결과(2) > 예전 기록과 같은 결과(1) 순으로 피한다. 다 피할 수 없으면 가장 덜 겹치는 것
const tableKey = rows => JSON.stringify(rows.map(([t, v]) => t + '\u0001' + v).sort());
function arrange(list, names, ends, records = []) {
  const used = new Set(records.map(r => tableKey(r.rows))), last = records.length ? tableKey(records[0].rows) : '';
  let best, low = Infinity;
  for (let k = 0; k < 2000 && low; k++, shuffle(list)) {
    const key = tableKey(names.map((n, c) => [n, list[ends[c]]]));
    const score = 4 * names.some((n, c) => list[ends[c]].trim() === n.trim()) + 2 * (key === last) + used.has(key);
    if (score < low) { low = score; best = [...list]; }
  }
  list.splice(0, list.length, ...best);
  return list;
}
function ladderPath(col) {
  const n = lad.teams.length, X = c => (c + .5) / n * 100, pts = [[X(col), 0]];
  let c = col;
  LD.rungs.forEach((row, r) => {
    const y = (r + 1) / (LD.rungs.length + 1) * 100, to = row.has(c) ? c + 1 : row.has(c - 1) ? c - 1 : c;
    if (to !== c) { pts.push([X(c), y], [X(to), y]); c = to; }
  });
  pts.push([X(c), 100]);
  return { pts, end: c };
}
const resultRows = () => lad.teams.map((name, t) => [name, LD.items[ladderPath(LD.pick.indexOf(t)).end]]);
function resultPopup() {
  const rows = resultRows(), half = rows.length > 7 ? Math.ceil(rows.length / 2) : rows.length; // 많으면 두 단으로
  const table = (from, to) => `<table><tr><th>팀</th><th>결과</th></tr>${rows.slice(from, to).map(([n, v], k) => `<tr><td style="background:${lad.colors[from + k]}">${esc(n)}</td><td>${esc(v)}</td></tr>`).join('')}</table>`;
  const d = popup(`<div>결과</div><div class="scroll two">${table(0, half)}${half < rows.length ? table(half) : ''}</div>
    <div class="bar"><button class="go" id="note" ${LD.saved ? 'disabled' : ''}>${LD.saved ? '저장됨 ✓' : '💾 기록 저장'}</button>${closeBtn}</div>`);
  d.querySelector('#note').onclick = () => {
    const write = set => { set.records.unshift({ at: Date.now(), rows }); LD.saved = true; saveLad(); resultPopup(); };
    curSet() ? write(curSet()) : askSave(write);
  };
}
function ladderDraw() {
  stop();
  document.body.classList.add('any');
  const n = lad.teams.length, X = c => (c + .5) / n * 100, chosen = LD.pick.filter(t => t !== null).length, now = chosen < n ? chosen : -1, ready = now < 0;
  const ends = Object.fromEntries(Object.keys(LD.shown).map(c => [ladderPath(+c).end, LD.pick[c]])), all = Object.keys(LD.shown).length === n;
  app.innerHTML = `<div class="ladder${n > 6 ? ' many' : ''}" style="--n:${n}">
    <div class="who-now">${ready ? '내 이름을 누르면 내려가요' : `<b style="background:${lad.colors[now]}">${esc(lad.teams[now])}</b> 사다리를 고르세요`}</div>
    <div class="cells">${LD.pick.map((t, c) => `<button data-col="${c}" ${t !== null ? `style="background:${lad.colors[t]}"` : ''}>${t !== null ? esc(lad.teams[t]) : '⬇'}</button>`).join('')}</div>
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-label="사다리">
      ${LD.pick.map((_, c) => `<path d="M${X(c)} 0V100"/>`).join('')}
      ${ready ? LD.rungs.flatMap((row, r) => [...row].map(c => `<path d="M${X(c)} ${(r + 1) / (LD.rungs.length + 1) * 100}H${X(c + 1)}"/>`)).join('') : ''}
      ${Object.keys(LD.shown).map(c => `<polyline id="p${c}" points="${ladderPath(+c).pts.join(' ')}" style="stroke:${strong(lad.colors[LD.pick[c]])}"/>`).join('')}
    </svg>
    <div class="cells ends">${LD.items.map((v, i) => `<div ${i in ends ? `style="background:${lad.colors[ends[i]]}"` : ''}>${i in ends ? esc(v) : '?'}</div>`).join('')}</div>
    <div class="bar"><button id="home">◀ 설정</button>${ready ? `<button class="go" id="all">모두 보기</button>${all ? '<button class="blue" id="result">📋 결과보기</button>' : ''}<button id="again">새 사다리</button>` : '<button id="reset">다시 고르기</button>'}</div></div>`;
  $('#home').onclick = ladderSetup;
  $('#result')?.addEventListener('click', resultPopup);
  $('#again')?.addEventListener('click', ladderStart);
  $('#reset')?.addEventListener('click', () => { LD.pick.fill(null); ladderDraw(); });
  $('#all')?.addEventListener('click', () => { LD.pick.forEach((_, c) => LD.shown[c] = 1); beep(1046, .3, 'triangle', .4); ladderDraw(); });
  $$('[data-col]').forEach(b => b.onclick = () => {
    const c = +b.dataset.col;
    if (!ready) {
      if (LD.pick[c] !== null) return;
      LD.pick[c] = now; beep(880, .08, 'triangle', .4);
      // 아래 내용은 아직 가려져 있으므로 다 고른 뒤에 자리를 맞춘다
      if (LD.pick.every(t => t !== null)) arrange(LD.items, LD.pick.map(t => lad.teams[t]), LD.pick.map((_, k) => ladderPath(k).end), curSet()?.records);
      return ladderDraw();
    }
    if (!LD.shown[c]) ladderRun(c);
  });
}
// 고른 길을 한 칸씩 그리며 내려간다
function ladderRun(c) {
  const { pts } = ladderPath(c), line = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
  line.style.stroke = strong(lad.colors[LD.pick[c]]);
  $('.ladder svg').append(line);
  $$('[data-col]').forEach(b => b.disabled = true);
  let k = 1;
  timer = setInterval(() => {
    line.setAttribute('points', pts.slice(0, ++k).join(' '));
    beep(400 + k * 20, .05, 'sine', .3);
    if (k < pts.length) return;
    clearInterval(timer); LD.shown[c] = 1; beep(1318, .35, 'triangle', .4); navigator.vibrate?.(200); ladderDraw();
  }, Math.max(60, 2400 / pts.length));
}

/* ========== 악어 이빨 ========== */
// 위·아래 10개씩. 누르는 칸은 이빨마다 겹치지 않게 나눈다
const TEETH = 10, TOOTH = [[[100, 96], [690, 255], 1], [[100, 392], [690, 384], -1]];
const toothAt = i => { const [a, b, dir] = TOOTH[i / TEETH | 0], t = (i % TEETH + .5) / TEETH; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, dir]; };
const toothSvg = (i, down, len = 68, shift = 0) => {
  let [x, y, d] = toothAt(i);
  x += shift;
  const h = (down ? 24 : len) * d;
  return `<path class="tooth${down ? ' down' : ''}" d="M${x - 26} ${y - 4 * d}Q${x - 22} ${y + h * .75} ${x} ${y + h}Q${x + 22} ${y + h * .75} ${x + 26} ${y - 4 * d}z"/>`;
};
let CR;
function crocStart() {
  stop();
  CR = { bad: rnd(TEETH * 2), down: new Set(), shut: false, lock: 0 };
  crocDraw();
}
function crocDraw() {
  const all = [...Array(TEETH * 2).keys()], row = r => all.slice(r * TEETH, (r + 1) * TEETH).map(i => toothSvg(i, CR.down.has(i))).join('');
  const bumps = [[705, 222], [755, 202], [808, 197], [862, 206]].map(([x, y]) => `<path class="scute" d="M${x - 24} ${y + 16}L${x + 2} ${y - 26}L${x + 26} ${y + 16}z"/>`).join('');
  app.innerHTML = `<div class="croc${CR.shut ? ' shut' : ''}">
    <svg viewBox="0 0 900 480" aria-label="입을 벌린 악어">
      ${bumps}<path class="skin" d="M700 232Q840 172 930 250V478Q720 482 600 466Q300 478 96 440Q36 408 82 384L668 356Q668 268 700 232z"/>
      <path class="gum" d="M86 390L712 380Q680 440 430 440Q200 442 86 390z"/><path class="tongue" d="M160 404Q390 394 620 398Q500 432 360 430Q230 426 160 404z"/>
      <path class="belly" d="M100 440Q320 470 600 464Q720 478 930 466V440Q640 462 560 446Q330 462 100 440z"/>
      ${row(1)}
      <g class="jaw">
        <path class="skin" d="M745 270L100 96Q42 66 74 34Q110 6 160 34Q330 70 480 80Q570 8 680 66Q755 115 728 270z"/>
        <path class="gum" d="M100 96L732 267Q520 126 100 96z"/>
        <circle class="nose" cx="96" cy="44" r="10"/><circle class="nose" cx="138" cy="44" r="10"/>
        <path class="skin" d="M522 106Q526 46 570 46T614 108z"/><ellipse class="eye" cx="568" cy="84" rx="24" ry="21"/><ellipse class="pupil" cx="564" cy="84" rx="6" ry="17"/><path class="brow" d="M536 62L600 ${CR.shut ? 82 : 66}"/>
        ${row(0)}
      </g>
      <g class="bite">${all.slice(TEETH, -1).map(i => toothSvg(i, false, 40, 29)).join('')}</g>
      ${CR.shut ? '<text x="300" y="150">콱!!</text>' : all.filter(i => !CR.down.has(i)).map(i => { const [x, y, d] = toothAt(i); return `<rect class="hit" data-tooth="${i}" x="${x - 29.5}" y="${d > 0 ? y - 6 : y - 69}" width="59" height="75" role="button" aria-label="${i + 1}번 이빨"/>`; }).join('')}
    </svg>
    <button class="back" id="home">◀ 게임</button>
    <button class="again${CR.shut ? ' go' : ''}" id="again">↻ 다시</button></div>`;
  $('#home').onclick = home;
  $('#again').onclick = crocStart;
  $$('[data-tooth]').forEach(r => r.onclick = () => crocPress(+r.dataset.tooth));
}
function crocPress(i) {
  if (CR.shut || performance.now() < CR.lock) return;
  CR.lock = performance.now() + 500; // 한 번에 두 개가 눌리지 않게
  audio(); CR.down.add(i);
  if (i !== CR.bad) { beep(520 + CR.down.size * 25, .12, 'triangle', .4); return crocDraw(); }
  CR.shut = true; crocSound(); navigator.vibrate?.([500, 80, 700]);
  crocDraw();
}
// 콱(짧은 잡음) + 으르렁(낮은 톱니파를 떨리게)
function crocSound() {
  const a = audio(), t = a.currentTime;
  const buf = a.createBuffer(1, a.sampleRate * .15, a.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3;
  const snap = a.createBufferSource(), sg = a.createGain(); snap.buffer = buf; sg.gain.value = 1.6; snap.connect(sg).connect(a.destination); snap.start(t);
  const o = a.createOscillator(), f = a.createBiquadFilter(), g = a.createGain(), lfo = a.createOscillator(), depth = a.createGain();
  o.type = 'sawtooth'; o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(45, t + 1.4);
  f.type = 'lowpass'; f.frequency.value = 600;
  g.gain.setValueAtTime(.9, t + .08); g.gain.exponentialRampToValueAtTime(.01, t + 1.5);
  lfo.frequency.value = 24; depth.gain.value = .4; lfo.connect(depth).connect(g.gain);
  o.connect(f).connect(g).connect(a.destination);
  [o, lfo].forEach(x => { x.start(t + .08); x.stop(t + 1.5); });
}

/* ========== 경마 ========== */
const DERBY_MAX = 12;
// 12마리가 섞여도 구별되는 색. [팀 카드 색, 말 색]
const COATS = [['#ffc9c9', '#e03131'], ['#ffd8a8', '#f76707'], ['#ffec99', '#fcc419'], ['#b2f2bb', '#2f9e44'], ['#c5f6fa', '#22b8cf'], ['#bac8ff', '#364fc7'],
  ['#e5dbff', '#7048e8'], ['#fcc2d7', '#f783ac'], ['#e8d5c4', '#8d5a34'], ['#adb5bd', '#212529'], ['#ffffff', '#ffffff'], ['#e9ecef', '#868e96']];
const derby = load('sq.derby', { laps: 3, limit: 60 });
if (!derby.teams) Object.assign(derby, { teams: [...cfg.teams], members: cfg.members.map(m => [...m]), colors: [] });
const coat = t => COATS.find(c => c[0] === derby.colors[t])[1];
// 새로 생긴 팀에는 남은 색 가운데 하나를 무작위로 준다
function paintDerby() {
  const used = new Set();
  derby.teams.forEach((_, i) => {
    let c = derby.colors[i];
    if (used.has(c) || !COATS.some(x => x[0] === c)) { const free = COATS.filter(x => !used.has(x[0])); c = free[rnd(free.length)][0]; }
    used.add(derby.colors[i] = c);
  });
  derby.colors.length = derby.teams.length;
}
function derbySetup() {
  useRoster(derby, DERBY_MAX, 'sq.derby');
  paintDerby(); save('sq.derby', derby);
  const redraw = () => { save('sq.derby', derby); derbySetup(); };
  prepare('경마 설정',
    `<div class="row"><b>몇 바퀴</b>${opts('laps', [1, 2, 3, 4, 5].map(n => [n, n]), derby.laps)}</div>
     <div class="row"><b>경기 시간</b>${opts('limit', [[30, '30초 안'], [60, '1분 안'], [120, '2분 안'], [180, '3분 안']], derby.limit)}</div>`,
    redraw, () => { pickOpt('laps', derby, 'laps', redraw); pickOpt('limit', derby, 'limit', redraw); }, derbyStart, '출발 준비 ▶');
}
// 트랙: 가로로 긴 타원. 아래 가운데에서 출발해 시계 반대 방향
const trackD = r => `M500 ${260 + r}H750A${r} ${r} 0 0 0 750 ${260 - r}H250A${r} ${r} 0 0 0 250 ${260 + r}Z`;
// 말마다: 끝나는 시각(순위)은 무작위, 가는 도중에는 앞서거니 뒤서거니
function derbyPlan(n, limit) {
  const places = shuffle(Array.from({ length: n }, (_, i) => i));
  return places.map(place => {
    const finish = limit * (.9 + .07 * place / Math.max(1, n - 1));
    // sin(πku) 흔들림은 출발과 도착에서 0 이라 순위를 바꾸지 않는다. 기울기 합이 1 미만이라 뒤로 가지 않는다
    const waves = shuffle([2, 3, 4, 5, 6, 7]).slice(0, 3).map(k => ({ k, a: (rnd(2) ? 1 : -1) * (.2 + Math.random() * .1) / (Math.PI * k) }));
    return { place, finish, at: t => { const u = Math.min(1, t / finish); // 순위 차이(finish)는 끝 무렵에야 벌어진다(u^8). 그 전까지는 흔들림이 앞뒤를 정한다
      const base = u * finish / limit + (1 - finish / limit) * u ** 8;
      return u >= 1 ? 1 : base + waves.reduce((s, w) => s + w.a * Math.sin(Math.PI * w.k * u), 0); } };
  });
}
function derbyStart() {
  stop();
  const n = derby.teams.length, plan = derbyPlan(n, derby.limit), many = n > 6, inner = many ? 75 : 110, lane = i => inner + 16 + i * Math.min(22, (169 - inner - 16) / Math.max(1, n - 1));
  app.innerHTML = `<div class="derby${many ? ' many' : ''}">
    <div class="ranks"></div>
    <svg viewBox="0 0 1000 520" aria-label="경주로">
      <path class="dirt" d="${trackD(185)}"/><path class="grass" d="${trackD(inner)}"/>
      <path class="line" d="M500 ${262 + inner}V443"/>
      <text class="lap" x="500" y="250"></text><text class="clock" x="500" y="305"></text>
      ${derby.teams.map((_, i) => `<path class="lane" id="l${i}" d="${trackD(lane(i))}"/>`).join('')}
      <g class="horses">${derby.teams.map((_, i) => `<g id="h${i}"><g class="flip"><svg ${many ? 'x="-33" y="-36" width="66" height="46"' : 'x="-42" y="-46" width="84" height="59"'} viewBox="0 0 100 70" overflow="visible">${horseSvg(coat(i)).replace(/^<svg[^>]*>|<\/svg>$/g, '')}</svg></g></g>`).join('')}</g>
    </svg>
    <div class="bar"><button id="home">✕ 그만</button><button class="go" id="run">출발! 🏁</button></div></div>`;
  const paths = derby.teams.map((_, i) => $('#l' + i)), lens = paths.map(p => p.getTotalLength()), horses = derby.teams.map((_, i) => $('#h' + i));
  const place = (i, progress) => {
    const d = (progress * derby.laps % 1) * lens[i], p = paths[i].getPointAtLength(d), q = paths[i].getPointAtLength((d + 4) % lens[i]);
    horses[i].setAttribute('transform', `translate(${p.x} ${p.y})`);
    horses[i].firstElementChild.setAttribute('transform', q.x < p.x ? 'scale(-1 1)' : '');
    horses[i].y = p.y;
  };
  const hud = (t, prog, done) => {
    const sorted = prog.map((p, i) => i).sort((a, b) => done.indexOf(a) >= 0 && done.indexOf(b) >= 0 ? done.indexOf(a) - done.indexOf(b) : prog[b] - prog[a]);
    $('.ranks').innerHTML = sorted.map((i, k) => `<b style="background:${derby.colors[i]}">${done.includes(i) ? '🏁' : ''}${k + 1}위 ${esc(derby.teams[i])}</b>`).join('');
    $('.lap').textContent = `${Math.min(derby.laps, Math.floor(Math.max(...prog) * derby.laps) + 1)} / ${derby.laps} 바퀴`;
    const s = Math.floor(t);
    $('.clock').textContent = `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`;
  };
  derby.teams.forEach((_, i) => place(i, 0));
  hud(0, derby.teams.map(() => 0), []);
  $('#home').onclick = derbySetup;
  $('#run').onclick = () => {
    $('#run').disabled = true; $('.derby').classList.add('go-run');
    beep(880, .5, 'square', .3);
    const t0 = performance.now(), done = [];
    let lastHud = 0, lastBeat = 0;
    const frame = now => {
      const t = (now - t0) / 1000, prog = plan.map(h => h.at(t));
      prog.forEach((p, i) => {
        place(i, p);
        if (t >= plan[i].finish && !done.includes(i)) { done.push(i); done.sort((a, b) => plan[a].place - plan[b].place); beep(1046, .3, 'triangle', .35); horses[i].classList.add('stop'); }
      });
      [...horses].sort((a, b) => a.y - b.y).forEach((g, k, all) => { if (g.parentNode.children[k] !== g) g.parentNode.insertBefore(g, g.parentNode.children[k]); });
      if (now - lastHud > 200) { lastHud = now; hud(t, prog, done); }
      if (now - lastBeat > 190) { lastBeat = now; beep(rnd(2) ? 170 : 230, .05, 'square', .1); }
      if (done.length < n) return void (raf = requestAnimationFrame(frame));
      hud(t, prog, done);
      timer = setTimeout(() => podium(done), 1500);
    };
    raf = requestAnimationFrame(frame);
  };
}
function podium(result) {
  stop(); fanfare();
  const step = (k, cls) => result[k] === undefined ? '' : `<div class="stand ${cls}"><svg class="winner" viewBox="0 0 100 70">${horseSvg(coat(result[k])).replace(/^<svg[^>]*>|<\/svg>$/g, '')}</svg>
    <div class="block"><b>${k + 1}등</b><span>${esc(derby.teams[result[k]])}</span></div></div>`;
  app.innerHTML = `<div class="podium">${Array.from({ length: 36 }, () => `<i class="confetti" style="left:${rnd(100)}%;background:${coat(rnd(derby.teams.length))};animation-delay:${-Math.random() * 3}s"></i>`).join('')}
    <div class="big">🏆 시상식 🏆</div>
    <div class="stands">${step(1, 'second')}${step(0, 'first')}${step(2, 'third')}</div>
    ${result.length > 3 ? `<div class="sub">${result.slice(3).map((t, k) => `${k + 4}등 ${esc(derby.teams[t])}`).join(' · ')}</div>` : ''}
    <div class="bar"><button id="home">◀ 설정</button><button class="go" id="again">다시 달리기</button></div></div>`;
  $('#home').onclick = derbySetup;
  $('#again').onclick = derbyStart;
}

home();
