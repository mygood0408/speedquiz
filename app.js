const app = document.getElementById('app');
const $ = s => app.querySelector(s);
const $$ = s => [...app.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const ALL = Object.keys(TOPICS);
const isPhoto = u => Object.values(PHOTOS).includes(u);
const picTag = u => {
  if (!isPhoto(u)) return `<img src="${u}" alt="">`;
  const z = ZOOM[u];
  return `<span class="photo"><img src="${u}" alt=""${z ? ` style="transform:scale(${z[0]});transform-origin:${z[1]}"` : ''}></span>`;
};
const COLORS = ['#ffc9c9','#ffd8a8','#ffec99','#b2f2bb','#a5d8ff','#d0bfff','#fcc2d7','#96f2d7','#d8f5a2'];

const cfg = load('sq.cfg', { teams: ['파랑팀', '빨강팀'], time: 60, topics: ALL.slice(0, 6) });
const MAX_TEAMS = 6, NAMES = ['파랑팀', '빨강팀', '노랑팀', '초록팀', '보라팀', '주황팀'];
// 다른 팀과 색상이 겹치지 않는 임의의 파스텔색
function pastel(used) {
  const hues = used.map(c => +/\d+/.exec(c)?.[0]);
  let h, tries = 0;
  do h = Math.floor(Math.random() * 360);
  while (++tries < 200 && hues.some(x => Math.min(Math.abs(x - h), 360 - Math.abs(x - h)) < Math.min(45, 300 / (hues.length + 1))));
  return `hsl(${h} 80% 85%)`;
}
cfg.members = cfg.teams.map((_, i) => [cfg.members?.[i] ?? []].flat().flatMap(m => m.split(',')).map(m => m.trim()).filter(Boolean)); // 예전 저장값은 "엄마, 아빠" 문자열
cfg.colors ||= [];
cfg.teams.forEach((_, i) => cfg.colors[i] ||= pastel(cfg.colors.filter(Boolean)));
const open = new Set(); // 하위 인원을 펼친 팀 번호
let editing = -1;       // 이름을 고치는 중인 팀 번호
cfg.topics = cfg.topics.filter(t => TOPICS[t]);
let raf = 0;
let turn = 0;          // 이번 차례 팀 번호
let used = [];         // 이번 판에서 이미 한 주제
let order = [];        // 차례 순서 (팀 번호)
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
let timer = 0, wake;

/* ---------- 소리·진동 ---------- */
let ac;
const audio = () => { ac ||= new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); return ac; };
function beep(freq, dur, type = 'square', vol = .25, at = 0) {
  const a = audio(), t = a.currentTime + at, o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
  o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur);
}
function explode() {
  const a = audio(), len = a.sampleRate * 1.6, buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2;
  const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
  s.buffer = buf; f.type = 'lowpass';
  f.frequency.setValueAtTime(3000, a.currentTime); f.frequency.exponentialRampToValueAtTime(90, a.currentTime + 1.4);
  g.gain.value = 1.4; s.connect(f).connect(g).connect(a.destination); s.start();
  for (let i = 0; i < 3; i++) beep(880, .18, 'square', .3, 1.5 + i * .28);
  navigator.vibrate?.([600, 100, 300, 100, 800]);
}

/* ---------- 설정 ---------- */
// 글자가 칸보다 길면 글자 크기를 줄인다
function fitText(el) {
  el.style.fontSize = '';
  let px = parseFloat(getComputedStyle(el).fontSize);
  while (el.scrollWidth > el.clientWidth && px > 6) el.style.fontSize = --px + 'px';
}
// 팀 카드가 팀 이름 칸을 넘으면 전체 크기를 줄인다
function fitTeams() {
  const g = $('.tgrid');
  let px = parseFloat(getComputedStyle(g).fontSize);
  while (g.scrollHeight > g.clientHeight && px > 8) g.style.fontSize = --px + 'px';
  $$('.tname, .mname').forEach(fitText);
}

// 사다리는 13명까지라 퀴즈·윷·경마와 다른 명단을 쓴다
let roster = cfg, rosterMax = MAX_TEAMS, rosterKey = 'sq.cfg';
function useRoster(set = cfg, max = MAX_TEAMS, key = 'sq.cfg') {
  if (set !== roster) { open.clear(); editing = -1; }
  roster = set; rosterMax = max; rosterKey = key;
}
const teamsBox = () => `
      <div class="box teams"><div>팀 이름</div>
        <div class="tgrid${roster.teams.length > 6 ? ' many' : ''}">${roster.teams.map((t, i) => `<div class="tcard" style="background:${roster.colors[i]}">
          <div class="thead">${editing === i
    ? `<input class="tname" data-i="${i}" maxlength="8" value="${esc(t)}" aria-label="${i + 1}번 팀 이름">`
    : `<button class="tname" data-open="${i}" aria-expanded="${open.has(i)}">${esc(t)}</button>`}
            <button class="mini" data-edit="${i}" aria-label="팀 이름 고치기">✎</button>${roster.teams.length > 1 ? `<button class="mini" data-del="${i}" aria-label="팀 삭제">✕</button>` : ''}</div>
          ${open.has(i) ? roster.members[i].map((m, j) => `<div class="mrow"><input class="mname" data-m="${i}" data-j="${j}" maxlength="8" value="${esc(m)}" placeholder="이름" aria-label="${i + 1}번 팀 ${j + 1}번 인원"><button class="mini" data-mdel="${i}" data-j="${j}" aria-label="인원 삭제">✕</button></div>`).join('') + `<button class="madd" data-madd="${i}">＋ 인원</button>` : ''}
        </div>`).join('')}</div>
        ${roster.teams.length < rosterMax ? '<button id="add">＋ 팀 추가</button>' : ''}
      </div>`;
function bindTeams(redraw) {
  $$('input[data-m]').forEach(el => el.oninput = () => { roster.members[el.dataset.m][el.dataset.j] = el.value; save(rosterKey, roster); fitText(el); });
  $$('input[data-i]').forEach(el => {
    el.oninput = () => { roster.teams[el.dataset.i] = el.value; save(rosterKey, roster); fitText(el); };
    el.onkeydown = e => { if (e.key === 'Enter') el.blur(); };
    el.onchange = () => { editing = -1; setTimeout(redraw); };
  });
  $$('[data-open]').forEach(b => b.onclick = () => { const i = +b.dataset.open; open.has(i) ? open.delete(i) : open.add(i); redraw(); });
  $$('[data-edit]').forEach(b => b.onclick = () => { editing = +b.dataset.edit; redraw(); $('input[data-i]').select(); });
  $$('[data-del]').forEach(b => b.onclick = () => {
    const i = +b.dataset.del;
    [roster.teams, roster.members, roster.colors].forEach(x => x.splice(i, 1));
    open.clear(); editing = -1; redraw();
  });
  $$('[data-mdel]').forEach(b => b.onclick = () => { roster.members[b.dataset.mdel].splice(b.dataset.j, 1); redraw(); });
  $$('[data-madd]').forEach(b => b.onclick = () => {
    const i = b.dataset.madd;
    roster.members[i].push(''); redraw();
    $(`input[data-m="${i}"][data-j="${roster.members[i].length - 1}"]`).focus();
  });
  $('#add')?.addEventListener('click', () => {
    roster.teams.push(NAMES.find(n => !roster.teams.includes(n)) || `${roster.teams.length + 1}팀`);
    roster.members.push([]); roster.colors.push(pastel(roster.colors));
    redraw();
  });
  fitTeams();
}
// 시작 전에 빈 이름을 정리한다
function tidyTeams() {
  roster.teams = roster.teams.map((t, i) => t.trim() || `${i + 1}팀`); roster.members = roster.members.map(m => m.filter(x => x.trim())); editing = -1; save(rosterKey, roster);
}

function setup() {
  stop();
  useRoster();
  app.innerHTML = `<div class="screen">
    <div class="cols">
      ${teamsBox()}
      <div class="box time"><div>제한 시간</div><button data-t="10">▲</button><div class="num">${cfg.time}<small>초</small></div><button data-t="-10">▼</button></div>
      <div class="box topics"><div>돌림판 ${cfg.topics.length}칸</div>
        <div class="chips">${ALL.map(t => `<button data-topic="${t}" class="${cfg.topics.includes(t) ? 'sel' : ''}" aria-pressed="${cfg.topics.includes(t)}">${t}</button>`).join('')}</div>
      </div>
    </div>
    <div class="bar"><button id="games">◀ 게임 선택</button><button class="wide" id="rec">📒 기록 보기</button><button class="wide go" id="start" ${cfg.topics.length < 2 ? 'disabled' : ''}>시작 ▶</button></div>
  </div>`;
  const redraw = () => { save('sq.cfg', cfg); setup(); };
  bindTeams(redraw);
  $$('[data-t]').forEach(b => b.onclick = () => { cfg.time = Math.min(300, Math.max(10, cfg.time + +b.dataset.t)); redraw(); });
  $$('[data-topic]').forEach(b => b.onclick = () => {
    const t = b.dataset.topic;
    cfg.topics = ALL.filter(x => x === t ? !cfg.topics.includes(t) : cfg.topics.includes(x));
    redraw();
  });
  $('#games').onclick = home;
  $('#rec').onclick = records;
  $('#start').onclick = () => {
    tidyTeams();
    turn = 0; used = []; order = cfg.teams.map((_, i) => i); audio();
    document.documentElement.requestFullscreen?.().then(() => screen.orientation.lock?.('landscape')).catch(() => {});
    shuffle(order); // 순서는 항상 무작위
    const n = cfg.teams.length;
    n > 2 ? race() : n === 2 ? coin() : wheel();
  };
}

/* ---------- 순서 정하기: 동전 던지기 (2팀) ---------- */
function coin() {
  stop();
  const icon = ['🐬', '🦀'], color = cfg.colors.map(c => c.replace('80% 85%', '65% 55%'));
  app.innerHTML = `<div class="screen toss">
    <div class="big">누가 먼저 할까요?</div>
    <div class="coinbox"><div class="coin">${icon.map((e, i) => `<div class="face" style="background:${color[i]}">${e}</div>`).join('')}</div></div>
    <div class="sides">${cfg.teams.map((t, i) => `<div class="box" style="background:${cfg.colors[i]}">${icon[i]} ${esc(t)}</div>`).join('')}</div>
    <div class="bar"><button class="wide" id="home">◀ 처음</button><button class="wide go" id="flip">던지기</button></div></div>`;
  $('#home').onclick = setup;
  $('#flip').onclick = () => {
    const btn = $('#flip'), win = order[0]; // order 는 시작할 때 이미 무작위로 섞었다
    btn.disabled = true;
    for (let k = 0; k < 14; k++) beep(k % 2 ? 1200 : 1500, .04, 'triangle', .15, k * .13);
    $('.coin').animate([{ transform: 'translateY(0) rotateY(0)' }, { transform: `translateY(-18%) rotateY(1100deg)`, offset: .5 }, { transform: `translateY(0) rotateY(${2160 + win * 180}deg)` }],
      { duration: 2000, easing: 'ease-out', fill: 'forwards' }).finished.then(() => {
      beep(1046, .4, 'triangle', .4);
      $$('.sides .box')[win].classList.add('win');
      btn.textContent = `${cfg.teams[win]}부터 시작 ▶`; btn.disabled = false; btn.onclick = wheel;
    }).catch(() => {}); // 화면을 벗어나면 취소된다
  };
}

/* ---------- 게임 시작 → 3초 카운트다운 ---------- */
function ready(topic, card) {
  stop();
  app.innerHTML = `<div class="end ready">${card}<div class="box big last">${topic}</div>
    <button class="go start" id="go">게임 시작 ▶</button><button id="home">◀ 처음</button></div>`;
  $('#home').onclick = setup;
  $('#go').onclick = () => countdown(topic);
}
function countdown(topic) {
  stop(); audio();
  let n = 3;
  const show = () => { app.innerHTML = `<div class="end"><div class="count">${n}</div></div>`; beep(660, .2, 'square', .3); };
  show();
  timer = setInterval(() => { if (--n) return show(); clearInterval(timer); beep(1320, .4, 'square', .3); play(topic); }, 1000);
}

/* ---------- 순서 정하기: 말 달리기 (3팀 이상) ---------- */
function horseSvg(color) {
  const leg = (x, c) => `<path class="leg ${c}" style="transform-origin:${x}px 42px" d="M${x} 42l-3 12 4 12"/>`;
  return `<svg viewBox="0 0 100 70" aria-hidden="true"><g stroke="#333" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" fill="none">
    ${leg(32, 'b')}${leg(62, 'd')}</g>
    <path d="M22 30q-18-2-19 20q10-6 17-12z" fill="#333"/>
    <g stroke="#333" stroke-width="2.5" fill="${color}"><ellipse cx="45" cy="36" rx="27" ry="13"/><path d="M58 30L72 8l10 1 14 14-4 7-13-5-9 18z"/><path d="M73 10l1-9 8 8z"/></g>
    <path d="M70 7q-12 6-14 24l8-1q1-13 12-20z" fill="#333"/><circle cx="81" cy="16" r="2.2" fill="#333"/>
    <g stroke="${color}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" fill="none" style="filter:drop-shadow(0 0 1px #333)">${leg(28, 'a')}${leg(58, 'c')}</g></svg>`;
}
function race() {
  stop();
  const n = cfg.teams.length;
  app.innerHTML = `<div class="screen race">
    <div class="big">누가 먼저 할까?</div>
    <div class="track">${cfg.teams.map((t, i) => `<div class="lane" style="background:${cfg.colors[i]}"><span class="who">${esc(t)}</span>
      <div class="run"><div class="horse">${horseSvg(cfg.colors[i].replace('80% 85%', '65% 55%'))}</div></div><span class="rank"></span></div>`).join('')}</div>
    <div class="bar"><button class="wide" id="home">◀ 처음</button><button class="wide go" id="run">출발! 🏁</button></div></div>`;
  $('#home').onclick = setup;
  $('#run').onclick = () => {
    const btn = $('#run'), lanes = $$('.lane'), result = shuffle(cfg.teams.map((_, i) => i)); // 도착 순서는 항상 무작위
    btn.disabled = true;
    for (let k = 0; k < 28; k++) beep(k % 2 ? 180 : 240, .05, 'square', .12, k * .15);
    const runs = result.map((team, place) => {
      const lane = lanes[team], horse = lane.querySelector('.horse'), m1 = 15 + Math.random() * 30, m2 = m1 + 15 + Math.random() * 25;
      lane.classList.add('go-run');
      const run = horse.animate([{ left: '0%' }, { left: m1 + '%', offset: .35 }, { left: m2 + '%', offset: .7 }, { left: '100%' }], { duration: 3200 + place * 350, fill: 'forwards' });
      return run.finished.then(() => {
        lane.classList.remove('go-run');
        lane.querySelector('.rank').textContent = `${place + 1}등`;
        beep(place ? 660 : 1046, .25, 'triangle', .35);
      });
    });
    Promise.all(runs).then(() => {
      order = result;
      btn.textContent = `${cfg.teams[order[0]]}부터 시작 ▶`; btn.disabled = false; btn.onclick = wheel;
    }).catch(() => {}); // 화면을 벗어나면 취소된다
  };
}

/* ---------- 돌림판 ---------- */
function wheel() {
  stop();
  let left = cfg.topics.filter(t => !used.includes(t));
  if (!left.length) { used = []; left = cfg.topics; } // 팀이 주제보다 많으면 다시 채운다
  const n = left.length, step = 360 / n, who = order[turn], team = cfg.teams[who];
  const card = `<div class="box">이번 차례<div class="big">${esc(team)}</div>${cfg.members[who].length ? `<div class="sub">${esc(cfg.members[who].join(', '))}</div>` : ''}</div>`;
  const preload = topic => TOPICS[topic].forEach(w => w.pics.forEach(u => { new Image().src = u; }));
  if (turn && turn === cfg.teams.length - 1) { // 마지막 팀은 돌림판 없이 남은 주제로
    const topic = left[Math.floor(Math.random() * n)];
    preload(topic);
    return ready(topic, card);
  }
  const pt = (deg, r) => [100 + r * Math.sin(deg * Math.PI / 180), 100 - r * Math.cos(deg * Math.PI / 180)];
  const slices = left.map((t, i) => {
    const [x1, y1] = pt(i * step, 97), [x2, y2] = pt((i + 1) * step, 97), [tx, ty] = pt((i + .5) * step, 62);
    const color = COLORS[cfg.topics.indexOf(t)];
    return (n > 1 ? `<path d="M100 100L${x1} ${y1}A97 97 0 0 1 ${x2} ${y2}Z" fill="${color}" stroke="#333" stroke-width="1"/>` : `<circle cx="100" cy="100" r="97" fill="${color}"/>`) + `
      <text x="${tx}" y="${ty}" font-size="${n > 6 ? 10 : 12}" text-anchor="middle" dominant-baseline="middle">${t}</text>`;
  }).join('');
  app.innerHTML = `<div class="screen"><div class="cols">
      <div class="wheelbox"><div class="pin"></div><svg class="wheel" viewBox="0 0 200 200">${slices}<circle cx="100" cy="100" r="97" fill="none" stroke="#333" stroke-width="4"/></svg></div>
      <div class="side">
        ${card}
        <button class="sel" id="spin">돌리기!</button>
        <div class="box" id="result">어떤 주제가 나올까?</div>
        <button id="home">◀ 처음</button>
      </div></div></div>`;
  $('#home').onclick = setup;
  $('#spin').onclick = () => {
    const i = Math.floor(Math.random() * n), topic = left[i], btn = $('#spin');
    btn.disabled = true;
    $('.wheel').style.transform = `rotate(${360 * 5 - (i + .5) * step + (Math.random() - .5) * step * .7}deg)`;
    for (let k = 0; k < 24; k++) beep(700, .03, 'square', .15, 3.6 * (k / 24) ** 2);
    timer = setTimeout(() => {
      beep(1046, .4, 'triangle', .4);
      $('#result').innerHTML = `<div class="big">${topic}</div>`;
      preload(topic);
      timer = setTimeout(() => ready(topic, card), 900);
    }, 4100);
  };
}

/* ---------- 게임 ---------- */
function watchSvg() {
  return `<svg class="watch" viewBox="0 0 100 100" aria-label="남은 시간">
    <rect x="44" y="1" width="12" height="11" rx="3" fill="#333"/>
    <circle cx="50" cy="55" r="42" fill="#fff" stroke="#333" stroke-width="6"/>
    <path id="left" fill="#ff8787" opacity=".45"/>
    ${Array.from({ length: 12 }, (_, i) => `<line x1="50" y1="18" x2="50" y2="23" stroke="#333" stroke-width="2.5" transform="rotate(${i * 30} 50 55)"/>`).join('')}
    <line id="hand" x1="50" y1="55" x2="50" y2="21" stroke="#c92a2a" stroke-width="4.5" stroke-linecap="round"/>
    <circle cx="50" cy="55" r="5" fill="#333"/></svg>`;
}
function setWatch(frac) { // frac: 지난 시간 비율. 1이 되면 초침이 12시에 도착
  const deg = frac * 360, r = 39, a = deg * Math.PI / 180;
  $('#hand').setAttribute('transform', `rotate(${deg} 50 55)`);
  $('#left').setAttribute('d', frac <= 0
    ? `M50 16a39 39 0 1 1 0 78a39 39 0 1 1 0-78Z`
    : `M50 55L${50 + r * Math.sin(a)} ${55 - r * Math.cos(a)}A39 39 0 ${frac < .5 ? 1 : 0} 1 50 16Z`);
}
function play(topic) {
  stop();
  navigator.wakeLock?.request('screen').then(w => wake = w).catch(() => {});
  const who = order[turn], team = cfg.teams[who], queue = shuffle([...TOPICS[topic]]), passed = [];
  let correct = 0, pass = 0, cur, lockUntil = 0, sec = 0;
  app.innerHTML = `<div class="game">
    <div class="info"><button id="quit" aria-label="그만하기">✕</button><span>${esc(team)} · 맞힌 개수 <b id="n">0</b></span></div>
    ${watchSvg()}
    <div class="pics"></div><div class="word"></div><div class="alt"></div>
    <button class="pass">PASS</button><button class="ok">정답</button></div>`;
  const game = $('.game'), start = performance.now(), total = cfg.time * 1000;

  const next = () => {
    if (!queue.length) queue.push(...passed.splice(0)); // PASS한 문제는 다시 나온다
    if (!queue.length) return finish();
    cur = queue.shift();
    $('.pics').className = 'pics' + (cur.pics.length > 1 ? ' two' : '');
    $('.pics').innerHTML = cur.pics.map(u => picTag(u)).join('');
    $('.word').textContent = cur.word;
    $('.word').classList.toggle('long', cur.word.length > 6);
    $('.alt').textContent = cur.alt ? `"${cur.alt}"도 정답` : '';
  };
  const answer = ok => {
    if (performance.now() < lockUntil) return;          // 연타 방지
    lockUntil = performance.now() + 400;
    if (ok) { correct++; $('#n').textContent = correct; beep(1046, .12, 'triangle', .4); beep(1568, .25, 'triangle', .4, .1); }
    else { pass++; passed.push(cur); beep(220, .2, 'sine', .4); }
    next();
  };
  const finish = () => {
    stop();
    const list = load('sq.records', []);
    used.push(topic);
    list.unshift({ at: Date.now(), team, members: cfg.members[who].join(', '), topic, time: cfg.time, correct, pass });
    save('sq.records', list.slice(0, 200));
    boom(team, topic, correct);
  };

  $('.ok').onclick = () => answer(true);
  $('.pass').onclick = () => answer(false);
  $('#quit').onclick = () => { if (confirm('이번 판을 그만할까요? 기록되지 않아요.')) wheel(); };
  let x0 = null;
  game.onpointerdown = e => { x0 = e.target.closest('button') ? null : e.clientX; };
  game.onpointerup = e => { if (x0 !== null && Math.abs(e.clientX - x0) > 70) answer(true); x0 = null; };

  setWatch(0); next();
  timer = setInterval(() => {
    const gone = performance.now() - start;
    if (gone >= total) { setWatch(1); return finish(); }
    const s = Math.floor(gone / 1000);
    if (s !== sec) {
      sec = s; setWatch(s / cfg.time);
      const hurry = cfg.time - s <= 10;
      beep(s % 2 ? (hurry ? 1500 : 900) : (hurry ? 1200 : 700), .05, 'square', hurry ? .4 : .2); // 째깍
    }
  }, 100);
}
function stop() { cancelAnimationFrame(raf); document.body.classList.remove('any'); clearInterval(timer); clearTimeout(timer); wake?.release().catch(() => {}); wake = null; }

/* ---------- 펑! ---------- */
function boom(team, topic, correct) {
  const last = turn === cfg.teams.length - 1;
  app.innerHTML = `<div class="end shake">
    <img class="boom" alt="펑!" src="${FLUENT}Collision/3D/collision_3d.png">
    <p class="big">펑! ${esc(team)} · ${topic}</p>
    <div class="score">${correct}</div>
    <p class="big">개 맞혔어요!</p>
    <div class="bar"><button id="home" disabled>◀ 처음</button><button id="rec" disabled>📒 기록</button><button class="go" id="next" disabled>${last ? '다음 판' : '다음 팀'}: ${esc(cfg.teams[order[(turn + 1) % order.length]])} ▶</button></div>
  </div>`;
  explode();
  setTimeout(() => $$('button').forEach(b => b.disabled = false), 2000); // 아이가 연타해도 결과가 남게
  $('#home').onclick = setup;
  $('#rec').onclick = records;
  $('#next').onclick = () => { turn = (turn + 1) % cfg.teams.length; if (!turn) used = []; wheel(); };
}

/* ---------- 기록 ---------- */
function records() {
  stop();
  const list = load('sq.records', []), sum = {};
  list.forEach(r => sum[r.team] = (sum[r.team] || 0) + r.correct);
  const rank = Object.entries(sum).sort((a, b) => b[1] - a[1]).slice(0, 2);
  const best = list.reduce((m, r) => Math.max(m, r.correct), 0);
  const d = t => { const x = new Date(t); return `${x.getMonth() + 1}/${x.getDate()} ${String(x.getHours()).padStart(2, '0')}:${String(x.getMinutes()).padStart(2, '0')}`; };
  app.innerHTML = `<div class="screen">
    <div class="cards">${[0, 1].map(i => `<div class="box ${i ? '' : 'sel'}">${i ? '🥈' : '🥇'} ${rank[i] ? esc(rank[i][0]) : '-'}<div class="big">${rank[i] ? rank[i][1] + '개' : '-'}</div></div>`).join('')}
      <div class="box">최고 기록 (한 판)<div class="big">${list.length ? best + '개' : '-'}</div></div></div>
    <div class="box list">${list.length ? `<table><tr><th>날짜</th><th>팀</th><th>주제</th><th>제한</th><th>정답</th><th>PASS</th></tr>
      ${list.map(r => `<tr><td>${d(r.at)}</td><td>${esc(r.team)}${r.members ? `<div class="sub">${esc(r.members)}</div>` : ''}</td><td>${esc(r.topic)}</td><td>${r.time}초</td><td>${r.correct}</td><td>${r.pass}</td></tr>`).join('')}</table>` : '아직 기록이 없어요'}</div>
    <div class="bar"><button id="home">◀ 처음</button><button id="clear" ${list.length ? '' : 'disabled'}>모두 지우기</button></div>
  </div>`;
  $('#home').onclick = setup;
  $('#clear').onclick = () => { if (confirm('기록을 모두 지울까요? 되돌릴 수 없어요.')) { save('sq.records', []); records(); } };
}

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
