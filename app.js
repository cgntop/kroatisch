'use strict';
const app = document.getElementById('app');
const DAY = 864e5;
const INTERVALS = [0, 1, 3, 7, 14, 30]; // Tage bis zur nächsten Wiederholung je Stufe (Box 0-5)
const LEVELS = ['Neugierig', 'Touristin', 'Stammgast', 'Gesprächspartnerin', 'Einheimische', 'Muttersprachlerin im Herzen'];
const ALL = TOPICS.flatMap(t => t.words.map(([hr, de]) => ({ id: hr, hr, de, topic: t.id })));
const BY_ID = Object.fromEntries(ALL.map(w => [w.id, w]));

// ---------- Speicher ----------
function defaults() { return { words: {}, xp: 0, streak: 0, last: null, badges: [], audio: true, lessons: 0, perfect: 0 }; }
function load() { try { return Object.assign(defaults(), JSON.parse(localStorage.getItem('hr-state'))); } catch (e) { return defaults(); } }
let S = load();
const save = () => { try { localStorage.setItem('hr-state', JSON.stringify(S)); } catch (e) {} };
const dayStr = d => { d = d || new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

// ---------- Helfer ----------
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const norm = s => s.toLowerCase().replace(/[.,!?"']/g, '').replace(/\s+/g, ' ').trim();
const fold = s => norm(s).replace(/[čć]/g, 'c').replace(/š/g, 's').replace(/ž/g, 'z').replace(/đ/g, 'd');
const level = () => Math.floor(S.xp / 100) + 1;
const levelName = () => LEVELS[Math.min(level() - 1, LEVELS.length - 1)];
const state = w => S.words[w.id];
const isDue = w => state(w) && state(w).due <= Date.now();
const learned = ws => ws.filter(w => state(w) && state(w).box >= 1).length;

// ---------- Audio ----------
function hrVoice() {
  if (!('speechSynthesis' in window)) return null;
  return speechSynthesis.getVoices().find(v => v.lang.replace('_', '-').toLowerCase().startsWith('hr')) || null;
}
function speak(text) {
  if (!('speechSynthesis' in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'hr-HR';
  const v = hrVoice(); if (v) u.voice = v;
  u.rate = 0.85;
  speechSynthesis.speak(u);
}
if ('speechSynthesis' in window) speechSynthesis.getVoices();
const autoSpeak = text => { if (S.audio) speak(text); };

// ---------- Abzeichen ----------
const BADGES = [
  { id: 'first', icon: '🌱', name: 'Erste Übung', test: () => S.lessons >= 1 },
  { id: 's3', icon: '🔥', name: '3 Tage in Folge', test: () => S.streak >= 3 },
  { id: 's7', icon: '🏅', name: '7 Tage in Folge', test: () => S.streak >= 7 },
  { id: 'w25', icon: '📚', name: '25 Wörter gelernt', test: () => learned(ALL) >= 25 },
  { id: 'w75', icon: '🎓', name: '75 Wörter gelernt', test: () => learned(ALL) >= 75 },
  { id: 'perfect', icon: '🎯', name: 'Fehlerfreie Übung', test: () => S.perfect >= 1 },
  { id: 'master', icon: '🏆', name: 'Ein Thema gemeistert', test: () => TOPICS.some(t => { const ws = ALL.filter(w => w.topic === t.id); return ws.every(w => state(w) && state(w).box >= 3); }) }
];

// ---------- Ansichten ----------
let sess = null;
function go(view) { sess = null; window.scrollTo(0, 0); (view === 'settings' ? settings : home)(); }

function home() {
  const due = ALL.filter(isDue).length;
  const xpIn = S.xp % 100;
  const streakAlive = S.last === dayStr() || S.last === dayStr(new Date(Date.now() - DAY));
  app.innerHTML = `
  <div class="hero">
    <h1>Hrvatski 🇭🇷</h1><p>Kroatisch üben, ein paar Minuten am Tag</p>
    <div class="stats">
      <div class="stat"><b>${streakAlive ? S.streak : 0}</b><span>Tage in Folge</span></div>
      <div class="stat"><b>${learned(ALL)}</b><span>Wörter gelernt</span></div>
      <div class="stat"><b>${due}</b><span>zur Wiederholung</span></div>
    </div>
    <div class="lvl">Level ${level()} · ${levelName()} <span style="float:right">${xpIn}/100 XP</span><div class="pbar"><i style="width:${xpIn}%"></i></div></div>
  </div>
  <button class="primary" data-t="all">Tägliche Übung<small>${due ? due + ' Wörter warten auf Wiederholung' : 'Mischung aus allen Themen'}</small></button>
  <div class="sec">Themen</div>
  ${TOPICS.map(t => { const ws = ALL.filter(w => w.topic === t.id), n = learned(ws); return `
    <button class="topic" data-t="${t.id}"><span class="ic">${t.icon}</span><span class="tx"><b>${esc(t.name)}</b><small>${n} von ${ws.length} Wörtern gelernt</small><div class="pbar"><i style="width:${n / ws.length * 100}%"></i></div></span></button>`; }).join('')}
  <div class="sec">Abzeichen</div>
  <div class="badges">${BADGES.map(b => `<span class="badge ${S.badges.includes(b.id) ? '' : 'off'}">${b.icon} ${b.name}</span>`).join('')}</div>
  <button class="link" id="set">Einstellungen</button>`;
  app.querySelectorAll('[data-t]').forEach(b => b.onclick = () => startSession(b.dataset.t));
  document.getElementById('set').onclick = () => go('settings');
}

function settings() {
  const hasTTS = 'speechSynthesis' in window, v = hrVoice();
  app.innerHTML = `
  <button class="back" id="b">‹ Zurück</button><h2 style="margin:6px 0 14px">Einstellungen</h2>
  <div class="set"><label>Audio-Aussprache <input type="checkbox" id="au" ${S.audio ? 'checked' : ''}></label>
  <small>${!hasTTS ? 'Dieses Gerät unterstützt keine Sprachausgabe.' : v ? 'Kroatische Stimme gefunden: ' + esc(v.name) : 'Keine kroatische Stimme gefunden. Auf dem iPhone: Einstellungen › Bedienungshilfen › Gesprochene Inhalte › Stimmen › Kroatisch laden.'}</small>
  ${hasTTS ? '<button class="spk" id="t" style="margin-top:10px">🔊</button>' : ''}</div>
  <div class="set">Fortschritt wird nur auf diesem Gerät gespeichert.<br><button class="danger" id="r">Fortschritt zurücksetzen</button></div>`;
  document.getElementById('b').onclick = () => go();
  document.getElementById('au').onchange = e => { S.audio = e.target.checked; save(); };
  const t = document.getElementById('t'); if (t) t.onclick = () => speak('Dobar dan! Kako ste?');
  document.getElementById('r').onclick = () => { if (confirm('Wirklich den gesamten Fortschritt löschen?')) { S = defaults(); save(); go(); } };
}

// ---------- Übungseinheit ----------
function buildQueue(topic) {
  const pool = topic === 'all' ? ALL : ALL.filter(w => w.topic === topic);
  const due = shuffle(pool.filter(isDue)).sort((a, b) => state(a).due - state(b).due);
  const fresh = shuffle(pool.filter(w => !state(w)));
  const nNew = Math.min(4, fresh.length), nDue = Math.min(due.length, 8 - nNew);
  let picked = fresh.slice(0, nNew).concat(due.slice(0, nDue));
  if (picked.length < 8) {
    const rest = shuffle(pool.filter(w => !picked.includes(w) && state(w)));
    picked = picked.concat(rest.slice(0, 8 - picked.length));
  }
  const newWs = picked.filter(w => !state(w)), oldWs = picked.filter(w => state(w));
  const q = [];
  newWs.forEach(w => q.push({ type: 'card', w }));
  shuffle(oldWs).forEach(w => q.push({ type: pickType(w), w }));
  shuffle(newWs).forEach(w => q.push({ type: Math.random() < .5 ? 'choiceHD' : 'choiceDH', w }));
  if (picked.length >= 5) q.splice(Math.max(newWs.length, Math.floor(q.length / 2)), 0, { type: 'match', ws: shuffle(picked).slice(0, 5) });
  return q;
}
function pickType(w) {
  const box = state(w).box, canListen = 'speechSynthesis' in window && S.audio;
  const opts = box <= 1 ? ['choiceHD', 'choiceHD', canListen && 'listen'] : box === 2 ? ['choiceDH', canListen && 'listen', 'type'] : ['type', 'type', 'choiceDH', canListen && 'listen'];
  const list = opts.filter(Boolean);
  return list[Math.floor(Math.random() * list.length)];
}
function startSession(topic) {
  sess = { queue: buildQueue(topic), i: 0, scored: 0, correct: 0, xp: 0, mistakes: 0 };
  sess.total = sess.queue.length;
  step();
}
function step() {
  if (sess.i >= sess.queue.length) return finish();
  const it = sess.queue[sess.i], pct = Math.round(sess.i / sess.queue.length * 100);
  app.innerHTML = `<div class="top"><button class="x" id="q">✕</button><div class="pbar"><i style="width:${pct}%"></i></div></div><div class="ex" id="ex"></div>`;
  document.getElementById('q').onclick = () => { if (confirm('Übung abbrechen? Bisheriger Fortschritt bleibt erhalten.')) { save(); go(); } };
  RENDER[it.type](it, document.getElementById('ex'));
}
function score(it, ok) {
  sess.scored++;
  if (it.retry) { if (ok) sess.xp += 2; return; }
  const st = S.words[it.w.id] || (S.words[it.w.id] = { box: 0, due: 0 });
  if (ok) { st.box = Math.min(5, st.box + 1); st.due = Date.now() + INTERVALS[st.box] * DAY; sess.correct++; sess.xp += 10; }
  else { st.box = 0; st.due = Date.now(); sess.mistakes++; sess.queue.push({ type: 'choiceHD', w: it.w, retry: true }); }
  save();
}
function feedback(ok, title, detail, hrToSpeak) {
  const f = document.createElement('div');
  f.className = 'fb ' + (ok ? 'ok' : 'bad');
  f.innerHTML = `<b>${esc(title)}</b><p>${detail}</p><button class="primary" id="nx">Weiter</button>`;
  document.body.appendChild(f);
  document.getElementById('nx').onclick = () => { f.remove(); sess.i++; step(); };
  if (hrToSpeak) autoSpeak(hrToSpeak);
}
const pair = w => `<b>${esc(w.hr)}</b> = ${esc(w.de)}`;
function distractors(w, key) {
  const same = shuffle(ALL.filter(x => x.id !== w.id && x.topic === w.topic)), other = shuffle(ALL.filter(x => x.id !== w.id && x.topic !== w.topic));
  const out = [], seen = new Set([w[key]]);
  for (const x of same.concat(other)) { if (!seen.has(x[key])) { seen.add(x[key]); out.push(x); } if (out.length === 3) break; }
  return out;
}
function choices(el, it, kind, promptHtml, key, extra) {
  const opts = shuffle([it.w].concat(distractors(it.w, key)));
  el.innerHTML = `<div class="kind">${kind}</div><div class="prompt">${promptHtml}</div>${opts.map((o, i) => `<button class="opt" data-i="${i}">${esc(o[key])}</button>`).join('')}`;
  const spk = el.querySelector('.spk'); if (spk) spk.onclick = () => speak(it.w.hr);
  const btns = el.querySelectorAll('.opt');
  btns.forEach(b => b.onclick = () => {
    const ok = opts[b.dataset.i].id === it.w.id;
    btns.forEach(x => { x.disabled = true; if (opts[x.dataset.i].id === it.w.id) x.classList.add('ok'); });
    if (!ok) b.classList.add('bad');
    score(it, ok);
    feedback(ok, ok ? 'Richtig!' : 'Leider nicht', pair(it.w), it.w.hr);
  });
  if (extra) extra();
}

const RENDER = {
  card(it, el) {
    el.innerHTML = `<div class="kind">Neu</div><div class="flash"><div class="hr">${esc(it.w.hr)}</div><div class="de" id="de"></div><div class="hint" id="hint">Tippen zum Aufdecken</div></div>
    <button class="primary" id="nx" style="display:none">Weiter</button>`;
    let shown = false;
    const reveal = () => { if (shown) return; shown = true; document.getElementById('de').textContent = it.w.de; document.getElementById('hint').textContent = ''; document.getElementById('nx').style.display = 'block'; autoSpeak(it.w.hr); };
    el.querySelector('.flash').onclick = reveal;
    document.getElementById('nx').onclick = () => { sess.i++; step(); };
    el.insertAdjacentHTML('beforeend', '<div style="text-align:center;margin-top:14px"><button class="spk" id="sp">🔊</button></div>');
    document.getElementById('sp').onclick = () => speak(it.w.hr);
  },
  choiceHD(it, el) {
    choices(el, it, 'Was heißt das?', `<span>${esc(it.w.hr)}</span><button class="spk">🔊</button>`, 'de');
  },
  choiceDH(it, el) {
    choices(el, it, 'Wie sagt man auf Kroatisch?', `<span>${esc(it.w.de)}</span>`, 'hr');
  },
  listen(it, el) {
    choices(el, it, 'Hören und verstehen', `<button class="spk" style="width:64px;height:64px;font-size:28px">🔊</button>`, 'de', () => speak(it.w.hr));
  },
  type(it, el) {
    el.innerHTML = `<div class="kind">Schreibe auf Kroatisch</div><div class="prompt"><span>${esc(it.w.de)}</span></div>
    <input class="txt" id="in" autocapitalize="off" autocomplete="off" autocorrect="off" spellcheck="false" placeholder="Antwort eingeben">
    <div class="chars">${['č', 'ć', 'š', 'ž', 'đ'].map(c => `<button data-c="${c}">${c}</button>`).join('')}</div>
    <button class="primary" id="ck">Prüfen</button>`;
    const inp = document.getElementById('in');
    el.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { inp.value += b.dataset.c; inp.focus(); });
    const check = () => {
      if (!inp.value.trim()) return;
      const exact = norm(inp.value) === norm(it.w.hr), ok = exact || fold(inp.value) === fold(it.w.hr);
      inp.disabled = true; document.getElementById('ck').style.display = 'none';
      score(it, ok);
      feedback(ok, ok ? (exact ? 'Richtig!' : 'Richtig! Achte auf die Sonderzeichen') : 'Leider nicht', pair(it.w), it.w.hr);
    };
    document.getElementById('ck').onclick = check;
    inp.onkeydown = e => { if (e.key === 'Enter') check(); };
  },
  match(it, el) {
    const left = shuffle(it.ws), right = shuffle(it.ws);
    el.innerHTML = `<div class="kind">Paare finden</div><div class="prompt">Ordne zu</div>
    <div class="grid"><div>${left.map(w => `<button class="opt" data-s="l" data-id="${esc(w.id)}">${esc(w.hr)}</button>`).join('')}</div>
    <div>${right.map(w => `<button class="opt" data-s="r" data-id="${esc(w.id)}">${esc(w.de)}</button>`).join('')}</div></div>`;
    let sel = null, left_ = it.ws.length, errs = 0;
    el.querySelectorAll('.opt').forEach(b => b.onclick = () => {
      if (sel && sel.dataset.s === b.dataset.s) { sel.classList.remove('sel'); sel = (sel === b) ? null : b; if (sel) b.classList.add('sel'); return; }
      if (!sel) { sel = b; b.classList.add('sel'); if (b.dataset.s === 'l') speak(BY_ID[b.dataset.id].hr); return; }
      if (sel.dataset.id === b.dataset.id) {
        [sel, b].forEach(x => { x.classList.remove('sel'); x.classList.add('ok', 'done'); });
        sel = null; left_--;
        if (!left_) { sess.xp += Math.max(5, 15 - errs * 3); feedback(true, errs ? 'Geschafft!' : 'Fehlerfrei!', errs + ' Fehlversuche'); }
      } else {
        errs++; [sel, b].forEach(x => { x.classList.remove('sel'); x.classList.add('bad', 'shake'); });
        const a = sel; sel = null;
        setTimeout(() => [a, b].forEach(x => x.classList.remove('bad', 'shake')), 450);
      }
    });
  }
};

function finish() {
  const today = dayStr(), yest = dayStr(new Date(Date.now() - DAY));
  if (S.last !== today) { S.streak = S.last === yest ? S.streak + 1 : 1; S.last = today; }
  S.lessons++;
  const perfect = sess.mistakes === 0 && sess.scored > 0;
  if (perfect) { S.perfect++; sess.xp += 10; }
  const lvlBefore = level();
  S.xp += sess.xp;
  const newBadges = BADGES.filter(b => !S.badges.includes(b.id) && b.test());
  newBadges.forEach(b => S.badges.push(b.id));
  save();
  const acc = sess.scored ? Math.round(sess.correct / (sess.correct + sess.mistakes || 1) * 100) : 100;
  app.innerHTML = `<div class="sum"><div class="big">${perfect ? '🌟' : '✅'}</div>
  <h2>${perfect ? 'Odlično! Fehlerfrei' : 'Dobro! Gut gemacht'}</h2>
  <div class="row"><div class="stat"><b>+${sess.xp}</b><span>XP</span></div><div class="stat"><b>${acc}%</b><span>richtig</span></div><div class="stat"><b>${S.streak}</b><span>Tage in Folge</span></div></div>
  ${level() > lvlBefore ? `<p><b>Level ${level()} erreicht: ${levelName()}</b></p>` : ''}
  ${newBadges.map(b => `<p>${b.icon} Neues Abzeichen: <b>${b.name}</b></p>`).join('')}
  <button class="primary" id="again">Noch eine Runde</button><button class="link" id="home">Zur Übersicht</button></div>`;
  document.getElementById('home').onclick = () => go();
  document.getElementById('again').onclick = () => startSession('all');
}

home();
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
