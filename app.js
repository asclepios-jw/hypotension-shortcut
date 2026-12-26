'use strict';
const $ = q => document.querySelector(q), NS = 'http://www.w3.org/2000/svg';
const MODELS = { a: '지금 혈압만', b: '지금 혈압 + 추세', c: '파형 신경망' };
const KINDS = { gradual: '천천히 떨어진 수술', sudden: '갑자기 떨어진 수술', hover: '낮은 채로 버틴 수술' };
const SETS = {
  A: ['쉬운 문제 + 이미 저혈압', '오지 않은 쪽은 혈압이 내내 75를 넘은 순간만 넣고, 온 쪽에는 이미 65 아래인 순간까지 넣습니다. 65 아래와 75 위를 가르기만 하면 되는 가장 쉬운 시험입니다.'],
  B: ['쉬운 문제만', '최근 1분에 이미 65 아래로 내려간 순간은 뺐습니다. 오지 않은 쪽은 여전히 75를 넘은 순간뿐이라, 65~75의 헷갈리는 순간이 빠져 있습니다.'],
  C: ['모든 순간 + 이미 저혈압', '65~75에서 버틴 순간을 되돌려 넣었습니다. 다만 이미 65 아래인 순간이 들어 있어, 지금을 읽는 것도 예측으로 칩니다.'],
  D: ['모든 순간', '최근 1분 동안 65 아래로 내려간 적이 없는 모든 순간입니다. 수술실에서 실제로 마주할 시험에 가장 가깝습니다.'],
  E: ['지금 혈압이 같은 순간끼리', '지금 혈압이 1 mmHg 칸까지 같은 순간끼리만 견줍니다. 지금 혈압을 커닝할 수 없으니 남은 점수가 앞날을 읽은 몫입니다.']
};
const el = (n, a, t) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); if (t != null) e.textContent = t; return e; };
const pct = x => x < .01 ? '<1%' : Math.round(x * 100) + '%', f2 = x => x.toFixed(2);
function radios(box, items, get, set) {
  box.replaceChildren(...items.map(([v, t]) => { const b = document.createElement('button'); b.textContent = t; b.dataset.v = v; b.setAttribute('role', 'radio'); b.onclick = () => { set(v); mark(); }; return b; }));
  const mark = () => [...box.children].forEach(b => { const on = b.dataset.v === String(get()); b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; });
  box.onkeydown = e => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); const n = box.children.length, i = ([...box.children].indexOf(document.activeElement) + d + n) % n; box.children[i].click(); box.children[i].focus(); };
  mark();
}

/* 수술 다시 보기 */
const L = 240, AHEAD = 30; let ci = 0, T = 89, timer = null;
const X = (i, w) => 34 + (w - 44) * i / L;
function drawReplay() {
  const C = DATA.cases[ci], w = $('#bp').clientWidth, H = w < 600 ? 230 : 300, h2 = 150;
  // 혈압
  const lo = 40, hi = 130, Y = v => 10 + (H - 34) * (1 - (Math.min(hi, Math.max(lo, v)) - lo) / (hi - lo)), s = el('svg', { viewBox: `0 0 ${w} ${H}`, height: H, role: 'img', 'aria-label': '평균 혈압 곡선' });
  s.append(el('rect', { x: X(0, w), y: Y(65), width: w - 44, height: Y(lo) - Y(65), fill: '#c2391f', 'fill-opacity': .09 }));
  for (const v of [65, 80, 100, 120]) s.append(el('line', { x1: X(0, w), x2: X(L, w), y1: Y(v), y2: Y(v), stroke: v === 65 ? '#c2391f' : '#b3cbc2', 'stroke-width': 1 }), el('text', { x: 26, y: Y(v) + 5, 'text-anchor': 'end' }, v));
  s.append(el('text', { x: X(L, w) - 4, y: Y(lo) - 7, 'text-anchor': 'end' }, '65 미만 = 저혈압'));
  s.append(el('rect', { x: X(T + 1, w), y: 6, width: Math.max(0, X(Math.min(L, T + 1 + AHEAD), w) - X(T + 1, w)), height: H - 30, fill: '#10332c', 'fill-opacity': .07 }));
  if (T + AHEAD < L) s.append(el('text', { x: X(T + 1 + AHEAD / 2, w), y: 24, 'text-anchor': 'middle' }, w < 600 ? '5분' : '앞으로 5분'));
  let d = '', pen = false; for (let i = 0; i <= T; i++) { const v = C.map[i]; if (v == null) { pen = false; continue; } d += (pen ? 'L' : 'M') + X(i + 1, w).toFixed(1) + ' ' + Y(v).toFixed(1); pen = true; }
  for (let i = 0; i <= T; i++) if (C.ev[i] && C.map[i] != null) s.append(el('rect', { x: X(i, w), y: Y(65), width: (w - 44) / L + .3, height: Math.max(0, Y(C.map[i]) - Y(65)), fill: '#c2391f' }));
  s.append(el('path', { d, fill: 'none', stroke: '#10332c', 'stroke-width': 2.5, 'stroke-linejoin': 'round' }));
  const v = C.map[T]; if (v != null) s.append(el('circle', { cx: X(T + 1, w), cy: Y(v), r: 5, fill: '#10332c', stroke: '#e3eee9', 'stroke-width': 2 }));
  $('#bp').replaceChildren(s);
  // 확률. 실제 결과 띠는 5분이 지나 답을 알게 된 순간까지만 칠한다
  const q = el('svg', { viewBox: `0 0 ${w} ${h2}`, height: h2, role: 'img', 'aria-label': '세 모델의 5분 안 저혈압 확률' }), Z = p => 22 + 88 * (1 - p);
  q.append(el('text', { x: X(0, w), y: 12 }, w < 600 ? '5분 안에 저혈압이 올 확률 · 점은 경보' : '5분 안에 저혈압이 올 확률 (%) · 점은 경보가 울린 때'));
  for (const p of [0, .5, 1]) q.append(el('line', { x1: X(0, w), x2: X(L, w), y1: Z(p), y2: Z(p), stroke: '#b3cbc2' }), el('text', { x: 28, y: Z(p) + 5, 'text-anchor': 'end' }, p * 100));
  const n = C.k.filter(k => k <= T).length;
  'abc'.split('').forEach((m, j) => { let e = ''; for (let i = 0; i < n; i++) e += (i && C.k[i] - C.k[i - 1] < 7 ? 'L' : 'M') + X(C.k[i] + 1, w).toFixed(1) + ' ' + Z(C.p[j][i]).toFixed(1); q.append(el('path', { d: e, fill: 'none', stroke: `var(--${m})`, 'stroke-width': 2, 'stroke-linejoin': 'round' })); });
  'abc'.split('').forEach((m, j) => rings(C, j).forEach(i => { if (i < n) q.append(el('circle', { cx: X(C.k[i] + 1, w), cy: Z(C.p[j][i]), r: 5, fill: `var(--${m})`, stroke: '#e3eee9', 'stroke-width': 2, class: 'ring' })); }));
  q.append(el('rect', { x: X(0, w), y: 118, width: w - 44, height: 8, fill: '#b3cbc2', 'fill-opacity': .5 }));
  for (let i = 0; i < n; i++) if (C.k[i] + AHEAD <= T && C.y[i] === 1) q.append(el('rect', { x: X(C.k[i] + 1, w), y: 118, width: (w - 44) / L * 3 + .4, height: 8, fill: '#c2391f' }));
  q.append(el('text', { x: X(0, w), y: 144 }, w < 600 ? '붉은 띠: 실제로 5분 안에 저혈압이 온 때' : '붉은 띠: 실제로 5분 안에 저혈압이 온 때 (5분이 지나야 칠해집니다)')); $('#prob').replaceChildren(q);
  // 숫자
  const nv = $('#nowv'); nv.textContent = v == null ? '–' : Math.round(v); nv.className = v != null && v < 65 ? 'low' : '';
  $('#read').replaceChildren(...'abc'.split('').map((m, j) => { const li = document.createElement('li'); li.style.setProperty('--q', `var(--${m})`); li.innerHTML = `<i class="dot"></i><span>${MODELS[m]}</span><b></b>`; li.lastChild.textContent = n ? pct(C.p[j][n - 1]) : '–'; return li; }));
  const next = C.ev.slice(T + 1, T + 1 + AHEAD).indexOf(1);
  $('#verdict').textContent = C.ev[T] ? '지금 이미 저혈압입니다. 이때의 높은 확률은 예측이 아니라 현재를 읽은 것입니다.' : T < L - 1 ? (timer ? '' : '재생하면 다음 5분이 이어집니다.') : C.type === 'hover' ? '40분 동안 저혈압은 오지 않았습니다. 이런 수술은 쉬운 시험에서는 거의 다 빠집니다.' : '여기까지가 실제로 일어난 일입니다.';
  $('#t').value = T; $('#clock').textContent = `${Math.floor((T + 1) / 6)}분`; $('#t').setAttribute('aria-valuetext', `${$('#clock').textContent}, 평균 혈압 ${nv.textContent}, 확률 ${n ? 'abc'.split('').map((m, j) => MODELS[m] + ' ' + pct(C.p[j][n - 1])).join(', ') : '없음'}`); $('#play').textContent = timer ? '멈춤' : T >= L - 1 ? '처음부터' : '재생';
}
const stop = () => { clearInterval(timer); timer = null; };
$('#t').min = 0; $('#t').max = L - 1; $('#t').oninput = e => { stop(); T = +e.target.value; drawReplay(); };
$('#play').onclick = () => { if (timer) stop(); else { if (T >= L - 1) T = 0; timer = setInterval(() => { if (++T >= L - 1) stop(); drawReplay(); }, 90); } drawReplay(); };
const seek = e => { const r = $('#bp').getBoundingClientRect(); stop(); T = Math.max(0, Math.min(L - 1, Math.round((e.clientX - r.left - 34) / (r.width - 44) * L) - 1)); drawReplay(); };
$('#bp').onpointerdown = e => { $('#bp').setPointerCapture(e.pointerId); seek(e); }; $('#bp').onpointermove = e => { if (e.buttons) seek(e); };

/* 글 속의 숫자는 결과에서 채운다: 채점.모델(또는 차이).지표 */
document.querySelectorAll('[data-n]').forEach(e => { if (e.dataset.n[0] === '@') return e.textContent = DATA.alarm[e.dataset.n[1]][2][6].fa[0].toFixed(1); const [s, m, k, i] = e.dataset.n.split('.'), R = DATA.h[5].sets[s]; e.textContent = (R.models[m] || R.diff[m])[k][i || 0].toFixed(+e.dataset.d || 2); });

/* 시험 */
let S = 'A', H = '5';
function drawExam() {
  const D = DATA.h[H], real = S === 'E' ? 'D' : S, R = D.sets[real], key = S === 'E' ? 'same' : 'auroc';
  $('#what').textContent = SETS[S][1]; $('#sh').textContent = `AUROC · ${H}분 안 저혈압`;
  if (!$('#score').children.length) $('#score').innerHTML = 'abc'.split('').map(m => `<div class="row" style="--q:var(--${m})" data-m="${m}"><span><i class="dot"></i>${MODELS[m]}</span><div class="track"><u></u><i></i></div><b></b></div>`).join('') + '<div class="ax"><span></span><div><span>0.5</span><span>0.75</span><span>1</span></div></div>';
  const px = v => Math.max(0, Math.min(100, (v - .45) / .55 * 100));
  document.querySelectorAll('#score .row').forEach(r => { const [v, a, b] = R.models[r.dataset.m][key]; r.querySelector('.track i').style.left = px(v) + '%'; const u = r.querySelector('u'); u.style.left = px(a) + '%'; u.style.width = px(b) - px(a) + '%'; r.querySelector('b').textContent = f2(v); });
  drawHist(D.hist, S);
  $('#tab').innerHTML = `<thead><tr><th>모델</th><th>AUROC<i class="ci"> (95% 구간)</i></th><th>AUPRC</th><th>헛경보<br>1시간당</th><th>맞은<br>경보</th></tr></thead><tbody>` + 'abc'.split('').map(m => { const x = R.models[m], q = x[key]; return `<tr><th scope="row">${MODELS[m]}</th><td>${f2(q[0])}<i class="ci"> (${f2(q[1])}~${f2(q[2])})</i></td>` + (S === 'E' ? '<td>–</td><td>–</td><td>–</td>' : `<td>${f2(x.auprc[0])}</td><td>${x.fa[0].toFixed(1)}회</td><td>${Math.round(x.ppv * 100)}%</td>`) + '</tr>'; }).join('') + `</tbody>`;
  $('#base').textContent = `채점한 순간 ${R.n.toLocaleString()}개 가운데 저혈압이 온 순간은 ${(R.pos * 100).toFixed(1)}%입니다. 찍었을 때의 AUPRC도 이 비율과 같습니다.${S === 'E' ? '' : ' 헛경보와 맞은 경보는 온 순간의 80%를 맞히도록 문턱을 잡았을 때의 값입니다.'}`;
}
function drawHist(h, set) {
  const w = $('#hist').clientWidth, Hh = 230, [e0, st, n] = DATA.edge, x = i => 4 + (w - 8) * i / n, mid = 112, s = el('svg', { viewBox: `0 0 ${w} ${Hh}`, height: Hh, role: 'img', 'aria-label': '지금 혈압의 분포. 위는 저혈압이 온 순간, 아래는 오지 않은 순간' });
  const now = set === 'A' || set === 'C', gray = set !== 'A' && set !== 'B', up = h.pos.map((v, i) => [v, h.posNow[i]]), dn = h.easy.map((v, i) => [v, h.gray[i], h.grayNow[i]]), mu = Math.max(...up.map(a => a[0] + a[1])), md = Math.max(...dn.map(a => a[0] + a[1] + a[2])), bw = (w - 8) / n - 1.5;
  const bar = (i, y, hh, on, c) => { if (hh > .3) s.append(el('rect', { x: x(i) + .75, y, width: bw, height: hh, rx: Math.min(2, hh / 2), fill: c, 'fill-opacity': on ? 1 : 0, stroke: on ? 'none' : '#7f9f96', 'stroke-dasharray': '2 2' })); };
  for (let i = 0; i < n; i++) {
    const a = up[i].map(v => v / mu * 96), b = dn[i].map(v => v / md * 96);
    bar(i, mid - a[0], a[0], 1, '#c2391f'); bar(i, mid - a[0] - a[1], a[1], now, '#c2391f'); bar(i, mid + 2, b[0], 1, '#5f8b80'); bar(i, mid + 2 + b[0], b[1], gray, '#5f8b80'); bar(i, mid + 2 + b[0] + b[1], b[2], now, '#5f8b80');
  }
  for (const v of [65, 75]) s.append(el('line', { x1: x((v - e0) / st), x2: x((v - e0) / st), y1: 6, y2: Hh - 18, stroke: '#10332c', 'stroke-width': 1 }));
  for (const v of [50, 65, 75, 100, 120]) s.append(el('text', { x: x((v - e0) / st), y: Hh - 3, 'text-anchor': 'middle' }, v));
  $('#hist').replaceChildren(s);
  s.onpointermove = e => { const i = Math.floor((e.clientX - s.getBoundingClientRect().left - 4) / (w - 8) * n), t = $('#tip'); if (i < 0 || i >= n) return t.hidden = true; const sum = (a, on) => a.reduce((q, v, j) => q + (on[j] ? v : 0), 0); t.innerHTML = `지금 혈압 ${e0 + i * st}~${e0 + i * st + st}<br>온 순간 ${sum(up[i], [1, now]).toLocaleString()}개<br>오지 않은 순간 ${sum(dn[i], [1, gray, now]).toLocaleString()}개`; t.hidden = false; t.style.left = Math.min(innerWidth - 220, e.clientX + 14) + 'px'; t.style.top = e.clientY + 14 + 'px'; };
  s.onpointerleave = () => $('#tip').hidden = true;
}
/* 경보 */
let E = '2', G = 6; const AL = DATA.alarm, thr = m => AL[m][E][G].thr;
function drawAlarm() {
  const top = Math.max(...'abc'.split('').flatMap(m => Object.values(AL[m]).map(r => r[9].fa[0])));
  $('#catch').value = G; $('#catchv').textContent = Math.round(AL.a[E][G].target * 100); $('#catch').setAttribute('aria-valuetext', $('#catchv').textContent + '번');
  if (!$('#noise').children.length) $('#noise').innerHTML = 'abc'.split('').map(m => `<div class="row" style="--q:var(--${m})" data-m="${m}"><span>${MODELS[m]}</span><div><div class="bar"></div></div><b></b></div>`).join('');
  document.querySelectorAll('#noise .row').forEach(r => { const v = AL[r.dataset.m][E][G].fa[0]; r.querySelector('.bar').style.width = v / top * 100 + '%'; r.querySelector('b').textContent = v.toFixed(1); });
  const a = AL.a[E][G]; $('#alsay').textContent = `지금 혈압만 보는 경보는 "평균 혈압이 ${a.map.toFixed(0)} 아래로 내려가면 울리기"와 같습니다. 위의 수술 그래프에 찍힌 점이 이 기준으로 경보가 울린 때입니다.`;
}
const rings = (C, j) => { const out = [], c = thr('abc'[j]); let last = -99; C.k.forEach((k, i) => { if (C.p[j][i] >= c && k - last >= 30 && !C.map.slice(Math.max(0, k - 5), k + 1).some(v => v != null && v < 65)) { out.push(i); last = k; } }); return out; };

/* 신경망이 본 것 */
const VAR = { c: ['다 봄', '30초 파형 + 10분 추세'], t: ['추세만', '파형을 가림'], w: ['파형만', '추세를 가림'], s: ['모양만', '파형의 높이까지 지움'], e: ['쉬운 문제로 연습', '볼 것은 다 봄'] };
{ const V = DATA.parts.auroc, Q = DATA.parts, px = v => (v - .6) / .35 * 100;
  $('#abl').innerHTML = Object.entries(VAR).map(([k, [a, b]]) => `<div class="row" style="--q:var(--c)"><span>${a}<small>${b}</small></span><div class="track"><em style="left:${px(V.a[0])}%"></em><u style="left:${px(V[k][1])}%;width:${px(V[k][2]) - px(V[k][1])}%"></u><i style="left:${px(V[k][0])}%"></i></div><b>${V[k][0].toFixed(2)}</b></div>`).join('') + '<div class="ax"><span></span><div><span>0.6</span><span>0.95</span></div></div>';
  $('#ablsay').innerHTML = `파형을 가리고 추세만 보여 준 신경망이 ${V.t[0].toFixed(2)}로, 다 본 신경망 ${V.c[0].toFixed(2)}에 뒤지지 않습니다. 적어도 이 크기의 신경망과 자료에서는 파형에서 더 얻은 것이 보이지 않습니다.<br><br>쉬운 문제로만 연습한 신경망은 쉬운 시험에서 ${Q.easy.e[0].toFixed(2)}로 가장 높습니다(다 배운 신경망은 ${Q.easy.c[0].toFixed(2)}). 하지만 모든 순간에 내보내면 저혈압이 올 확률을 평균 ${Math.round(Q.said.e * 100)}%라고 말합니다. 실제로는 ${Math.round(Q.real * 100)}%였고, 다 배운 신경망은 ${Math.round(Q.said.c * 100)}%라고 말했습니다.`; }

/* 처음 보는 환자에게 확인 */
{ const C = DATA.check, f = v => v.map(x => x.toFixed(3)), cell = v => { const [a, b, c] = f(v); return `${a} <i class="iv">(${b}~${c})</i>`; };
  const Q = [['부풀림', '쉬운 채점은 지금 혈압만 본 점수를 부풀린다'], ['신경망', '신경망은 지금 혈압만 볼 때보다 낫다'], ['너머', '같은 혈압끼리도 동전 던지기(0.5)보다 낫다'], ['파형', '파형은 거의 더하지 않는다 (다 봄 - 추세만)'], ['추세', '이득은 추세를 굽혀 읽은 데서 온다 (추세 신경망 - 추세 회귀)'], ['쉬운연습', '쉬운 문제로 연습하면 쉬운 시험에서만 앞선다']];
  $('#chk').innerHTML = '<thead><tr><th>확인한 말</th><th>새 환자</th><th class="wide">조건</th><th class="wide">처음 146명</th></tr></thead><tbody>' + Q.map(([k, t]) => { const v = C.v[k] ? C.v[k].map(cell) : [0, 1].map(i => '쉬운 ' + cell(C.v[k + 'B'][i]) + '<br>모두 ' + cell(C.v[k + 'D'][i])); const ok = C.met[k] ? '채움' : '못 채움'; return `<tr><th scope="row">${t}<small class="narrow">조건 ${ok}</small></th><td>${v[1]}</td><td class="wide">${ok}</td><td class="wide">${v[0]}</td></tr>`; }).join('') + '</tbody>'; $('#np').textContent = DATA.patients; [['#d1', 0], ['#d2', 1]].forEach(([q, i]) => $(q).textContent = (DATA.drug[i] * 100).toFixed(0) + '%'); }

radios($('#kinds'), DATA.cases.map((c, i) => [i, KINDS[c.type]]), () => ci, v => { stop(); ci = +v; T = 89; drawReplay(); });
radios($('#sets'), Object.entries(SETS).map(([k, v]) => [k, v[0]]), () => S, v => { S = v; drawExam(); });
radios($('#early'), [['0', '시작 전'], ['1', '1분 전'], ['2', '2분 전'], ['3', '3분 전']], () => E, v => { E = v; drawAlarm(); drawReplay(); });
$('#catch').oninput = e => { G = +e.target.value; drawAlarm(); drawReplay(); };
radios($('#hor'), Object.keys(DATA.h).map(h => [h, `${h}분 앞`]), () => H, v => { H = v; drawExam(); });
const GROW = [['t', '추세만 본 신경망', '#10332c'], ['c', '파형까지 본 신경망', 'var(--c)'], ['b', '추세 회귀', 'var(--b)'], ['a', '지금 혈압만', 'var(--a)']], SIZES = [90, 360, 1440];
$('#growkey').innerHTML = GROW.map(([, t, c]) => `<li><i style="background:${c};border-radius:50%"></i>${t}</li>`).join('');
function drawGrow() {
  const V = DATA.grow, w = Math.min(760, $('#grow').clientWidth), Hh = 250, x = i => 56 + (w - 116) * i / 2, lo = .74, hi = .9, y = v => 14 + (Hh - 50) * (hi - v) / (hi - lo), s = el('svg', { viewBox: `0 0 ${w} ${Hh}`, height: Hh, role: 'img', 'aria-label': '학습 환자 수에 따른 AUROC' }); s.style.width = w + 'px';
  for (const v of [.75, .8, .85, .9]) s.append(el('line', { x1: 40, x2: w, y1: y(v), y2: y(v), stroke: '#b3cbc2' }), el('text', { x: 32, y: y(v) + 5, 'text-anchor': 'end' }, v.toFixed(2)));
  SIZES.forEach((n, i) => s.append(el('text', { x: x(i), y: Hh - 8, 'text-anchor': 'middle' }, n.toLocaleString() + '명')));
  for (const [m, , c] of [...GROW].reverse()) { s.append(el('path', { d: SIZES.map((n, i) => (i ? 'L' : 'M') + x(i) + ' ' + y(V[m + n][0])).join(''), fill: 'none', stroke: c, 'stroke-width': 2 })); SIZES.forEach((n, i) => { const q = el('circle', { cx: x(i), cy: y(V[m + n][0]), r: 5, fill: c, stroke: '#e3eee9', 'stroke-width': 2 }); q.append(el('title', {}, `${n}명 ${GROW.find(g => g[0] === m)[1]} ${V[m + n][0].toFixed(3)} (${V[m + n][1].toFixed(3)}~${V[m + n][2].toFixed(3)})`)); s.append(q); }); }
  const ends = GROW.map(([m]) => [V[m + 1440][0], y(V[m + 1440][0])]).sort((a, b) => a[1] - b[1]); ends.forEach((e, i) => { if (i && e[1] - ends[i - 1][1] < 17) e[1] = ends[i - 1][1] + 17; s.append(el('text', { x: x(2) + 14, y: e[1] + 5, class: 'in' }, e[0].toFixed(2))); });
  $('#grow').replaceChildren(s); const d = DATA.growd.map(v => v[0].toFixed(3));
  $('#growsay').textContent = `또 다른 새 환자 ${DATA.grown}명으로 쟀습니다. 90명으로 배우면 파형이 오히려 방해가 됩니다(차이 ${d[0]}). 1,440명까지 늘리면 차이가 ${d[2]}으로 좁혀지지만 파형을 본 쪽이 앞서지는 못했습니다. 추세 회귀와 지금 혈압만 본 모델은 환자를 늘려도 그대로입니다. 더 많은 환자나 더 큰 신경망에서는 다를 수 있습니다.`;
}

const all = () => { drawGrow(); drawReplay(); drawExam(); drawAlarm(); }; all(); let rw = innerWidth; addEventListener('resize', () => { if (innerWidth !== rw) { rw = innerWidth; all(); } });
window.__bp = { get T() { return T; }, get S() { return S; }, get playing() { return !!timer; } };
