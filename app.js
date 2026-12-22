const app = document.getElementById('app');
const $ = s => app.querySelector(s);
const $$ = s => [...app.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const ALL = Object.keys(TOPICS);
const COLORS = ['#ffc9c9','#ffd8a8','#ffec99','#b2f2bb','#a5d8ff','#d0bfff','#fcc2d7','#96f2d7','#d8f5a2'];

const cfg = load('sq.cfg', { teams: ['파랑팀', '빨강팀'], time: 60, topics: ALL.slice(0, 6) });
cfg.members ||= [];      // 팀별 팀원 (teams와 같은 순서)
cfg.topics = cfg.topics.filter(t => TOPICS[t]);
let turn = 0;          // 이번 차례 팀 번호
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
function setup() {
  stop();
  app.innerHTML = `<div class="screen">
    <div class="cols">
      <div class="box teams"><div>팀 이름</div>
        ${cfg.teams.map((t, i) => `<div class="teambox"><div class="team"><input data-i="${i}" maxlength="8" value="${esc(t)}" aria-label="${i + 1}번 팀 이름">${cfg.teams.length > 1 ? `<button data-del="${i}" aria-label="팀 삭제">✕</button>` : ''}</div>
          <input class="members" data-m="${i}" maxlength="40" value="${esc(cfg.members[i] || '')}" placeholder="팀원 (예: 엄마, 아빠)" aria-label="${i + 1}번 팀 팀원"></div>`).join('')}
        ${cfg.teams.length < 4 ? '<button id="add">＋ 팀 추가</button>' : ''}
      </div>
      <div class="box time"><div>제한 시간</div><button data-t="10">▲</button><div class="num">${cfg.time}<small>초</small></div><button data-t="-10">▼</button></div>
      <div class="box topics"><div>돌림판 ${cfg.topics.length}칸</div>
        <div class="chips">${ALL.map(t => `<button data-topic="${t}" class="${cfg.topics.includes(t) ? 'sel' : ''}" aria-pressed="${cfg.topics.includes(t)}">${t}</button>`).join('')}</div>
      </div>
    </div>
    <div class="bar"><button class="wide" id="rec">📒 기록 보기</button><button class="wide go" id="start" ${cfg.topics.length < 2 ? 'disabled' : ''}>시작 ▶</button></div>
  </div>`;
  const redraw = () => { save('sq.cfg', cfg); setup(); };
  $$('[data-m]').forEach(el => el.oninput = () => { cfg.members[el.dataset.m] = el.value; save('sq.cfg', cfg); });
  $$('[data-i]').forEach(el => el.oninput = () => { cfg.teams[el.dataset.i] = el.value; save('sq.cfg', cfg); });
  $$('[data-del]').forEach(b => b.onclick = () => { cfg.teams.splice(b.dataset.del, 1); cfg.members.splice(b.dataset.del, 1); redraw(); });
  $('#add')?.addEventListener('click', () => { cfg.teams.push(['파랑팀','빨강팀','노랑팀','초록팀'][cfg.teams.length]); redraw(); });
  $$('[data-t]').forEach(b => b.onclick = () => { cfg.time = Math.min(300, Math.max(10, cfg.time + +b.dataset.t)); redraw(); });
  $$('[data-topic]').forEach(b => b.onclick = () => {
    const t = b.dataset.topic;
    cfg.topics = ALL.filter(x => x === t ? !cfg.topics.includes(t) : cfg.topics.includes(x));
    redraw();
  });
  $('#rec').onclick = records;
  $('#start').onclick = () => {
    cfg.teams = cfg.teams.map((t, i) => t.trim() || `${i + 1}팀`); save('sq.cfg', cfg);
    turn = 0; audio();
    document.documentElement.requestFullscreen?.().then(() => screen.orientation.lock?.('landscape')).catch(() => {});
    wheel();
  };
}

/* ---------- 돌림판 ---------- */
function wheel() {
  stop();
  const n = cfg.topics.length, step = 360 / n, team = cfg.teams[turn];
  const pt = (deg, r) => [100 + r * Math.sin(deg * Math.PI / 180), 100 - r * Math.cos(deg * Math.PI / 180)];
  const slices = cfg.topics.map((t, i) => {
    const [x1, y1] = pt(i * step, 97), [x2, y2] = pt((i + 1) * step, 97), [tx, ty] = pt((i + .5) * step, 62);
    return `<path d="M100 100L${x1} ${y1}A97 97 0 0 1 ${x2} ${y2}Z" fill="${COLORS[i]}" stroke="#333" stroke-width="1"/>
      <text x="${tx}" y="${ty}" font-size="${n > 6 ? 10 : 12}" text-anchor="middle" dominant-baseline="middle">${t}</text>`;
  }).join('');
  app.innerHTML = `<div class="screen"><div class="cols">
      <div class="wheelbox"><div class="pin"></div><svg class="wheel" viewBox="0 0 200 200">${slices}<circle cx="100" cy="100" r="97" fill="none" stroke="#333" stroke-width="4"/></svg></div>
      <div class="side">
        <div class="box">이번 차례<div class="big">${esc(team)}</div>${cfg.members[turn] ? `<div class="sub">${esc(cfg.members[turn])}</div>` : ''}</div>
        <button class="sel" id="spin">돌리기!</button>
        <div class="box" id="result">어떤 주제가 나올까?</div>
        <button id="home">◀ 처음</button>
      </div></div></div>`;
  $('#home').onclick = setup;
  $('#spin').onclick = () => {
    const i = Math.floor(Math.random() * n), topic = cfg.topics[i], btn = $('#spin');
    btn.disabled = true;
    $('.wheel').style.transform = `rotate(${360 * 5 - (i + .5) * step + (Math.random() - .5) * step * .7}deg)`;
    for (let k = 0; k < 24; k++) beep(700, .03, 'square', .15, 3.6 * (k / 24) ** 2);
    timer = setTimeout(() => {
      beep(1046, .4, 'triangle', .4);
      $('#result').innerHTML = `<div class="big">${topic}</div>`;
      btn.textContent = '준비 시작 ▶'; btn.className = 'go'; btn.disabled = false;
      btn.onclick = () => play(topic);
      TOPICS[topic].forEach(w => w.pics.forEach(u => { new Image().src = u; }));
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
  const team = cfg.teams[turn], queue = [...TOPICS[topic]].sort(() => Math.random() - .5), passed = [];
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
    $('.pics').innerHTML = cur.pics.map(u => `<img src="${u}" alt="">`).join('');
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
    list.unshift({ at: Date.now(), team, members: cfg.members[turn] || '', topic, time: cfg.time, correct, pass });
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
function stop() { clearInterval(timer); clearTimeout(timer); wake?.release().catch(() => {}); wake = null; }

/* ---------- 펑! ---------- */
function boom(team, topic, correct) {
  const last = turn === cfg.teams.length - 1;
  app.innerHTML = `<div class="end shake">
    <img class="boom" alt="펑!" src="${FLUENT}Collision/3D/collision_3d.png">
    <p class="big">펑! ${esc(team)} · ${topic}</p>
    <div class="score">${correct}</div>
    <p class="big">개 맞혔어요!</p>
    <div class="bar"><button id="home" disabled>◀ 처음</button><button id="rec" disabled>📒 기록</button><button class="go" id="next" disabled>${last ? '다음 판' : '다음 팀'}: ${esc(cfg.teams[(turn + 1) % cfg.teams.length])} ▶</button></div>
  </div>`;
  explode();
  setTimeout(() => $$('button').forEach(b => b.disabled = false), 2000); // 아이가 연타해도 결과가 남게
  $('#home').onclick = setup;
  $('#rec').onclick = records;
  $('#next').onclick = () => { turn = (turn + 1) % cfg.teams.length; wheel(); };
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

setup();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
