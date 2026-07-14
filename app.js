/* ============================================================
   锯鸣谷 · 工坊图鉴 —— vanilla JS + hash 路由，零依赖
   数据：window.WIKI（data.js）  图片：assets/img/<category>-<id>.png
   ============================================================ */
'use strict';
(function () {

const W = window.WIKI;
const app = document.getElementById('app');

/* ------------------------------------------------ 基础助手 */

const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[c]));
const num = n => Number(n).toLocaleString('en-US');
const money = n => '$' + num(n);
const price = n => `<span class="price">${num(n)}</span>`;
const secs = t => t == null ? '—' : (Math.round(t * 100) / 100) + 's';

const itemById = {}; W.items.forEach(i => itemById[i.id] = i);
const machById = {}; W.machines.forEach(m => machById[m.id] = m);
const levelById = {}; W.levels.forEach(l => levelById[l.id] = l);
const workerById = {}; W.workers.forEach(w => workerById[w.id] = w);
const treeById = {};
W.trees.live.forEach(t => treeById[t.id] = t);
W.trees.reserved.forEach(t => { if (!treeById[t.id]) treeById[t.id] = t; });
const rvByMach = {}; W.derived.recipeValue.forEach(r => rvByMach[r.machine] = r);
const AFFIX_NAME = {}; W.systems.machineAffixes.list.forEach(a => AFFIX_NAME[a.id] = a.name);
const biomeName = {}; W.systems.worlds.forEach(b => biomeName[b.id] = b.name);

const WORLD_META = {};
W.systems.worlds.forEach(b => { if (b.world) WORLD_META[b.world] = b; });
const WORLD_CN = { 1: '一', 2: '二', 3: '三' };
const WORLD_COLOR = { 1: '#4e9e58', 2: '#3f6e51', 3: '#c9702e' };
const RISK_TYPE = { loan: '贷款单', exclusive: '独家专供', allin: '孤注一掷', moreDemand: '加量加急', lessTime: '压缩时限' };
const BAG_EMOJI = { log: '🪵', whistle: '📯', bell: '🔔', leaf: '🍃', scroll: '📜', hourglass: '⏳', ink: '🖋️', cloud: '🌤️', banner: '🚩' };
const CAT_TAG = { fell: ['w1', '采伐'], haul: ['gold', '搬运'], guard: ['red', '护场'] };
const ringLabel = s => String(s).replace(/^ring(\d+)$/, '年轮 $1 环');

function pic(cat, id, label, size) {
  return `<span class="pic ${size || 's24'}" data-ph="${esc((label || '?').charAt(0))}"><img loading="lazy" src="assets/img/${cat}-${id}.png" alt="${esc(label || id)}" onerror="this.parentNode.classList.add('noimg');this.remove()"></span>`;
}
const itemPic = (id, size) => pic('item', id, (itemById[id] || {}).name || id, size);
const machPic = (m, size) => pic('machine', m.kind, m.name, size);

const itemName = id => (itemById[id] || {}).name || id;
function itemLink(id, size) {
  const it = itemById[id];
  if (!it) return esc(id);
  return `<a class="ilink" href="#/item/${id}">${itemPic(id, size || 's16')}${esc(it.name)}</a>`;
}
function machLink(id, size) {
  const m = machById[id];
  if (!m) return esc(id);
  return `<a class="ilink" href="#/machine/${id}">${machPic(m, size || 's16')}${esc(m.name)}</a>`;
}
const workerLink = id => {
  const w = workerById[id];
  return w ? `<a class="ilink" href="#/workers/w-${id}">${pic('worker', id, w.name, 's16')}${esc(w.name)}</a>` : esc(id);
};
const lvLink = l => `<a href="#/level/${l.id}"><span class="tag w${l.world}">${WORLD_CN[l.world]}-${l.stage}</span> ${esc(l.name)}</a>`;
const worldTag = w => `<span class="tag w${w}">大关${WORLD_CN[w]}·${esc(WORLD_META[w].name)}</span>`;

function recipeLine(m, size, link) {
  const seg = o => Object.entries(o).map(([k, q]) =>
    `<span class="rq">${q}×</span>${link ? itemLink(k, size) : itemPic(k, size) + esc(itemName(k))}`
  ).join(' ');
  return `<span class="recipe-line">${seg(m.recipe.in)}<span class="arr">→</span>${seg(m.recipe.out)}<span class="rt">${m.recipe.time}s</span></span>`;
}
function recipeText(m) {
  const seg = o => Object.entries(o).map(([k, q]) => `${q}×${itemName(k)}`).join(' + ');
  return `${seg(m.recipe.in)} → ${seg(m.recipe.out)}`;
}
function needChips(need) {
  const ent = Object.entries(need || {});
  if (!ent.length) return '<span class="tag">—</span>';
  return `<span class="needchips">${ent.map(([k, q]) =>
    `<a class="needchip" href="#/item/${k}">${itemPic(k, 's16')}${esc(itemName(k))}<span class="q">×${q}</span></a>`).join('')}</span>`;
}
const secHead = (title, cnt, id) =>
  `<h2 class="sec"${id ? ` id="${id}"` : ''}><span class="stamp">${esc(title)}</span>${cnt != null ? `<span class="cnt">${cnt}</span>` : ''}</h2>`;

const tipAttr = html => `data-tip="${esc(html)}"`;

/* ------------------------------------------------ 提示浮层 */

const tip = document.getElementById('tip');
function moveTip(e) {
  const w = tip.offsetWidth, h = tip.offsetHeight;
  let x = e.clientX + 16, y = e.clientY + 14;
  if (x + w > innerWidth - 8) x = e.clientX - w - 12;
  if (y + h > innerHeight - 8) y = e.clientY - h - 12;
  tip.style.left = Math.max(4, x) + 'px';
  tip.style.top = Math.max(4, y) + 'px';
}
document.addEventListener('mouseover', e => {
  const t = e.target.closest && e.target.closest('[data-tip]');
  if (!t) return;
  tip.innerHTML = t.getAttribute('data-tip');
  tip.style.display = 'block';
  moveTip(e);
});
document.addEventListener('mousemove', e => { if (tip.style.display === 'block') moveTip(e); });
document.addEventListener('mouseout', e => {
  const t = e.target.closest && e.target.closest('[data-tip]');
  if (t && !(e.relatedTarget && t.contains(e.relatedTarget))) tip.style.display = 'none';
});
document.addEventListener('click', e => {
  const el = e.target.closest && e.target.closest('[data-href]');
  if (el && !(e.target.closest && e.target.closest('a'))) {
    tip.style.display = 'none';
    location.hash = el.getAttribute('data-href');
  }
});

/* ------------------------------------------------ 路由 */

const NAV = [
  ['', '🏔', '总览'],
  ['graph', '🧭', '产线图'],
  ['machines', '⚙️', '机器'],
  ['items', '📦', '物品'],
  ['cards', '🃏', '卡牌'],
  ['workers', '👷', '工人与来客'],
  ['wild', '🦝', '山野图鉴'],
  ['levels', '🗺️', '关卡'],
  ['systems', '📜', '系统'],
  ['stats', '📈', '数值'],
];
const NAV_ALIAS = { machine: 'machines', item: 'items', level: 'levels', overview: '' };

function buildNav() {
  document.getElementById('nav').innerHTML = NAV.map(([r, ico, label]) =>
    `<a href="#/${r}" data-route="${r}"><span class="nico">${ico}</span>${label}</a>`).join('');
}
function setNav(page) {
  const key = NAV_ALIAS[page] != null ? NAV_ALIAS[page] : page;
  document.querySelectorAll('#nav a').forEach(a =>
    a.classList.toggle('on', a.getAttribute('data-route') === key));
}
function flashTo(id) {
  if (!id) { window.scrollTo(0, 0); return; }
  requestAnimationFrame(() => {
    const el = document.getElementById(id);
    if (!el) { window.scrollTo(0, 0); return; }
    let det = el.closest && el.closest('details');
    while (det) { det.open = true; det = det.parentElement && det.parentElement.closest('details'); }
    el.scrollIntoView({ block: 'center' });
    el.classList.add('flash');
    setTimeout(() => el.classList.remove('flash'), 1700);
  });
}

const state = {
  machines: { group: 'all', world: 'all' },
  cards: { rarity: 'all', vein: 'all' },
};

function render() {
  const seg = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  const page = seg[0] || '';
  const ROUTES = {
    '': rOverview, overview: rOverview, graph: rGraph,
    machines: rMachines, machine: rMachine,
    items: rItems, item: rItem, cards: rCards,
    workers: rWorkers, wild: rWild,
    levels: rLevels, level: rLevel,
    systems: rSystems, stats: rStats,
  };
  tip.style.display = 'none';
  (ROUTES[page] || rOverview)(seg[1], seg[2]);
  setNav(page in ROUTES ? page : '');
}

/* ------------------------------------------------ 总览 */

function rOverview() {
  document.title = '锯鸣谷 · 工坊图鉴';
  const c = W.meta.counts;
  const counts = [
    [c.machines, '机器', '#/machines', '40 台配方机'],
    [c.items, '物品', '#/items', '8 个价值梯度'],
    [c.cards, '卡牌', '#/cards', '四脉 · 重篆'],
    [c.workers, '工种', '#/workers', '采伐/搬运/护场'],
    [c.beasts, '野怪', '#/wild/sec-beasts', '偷 · 挡 · 骚'],
    [c.trees, '树种', '#/wild/sec-trees', '外加 4 种预留'],
    [c.decor, '地形装饰', '#/wild/sec-decor', '三大生态'],
    [c.levels, '关卡', '#/levels', '三大关各十关'],
    [c.rings, '年轮', '#/systems/sys-rings', '线性难度环'],
    [c.seals, '佩印', '#/systems/sys-seals', '约束换收益'],
    [c.achievements, '考较', '#/systems/sys-ach', '学徒→宗师'],
    [c.dailyRules, '每日规矩', '#/systems/sys-daily', '谷市日签'],
    [c.farmAffixes, '林场词缀', '#/systems/sys-affix', '开局环境'],
    [c.bagItems, '行囊道具', '#/systems/sys-bag', '杂货摊出品'],
  ];
  const locked = W.systems.worlds.filter(b => b.locked);
  app.innerHTML = `
  <div class="hero">
    <span class="stamp stampline">工头账房 · 存档</span>
    <h1>锯鸣谷<span class="en">Sawsong Hollow</span></h1>
    <p>一座会呼吸的伐木工坊：砍树、开机、铺产线，在三大关三十座工坊里接下一单单大活，
       再带着卡牌与年轮，一局一局把谷子经营成传奇。这里是全部机器、物品、卡牌、工人、
       野怪与关卡的完全图鉴。</p>
    <p style="margin-top:14px"><a class="chip on" href="#/graph">🧭 看产线图</a>
      <a class="chip" href="#/levels">🗺️ 逛关卡</a>
      <a class="chip" href="#/stats">📈 查数值</a></p>
  </div>

  ${secHead('三条大关', '30 关')}
  <div class="worldband">
    ${[1, 2, 3].map(w => {
      const b = WORLD_META[w];
      const lv = W.levels.filter(l => l.world === w);
      return `<a class="wcard" href="#/levels/${w}" style="background:linear-gradient(165deg,${b.palette.sky} 0%,${b.palette.ground} 78%)">
        <div class="wn">大关${WORLD_CN[w]} · ${esc(b.name)}</div>
        <div class="wt">${esc(b.theme)}</div>
        <div class="wm">${lv.length} 关 · ${esc(lv[0].name)} → ${esc(lv[lv.length - 1].name)}${w > 1 ? ' · 🐾 野怪出没' : ''}</div>
      </a>`;
    }).join('')}
  </div>

  ${secHead('图鉴规模')}
  <div class="countgrid">
    ${counts.map(([n, l, href, s]) =>
      `<a class="ccard" href="${href}"><div class="n">${n}</div><div class="l">${l}</div><div class="s">${s}</div></a>`).join('')}
  </div>

  ${secHead('远山预留')}
  <div class="panel"><div class="emeta">
    ${locked.map(b => `<span class="tag">${esc(b.name)}</span>`).join(' ')}
    <span style="font-size:12px;color:var(--dim)">—— ${locked.length} 个尚未开放的生态，静候后续版本。</span>
  </div></div>`;
  flashTo();
}

/* ------------------------------------------------ 产线图 */

function rGraph(worldArg, focusKey) {
  const world = [1, 2, 3].includes(+worldArg) ? +worldArg : 1;
  document.title = `产线图 · 大关${WORLD_CN[world]} · 锯鸣谷图鉴`;
  const g = W.recipeGraph.find(x => x.world === world);

  /* ---- 布局：按 layer 分列 + 重心法排序减少交叉 ---- */
  const key = n => n.type + ':' + n.id;
  const byLayer = [];
  g.nodes.forEach(n => { (byLayer[n.layer] = byLayer[n.layer] || []).push(n); });
  const preds = {}, succs = {};
  g.edges.forEach(e => {
    (succs[e.from] = succs[e.from] || []).push(e.to);
    (preds[e.to] = preds[e.to] || []).push(e.from);
  });
  const pos = {};
  byLayer.forEach(col => col.forEach((n, i) => pos[key(n)] = i));
  const bary = (n, up) => {
    const nb = (up ? preds : succs)[key(n)] || [];
    if (!nb.length) return pos[key(n)];
    return nb.reduce((s, k) => s + (pos[k] != null ? pos[k] : 0), 0) / nb.length;
  };
  for (let it = 0; it < 4; it++) {
    const up = it % 2 === 0;
    const cols = up ? byLayer : byLayer.slice().reverse();
    cols.forEach(col => {
      if (!col) return;
      col.sort((a, b) => (bary(a, up) - bary(b, up)) || (pos[key(a)] - pos[key(b)]));
      col.forEach((n, i) => pos[key(n)] = i);
    });
  }

  const COLW = 196, ROWH = 122, PAD = 46;
  const maxRows = Math.max(...byLayer.map(c => (c || []).length));
  const gw = byLayer.length * COLW + PAD * 2;
  const gh = maxRows * ROWH + PAD * 2;
  const nodeByKey = {};
  byLayer.forEach((col, li) => {
    const off = (maxRows - col.length) * ROWH / 2;
    col.forEach((n, i) => {
      const nn = Object.assign({}, n, {
        key: key(n),
        x: PAD + li * COLW + COLW / 2,
        y: PAD + off + i * ROWH + ROWH / 2,
        w: n.type === 'machine' ? 128 : 112,
      });
      nodeByKey[nn.key] = nn;
    });
  });

  const nodeSvg = Object.values(nodeByKey).map(n => {
    let tipHtml, img, sub;
    if (n.type === 'machine') {
      const m = machById[n.id];
      img = `machine-${m.kind}`;
      sub = `${m.recipe.time}s · ${money(m.price)}`;
      tipHtml = `<div class="tt">⚙️ ${esc(m.name)}</div><div class="td">${esc(recipeText(m))}</div><div class="tm">加工 ${m.recipe.time}s · 购价 ${money(m.price)} · 增值 ${m.economics.addPerSec}/s</div><div class="tm">双击进入详情</div>`;
    } else {
      const it = itemById[n.id];
      img = `item-${n.id}`;
      sub = `${money(it.price)} · T${it.tier}`;
      tipHtml = `<div class="tt">📦 ${esc(it.name)}</div><div class="td">Tier ${it.tier} · 售价 ${money(it.price)}</div><div class="tm">产自 ${it.producedBy.length} 类机器 · 用于 ${it.usedBy.length} 类机器</div><div class="tm">双击进入详情</div>`;
    }
    const hw = n.w / 2;
    return `<g class="gnode ${n.type}" data-key="${n.key}" ${tipAttr(tipHtml)} transform="translate(${n.x},${n.y})">
      <rect class="bg" x="${-hw}" y="-46" width="${n.w}" height="92" rx="14"></rect>
      <image href="assets/img/${img}.png" x="-26" y="-42" width="52" height="52"></image>
      <text class="nname" y="26">${esc(n.name)}</text>
      <text class="nsub" y="41">${esc(sub)}</text>
    </g>`;
  }).join('');

  const edgeSvg = g.edges.map((e, i) => {
    const s = nodeByKey[e.from], t = nodeByKey[e.to];
    const sx = s.x + s.w / 2, tx = t.x - t.w / 2;
    const dx = Math.max(30, (tx - sx) / 2);
    return `<g class="eg" data-ei="${i}">
      <path d="M${sx},${s.y} C${sx + dx},${s.y} ${tx - dx},${t.y} ${tx},${t.y}" marker-end="url(#arr)"></path>
      <text class="gqty" x="${tx - 30}" y="${t.y - 7}">×${e.qty}</text>
    </g>`;
  }).join('');

  app.innerHTML = `
  <div class="pagehead"><h1><span class="stamp">产线图</span> 配方流向 · 大关${WORLD_CN[world]}</h1>
    <div class="sub">物品与机器织成的加工网（${g.nodes.length} 节点 / ${g.edges.length} 条流向）。点击节点高亮它的全部上下游。</div></div>
  <div class="filters">
    ${[1, 2, 3].map(w => `<a class="chip ${w === world ? 'on' : ''}" href="#/graph/${w}">大关${WORLD_CN[w]} · ${esc(WORLD_META[w].name)}</a>`).join('')}
  </div>
  <div class="graph-tools">
    <button class="zbtn" id="gz-in">＋</button><button class="zbtn" id="gz-out">－</button><button class="zbtn" id="gz-fit">⤢</button>
    <span class="graph-hint">拖拽平移 · 滚轮缩放 · 点击高亮上下游 · 双击进详情 · 悬停看配方</span>
  </div>
  <div class="graphbox"><svg id="gsvg" viewBox="0 0 ${gw} ${gh}" xmlns="http://www.w3.org/2000/svg">
    <defs><marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
      <path d="M0,0 L10,5 L0,10 z" fill="#a8834f"></path></marker></defs>
    ${edgeSvg}${nodeSvg}
  </svg></div>
  <div class="graph-legend">
    <span><span class="sw" style="background:#f9e9c6;border:2px solid var(--line)"></span>机器（加工）</span>
    <span><span class="sw" style="background:var(--cream-hi);border:2px solid var(--line-soft)"></span>物品（原料/产物）</span>
    <span>层级 = 从原木出发的最长加工路径</span>
  </div>`;

  /* ---- 交互 ---- */
  const svg = document.getElementById('gsvg');
  let vb = { x: 0, y: 0, w: gw, h: gh };
  const applyVB = () => svg.setAttribute('viewBox', `${vb.x} ${vb.y} ${vb.w} ${vb.h}`);
  const scaleOf = () => {
    const r = svg.getBoundingClientRect();
    return Math.min(r.width / vb.w, r.height / vb.h);
  };
  function zoom(f, cx, cy) {
    const r = svg.getBoundingClientRect();
    const sc = scaleOf();
    const ox = (r.width - vb.w * sc) / 2, oy = (r.height - vb.h * sc) / 2;
    const px = cx == null ? r.width / 2 : cx - r.left, py = cy == null ? r.height / 2 : cy - r.top;
    const gx = vb.x + (px - ox) / sc, gy = vb.y + (py - oy) / sc;
    const nw = Math.min(gw * 2.5, Math.max(gw / 14, vb.w * f));
    const realF = nw / vb.w;
    vb = { x: gx - (gx - vb.x) * realF, y: gy - (gy - vb.y) * realF, w: vb.w * realF, h: vb.h * realF };
    applyVB();
  }
  svg.addEventListener('wheel', e => { e.preventDefault(); zoom(e.deltaY > 0 ? 1.15 : 1 / 1.15, e.clientX, e.clientY); }, { passive: false });
  document.getElementById('gz-in').onclick = () => zoom(1 / 1.3);
  document.getElementById('gz-out').onclick = () => zoom(1.3);
  document.getElementById('gz-fit').onclick = () => { vb = { x: 0, y: 0, w: gw, h: gh }; applyVB(); clearFocus(); };

  let drag = null, moved = false, downNode = null;
  svg.addEventListener('pointerdown', e => {
    // setPointerCapture 会把后续 pointerup/click 重定向到 svg 本身，
    // 这里先记住按下的节点，click/dblclick 里用它兜底。
    downNode = e.target.closest ? e.target.closest('.gnode') : null;
    drag = { x: e.clientX, y: e.clientY }; moved = false;
    svg.classList.add('panning'); svg.setPointerCapture(e.pointerId);
  });
  svg.addEventListener('pointermove', e => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (Math.abs(dx) + Math.abs(dy) > 4) moved = true;
    const sc = scaleOf();
    vb.x -= dx / sc; vb.y -= dy / sc;
    drag = { x: e.clientX, y: e.clientY };
    applyVB();
  });
  const endDrag = () => { drag = null; svg.classList.remove('panning'); };
  svg.addEventListener('pointerup', endDrag);
  svg.addEventListener('pointercancel', endDrag);

  let picked = null;
  function clearFocus() {
    picked = null;
    svg.classList.remove('focused');
    svg.querySelectorAll('.on,.picked').forEach(el => el.classList.remove('on', 'picked'));
  }
  function focusNode(k) {
    clearFocus();
    picked = k;
    const onN = new Set([k]), onE = new Set();
    const walk = (start, dir) => {
      const q = [start];
      while (q.length) {
        const cur = q.pop();
        g.edges.forEach((e, i) => {
          const nxt = dir === 'down' ? (e.from === cur ? e.to : null) : (e.to === cur ? e.from : null);
          if (nxt && !onE.has(i + ':' + dir)) {
            onE.add(i + ':' + dir);
            if (!onN.has(nxt)) { onN.add(nxt); q.push(nxt); }
          }
        });
      }
    };
    walk(k, 'down'); walk(k, 'up');
    svg.classList.add('focused');
    svg.querySelectorAll('.gnode').forEach(el => {
      if (onN.has(el.getAttribute('data-key'))) el.classList.add('on');
    });
    svg.querySelectorAll('.eg').forEach(el => {
      const e = g.edges[+el.getAttribute('data-ei')];
      // 边点亮：两端节点都在链路上，且方向可达
      if (onN.has(e.from) && onN.has(e.to)) el.classList.add('on');
    });
    const root = svg.querySelector(`.gnode[data-key="${CSS.escape(k)}"]`);
    if (root) root.classList.add('picked');
  }
  svg.addEventListener('click', e => {
    if (moved) { moved = false; return; }
    const n = e.target.closest('.gnode') || downNode;
    if (!n) { clearFocus(); return; }
    const k = n.getAttribute('data-key');
    if (picked === k) clearFocus(); else focusNode(k);
  });
  svg.addEventListener('dblclick', e => {
    const n = e.target.closest('.gnode') || downNode;
    if (!n) return;
    const [t, id] = n.getAttribute('data-key').split(':');
    location.hash = t === 'machine' ? '#/machine/' + id : '#/item/' + id;
  });

  if (focusKey && nodeByKey[focusKey]) {
    focusNode(focusKey);
    const n = nodeByKey[focusKey];
    const zw = Math.min(gw, 1100);
    vb = { x: n.x - zw / 2, y: n.y - zw * (gh / gw) / 2, w: zw, h: zw * (gh / gw) };
    applyVB();
  }
  window.scrollTo(0, 0);
}

/* ------------------------------------------------ 机器 */

function machineCard(m) {
  return `<div class="ecard" data-href="#/machine/${m.id}">
    <div class="ehead">${machPic(m, 's56')}
      <div><div class="ename">${esc(m.name)}</div>
      <div class="esub"><span class="tag">${esc(m.groupName)}</span> <span class="tag w${m.firstLevel.world}">大关${WORLD_CN[m.firstLevel.world]}</span></div></div></div>
    ${recipeLine(m, 's16', false)}
    <div class="emeta">${price(m.price)}<span>·</span><span>增值 <b>${m.economics.addPerSec}</b>/s</span>${m.saw ? '<span class="tag">出木屑</span>' : ''}${m.batch ? '<span class="tag">整批</span>' : ''}</div>
  </div>`;
}

function rMachines() {
  document.title = '机器 · 锯鸣谷图鉴';
  const groups = [];
  W.machines.forEach(m => { if (!groups.some(g => g[0] === m.group)) groups.push([m.group, m.groupName]); });
  const st = state.machines;
  const list = W.machines.filter(m =>
    (st.group === 'all' || m.group === st.group) &&
    (st.world === 'all' || m.firstLevel.world === +st.world));
  app.innerHTML = `
  <div class="pagehead"><h1><span class="stamp">机器</span> 四十台家伙什</h1>
    <div class="sub">从环锯台到大业线——每台机器一份配方、一条精通路。点击卡片看细账。</div></div>
  <div class="filters"><span class="fl">产线</span>
    <button class="chip ${st.group === 'all' ? 'on' : ''}" data-g="all">全部</button>
    ${groups.map(([g, n]) => `<button class="chip ${st.group === g ? 'on' : ''}" data-g="${g}">${esc(n)}</button>`).join('')}
  </div>
  <div class="filters"><span class="fl">首现</span>
    <button class="chip ${st.world === 'all' ? 'on' : ''}" data-w="all">全部</button>
    ${[1, 2, 3].map(w => `<button class="chip ${st.world === String(w) ? 'on' : ''}" data-w="${w}">大关${WORLD_CN[w]}</button>`).join('')}
  </div>
  <div class="grid" id="mgrid">${list.map(machineCard).join('')}</div>
  ${list.length ? '' : '<div class="panel">这个筛选下没有机器。</div>'}`;
  app.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { st.group = b.getAttribute('data-g'); rMachines(); });
  app.querySelectorAll('[data-w]').forEach(b => b.onclick = () => { st.world = b.getAttribute('data-w'); rMachines(); });
}

function rMachine(id) {
  const m = machById[id];
  if (!m) { rMachines(); return; }
  document.title = `${m.name} · 机器 · 锯鸣谷图鉴`;
  const rv = rvByMach[id] || {};
  const ms = m.mastery;
  const capNote = (caps) => {
    const p = [];
    if (caps.in) p.push(`入缓 +${caps.in}`);
    if (caps.out) p.push(`出缓 +${caps.out}`);
    return p.length ? p.join(' / ') : '—';
  };
  const masteryRows = [1, 2, 3, 4, 5].map(lv => `<tr>
    <td class="num">Lv${lv}</td>
    <td class="num">${lv === 1 ? '—' : money(ms.costTo[lv]) + (lv === 5 ? ` + ${ms.resinAtLv5} 松脂` : '')}</td>
    <td class="num">×${ms.timeMultByLv[lv - 1]}</td>
    <td>${lv === 3 ? capNote(ms.capsLv3) : lv === 5 ? capNote(ms.capsLv5) : '—'}</td>
  </tr>`).join('');
  const up = W.systems.upgrades;
  const speedRows = [1, 2, 3, 4, 5].map(k => `<tr>
    <td class="num">Lv${k}→${k + 1}</td>
    <td class="num">${money(Math.round(0.3 * m.price * Math.pow(1.55, k - 1)))}</td>
    <td class="num">×${(Math.pow(0.88, k)).toFixed(3)}</td></tr>`).join('');
  const bufRows = [1, 2].map(k => `<tr>
    <td class="num">Lv${k}→${k + 1}</td>
    <td class="num">${money(Math.round(0.2 * m.price * Math.pow(2, k - 1)))}</td>
    <td class="num">出入各 +${k * 4}</td></tr>`).join('');
  const cardsHere = W.cards.filter(c => c.install === id);
  const anyCards = W.cards.filter(c => c.install === 'any');
  const ma = W.systems.machineAffixes;
  const lv = m.firstLevel;

  app.innerHTML = `
  <div class="dhead">
    <div class="backrow"><a href="#/machines">← 机器一览</a> · <a href="#/graph/${lv.world}/machine:${id}">在产线图中定位 🧭</a></div>
    ${machPic(m, 's128')}
    <div style="flex:1;min-width:240px">
      <h1>${esc(m.name)} <span class="tag">${esc(m.groupName)}</span>${m.saw ? '<span class="tag">出木屑</span>' : ''}${m.batch ? '<span class="tag gold">整批加工</span>' : ''}</h1>
      <div class="dmeta">
        <span>购价 ${price(m.price)}</span><span>占地 ${m.footprint[0]}×${m.footprint[1]}</span>
        <span>首现 ${lvLink(levelById[lv.id])}（${lv.via === 'prebuilt' ? '预建' : '可建'}）</span>
      </div>
    </div>
  </div>
  <div class="cols2">
    <div class="panel"><h3>🪚 配方与账面</h3>
      ${recipeLine(m, 's24', true)}
      <div class="kv" style="margin-top:12px">
        <div><span class="k">加工时间</span><b>${m.recipe.time}s</b></div>
        <div><span class="k">入/出缓冲</span><b>${m.inCap} / ${m.outCap}</b></div>
        <div><span class="k">进料价值</span><b>${money(m.economics.inValue)}</b></div>
        <div><span class="k">出货价值</span><b>${money(m.economics.outValue)}</b></div>
        <div><span class="k">单轮增值</span><b>${money(m.economics.valueAdd)}</b></div>
        <div><span class="k">增值效率</span><b>${m.economics.addPerSec}/s</b></div>
        ${rv.paybackSec != null ? `<div><span class="k">回本参考</span><b>${secs(rv.paybackSec)}</b></div>` : ''}
      </div>
    </div>
    <div class="panel"><h3>🎖️ 器械精通（步价 ${money(ms.step)}）</h3>
      <div class="tbwrap"><table class="tb">
        <tr><th>等级</th><th>升级花费</th><th>加工时间</th><th>缓冲加成</th></tr>${masteryRows}
      </table></div>
      <div class="note">${esc(W.systems.masteryRules.stepFormula)}；${esc(W.systems.masteryRules.capLimit)}</div>
    </div>
  </div>
  <div class="cols2" style="margin-top:14px">
    <div class="panel"><h3>⚡ 局内提速（上限 Lv${up.maxSpeedLv}）</h3>
      <div class="tbwrap"><table class="tb"><tr><th>升级</th><th>花费</th><th>累计加工时间</th></tr>${speedRows}</table></div>
      <div class="note">${esc(up.speedCost)}；${esc(up.speedMult)}</div>
    </div>
    <div class="panel"><h3>📦 局内扩缓（上限 Lv${up.maxBufLv}）</h3>
      <div class="tbwrap"><table class="tb"><tr><th>升级</th><th>花费</th><th>累计缓冲加成</th></tr>${bufRows}</table></div>
      <div class="note">${esc(up.bufCost)}；${esc(up.bufBonus)}</div>
    </div>
  </div>
  <div class="panel" style="margin-top:14px"><h3>🃏 可装卡牌</h3>
    ${cardsHere.length ? `<div class="needchips">${cardsHere.map(c =>
      `<a class="needchip" href="#/cards/c-${c.id}">${c.icon} ${esc(c.name)}</a>`).join('')}</div>` : '<span style="font-size:13px;color:var(--dim)">没有专属机装卡。</span>'}
    ${anyCards.length ? `<div class="note">另有 ${anyCards.length} 张「任意机台」卡可装本机：${anyCards.map(c =>
      `<a href="#/cards/c-${c.id}">${c.icon}${esc(c.name)}</a>`).join('、')}</div>` : ''}
  </div>
  <div class="panel" style="margin-top:14px"><h3>🎲 购机词缀（所有机器通用）</h3>
    <div class="tbwrap"><table class="tb"><tr><th>词缀</th><th>效果</th><th>权重</th><th>解锁</th></tr>
      <tr><td>无词缀</td><td>—</td><td class="num">${ma.noneWeight}</td><td>—</td></tr>
      ${ma.list.map(a => `<tr><td><b>${esc(a.name)}</b></td><td>${esc(a.desc)}</td><td class="num">${a.weight}</td><td>${a.unlock ? `<span class="tag gold">${esc(ringLabel(a.unlock))}</span>` : '—'}</td></tr>`).join('')}
    </table></div>
    <div class="note">重掷：${esc(ma.rerollCost)}。${esc(ma.note)}</div>
  </div>`;
  flashTo();
}

/* ------------------------------------------------ 物品 */

function rItems() {
  document.title = '物品 · 锯鸣谷图鉴';
  const tiers = [...new Set(W.items.map(i => i.tier))].sort((a, b) => a - b);
  app.innerHTML = `
  <div class="pagehead"><h1><span class="stamp">物品</span> 四十四样货</h1>
    <div class="sub">按价值梯度（Tier）分列。升级品（如彩绘椅）在图鉴里并入基础品计数。</div></div>
  ${tiers.map(t => {
    const list = W.items.filter(i => i.tier === t);
    return `${secHead('Tier ' + t, list.length + ' 种')}
    <div class="grid narrow">${list.map(i => `
      <a class="ecard" href="#/item/${i.id}">
        <div class="ehead">${itemPic(i.id, 's56')}<div>
          <div class="ename">${esc(i.name)}</div>
          <div class="esub">${price(i.price)}</div></div></div>
        <div class="emeta">
          ${i.producedBy.length ? `<span>产自 ${i.producedBy.length} 机</span>` : '<span class="tag w1">原料</span>'}
          ${i.usedBy.length ? `<span>用于 ${i.usedBy.length} 机</span>` : ''}
          ${i.aliasOf ? `<span class="tag gold">升级品</span>` : ''}
          ${i.neededBy.length ? `<span class="tag red">${i.neededBy.length} 关索要</span>` : ''}
        </div>
      </a>`).join('')}</div>`;
  }).join('')}`;
  flashTo();
}

function rItem(id) {
  const it = itemById[id];
  if (!it) { rItems(); return; }
  document.title = `${it.name} · 物品 · 锯鸣谷图鉴`;
  const aliasedBy = W.items.filter(x => x.aliasOf === id);
  const inWorlds = W.recipeGraph.filter(gr => gr.nodes.some(n => n.type === 'item' && n.id === id)).map(gr => gr.world);
  const prodRows = it.producedBy.map(mid => {
    const m = machById[mid];
    return `<tr><td>${machLink(mid, 's24')}</td><td>${recipeLine(m, 's16', true)}</td><td class="num">${m.economics.addPerSec}/s</td></tr>`;
  }).join('');
  const useRows = it.usedBy.map(mid => {
    const m = machById[mid];
    return `<tr><td>${machLink(mid, 's24')}</td><td>${recipeLine(m, 's16', true)}</td><td class="num">${m.recipe.time}s</td></tr>`;
  }).join('');
  const needRows = it.neededBy.map(n =>
    `<tr><td>${lvLink(levelById[n.id])}</td><td>${n.sources.map(s => `<span class="tag red">${esc(s)}</span>`).join(' ')}</td></tr>`).join('');

  app.innerHTML = `
  <div class="dhead">
    <div class="backrow"><a href="#/items">← 物品一览</a>${inWorlds.length ? ' · ' + inWorlds.map(w =>
      `<a href="#/graph/${w}/item:${id}">产线图·大关${WORLD_CN[w]} 🧭</a>`).join(' · ') : ''}</div>
    ${itemPic(id, 's128')}
    <div style="flex:1;min-width:240px">
      <h1>${esc(it.name)} <span class="tag">Tier ${it.tier}</span>${it.aliasOf ? `<span class="tag gold">升级品</span>` : ''}</h1>
      <div class="dmeta"><span>售价 ${price(it.price)}</span>
        ${it.aliasOf ? `<span>图鉴并入 ${itemLink(it.aliasOf)}</span>` : ''}
        ${aliasedBy.length ? `<span>升级款：${aliasedBy.map(a => itemLink(a.id)).join('、')}</span>` : ''}
      </div>
    </div>
  </div>
  <div class="cols2">
    <div class="panel"><h3>🏭 产自</h3>
      ${prodRows ? `<div class="tbwrap"><table class="tb"><tr><th>机器</th><th>配方</th><th>增值</th></tr>${prodRows}</table></div>`
        : '<span style="font-size:13px;color:var(--dim)">不由机器产出——伐木得来的原料。</span>'}
    </div>
    <div class="panel"><h3>🧰 用于</h3>
      ${useRows ? `<div class="tbwrap"><table class="tb"><tr><th>机器</th><th>配方</th><th>耗时</th></tr>${useRows}</table></div>`
        : '<span style="font-size:13px;color:var(--dim)">产线终点——直接售卖或交单。</span>'}
    </div>
  </div>
  <div class="panel" style="margin-top:14px"><h3>📜 哪些关卡索要它</h3>
    ${needRows ? `<div class="tbwrap"><table class="tb"><tr><th>关卡</th><th>需求来源</th></tr>${needRows}</table></div>`
      : '<span style="font-size:13px;color:var(--dim)">没有关卡的里程碑或 boss 单点名要它。</span>'}
  </div>`;
  flashTo();
}

/* ------------------------------------------------ 卡牌 */

function rCards(anchor) {
  document.title = '卡牌 · 锯鸣谷图鉴';
  if (anchor) state.cards = { rarity: 'all', vein: 'all' };
  const st = state.cards;
  const veins = W.veins;
  const list = W.cards.filter(c =>
    (st.rarity === 'all' || c.rarity === st.rarity) &&
    (st.vein === 'all' || (st.vein === 'none' ? !c.vein : c.vein === st.vein)));
  const installText = c => c.install == null ? '🌍 全局生效'
    : c.install === 'any' ? '🔧 装置：任意机台'
    : `🔧 装置：${machLink(c.install)}`;
  app.innerHTML = `
  <div class="pagehead"><h1><span class="stamp">卡牌</span> 三十张秘卷</h1>
    <div class="sub">补给站抽三选一。集齐同脉 2 张成小成、4 张成大成；金匠可把卡重篆成二阶。</div></div>
  ${secHead('四脉', null)}
  <div class="veinrow">${veins.map(v => `
    <div class="ecard veincard" style="border-color:${v.color}">
      <div class="ehead"><span class="gicon" style="font-size:22px;width:40px;height:40px;border-color:${v.color}">${v.icon}</span>
        <div><div class="ename" style="color:${v.color}">${esc(v.name)}</div><div class="esub">${v.cardCount} 张 · 集 ${v.minorNeed}/${v.majorNeed} 张成</div></div></div>
      <div class="vc-min"><b style="color:${v.color}">小成</b>${esc(v.minor)}</div>
      <div class="vc-maj"><b style="color:${v.color}">大成</b>${esc(v.major)}</div>
    </div>`).join('')}</div>
  <div class="filters"><span class="fl">稀有</span>
    <button class="chip ${st.rarity === 'all' ? 'on' : ''}" data-r="all">全部</button>
    ${W.systems.rarity.map(r => `<button class="chip ${st.rarity === r.id ? 'on' : ''}" data-r="${r.id}"><span class="dot" style="background:${r.color}"></span>${esc(r.name)}</button>`).join('')}
  </div>
  <div class="filters"><span class="fl">脉络</span>
    <button class="chip ${st.vein === 'all' ? 'on' : ''}" data-v="all">全部</button>
    ${veins.map(v => `<button class="chip ${st.vein === v.id ? 'on' : ''}" data-v="${v.id}">${v.icon}${esc(v.name)}</button>`).join('')}
    <button class="chip ${st.vein === 'none' ? 'on' : ''}" data-v="none">无脉</button>
  </div>
  <div class="grid wide">${list.map(c => `
    <div class="gcard ${c.curse ? 'curse' : ''}" id="c-${c.id}" style="--rc:${c.rarityColor}">
      <div class="ghead"><span class="gicon">${c.icon}</span>
        <div><div class="gname">${esc(c.name)}</div>
        <div class="gtags"><span class="rar-tag">${esc(c.rarityName)}</span>
          ${c.vein ? `<span class="vein-chip" style="color:${(veins.find(v => v.id === c.vein) || {}).color}">${(veins.find(v => v.id === c.vein) || {}).icon}${esc(c.veinName)}</span>` : ''}
          ${c.unlock ? `<span class="tag gold">年轮 ${esc(c.unlock.replace('ring', ''))} 环入池</span>` : ''}
          ${c.wildOnly ? '<span class="tag w2">山野限定</span>' : ''}
          ${c.badge ? '<span class="tag">徽记</span>' : ''}
          ${c.inscribeBanned ? '<span class="tag red">禁篆</span>' : ''}
        </div></div></div>
      <div class="ginstall">${installText(c)}</div>
      <div class="gdesc">${esc(c.desc)}</div>
      ${c.inscribeDesc ? `<div class="inscribe"><span class="tt">✦ 重篆二阶</span>${esc(c.inscribeDesc)}</div>` : ''}
    </div>`).join('')}
  </div>
  ${list.length ? '' : '<div class="panel">这个筛选下没有卡。</div>'}`;
  app.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { st.rarity = b.getAttribute('data-r'); rCards(); });
  app.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { st.vein = b.getAttribute('data-v'); rCards(); });
  flashTo(anchor);
}

/* ------------------------------------------------ 工人与来客 */

function rWorkers(anchor) {
  document.title = '工人与来客 · 锯鸣谷图鉴';
  const statDefs = [
    ['speed', '移速', v => v], ['chase', '追赶移速', v => v],
    ['pick', '取放', v => v + 's'], ['carry', '载量', v => v],
    ['dropBulk', '整卸系数', v => '×' + v], ['tend', '育林', v => v + 's'],
  ];
  const hireCurve = w => {
    const cells = [];
    for (let n = 0; n < 6; n++) cells.push(`<td class="num">${money(Math.round(w.base * Math.pow(w.idx, n)))}</td>`);
    return `<div class="tbwrap"><table class="tb"><tr><th>第1名</th><th>第2</th><th>第3</th><th>第4</th><th>第5</th><th>第6</th></tr><tr>${cells.join('')}</tr></table></div>`;
  };
  const v = W.systems.visitors;
  const premiumText = p => `T0–2 ×${p[0]} / T3 ×${p[3]} / T4+ ×${p[4]}`;

  app.innerHTML = `
  <div class="pagehead"><h1><span class="stamp">工人与来客</span> 谷里的人气</h1>
    <div class="sub">十一个工种撑起产线，卡车木排跑运输，谷口还有一拨拨来客送钱上门。</div></div>

  ${secHead('工种', '11 种', 'sec-workers')}
  <div class="grid wide">${W.workers.map(w => {
    const ct = CAT_TAG[w.cat] || ['', w.catName];
    return `<div class="ecard" id="w-${w.id}">
      <div class="ehead">${pic('worker', w.id, w.name, 's56')}
        <div><div class="ename">${w.icon} ${esc(w.name)}</div>
        <div class="esub"><span class="tag ${ct[0]}">${esc(w.catName)}</span> <span class="tag w${w.firstLevel.world}">首现 ${WORLD_CN[w.firstLevel.world]}-${w.firstLevel.stage}</span></div></div></div>
      <div class="esub">${esc(w.desc)}</div>
      <div class="statline">${statDefs.filter(([k]) => w[k] != null).map(([k, l, f]) => `<span>${l} <b>${f(w[k])}</b></span>`).join('')}
        <span>底价 <b>${money(w.base)}</b></span><span>涨价指数 <b>×${w.idx}</b></span></div>
      <div style="font-size:11.5px;color:var(--dim);margin-top:2px">雇佣价（同工种越雇越贵）：</div>
      ${hireCurve(w)}
      <details class="fold"><summary>可雇关卡 ${w.hiresByLevel.length} 关</summary>
        <div class="tbwrap"><table class="tb"><tr><th>关卡</th><th>上限</th></tr>
        ${w.hiresByLevel.map(hh => `<tr><td>${lvLink(levelById[hh.id])}</td><td class="num">${hh.max}</td></tr>`).join('')}
        </table></div></details>
    </div>`;
  }).join('')}</div>

  ${secHead('载具', '2 台', 'sec-vehicles')}
  <div class="grid wide">
    <div class="ecard" id="v-truck">
      <div class="ehead">${pic('vehicle', 'truck', W.vehicles.truck.name, 's72')}
        <div><div class="ename">🚚 ${esc(W.vehicles.truck.name)}</div>
        <div class="esub">首现 ${lvLink(levelById[W.vehicles.truck.firstLevel.id])}</div></div></div>
      <div class="statline"><span>载量 <b>${W.vehicles.truck.capacity}</b></span><span>车速 <b>${W.vehicles.truck.speed}</b></span><span>装载 <b>${W.vehicles.truck.loadTime}s/根</b></span></div>
      <ul style="font-size:12.5px;color:#63431d;padding-left:18px">${W.vehicles.truck.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>
    </div>
    <div class="ecard" id="v-raft">
      <div class="ehead">${pic('vehicle', 'raft', W.vehicles.raft.name, 's72')}
        <div><div class="ename">🛶 ${esc(W.vehicles.raft.name)}</div>
        <div class="esub">出现：${W.vehicles.raft.levels.map(l => lvLink(levelById[l.id])).join(' / ')}</div></div></div>
      <div class="statline"><span>载量 <b>${W.vehicles.raft.capacity}</b></span><span>速度 <b>${W.vehicles.raft.speed}</b></span><span>装载 <b>${W.vehicles.raft.loadTime}s/根</b></span></div>
      <ul style="font-size:12.5px;color:#63431d;padding-left:18px">${W.vehicles.raft.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>
    </div>
  </div>

  ${secHead('谷口来客', null, 'sec-visitors')}
  <div class="panel"><h3>🔔 到访规律</h3>
    <div class="kv">
      <div><span class="k">间隔</span><b>${v.spawn.base} + 随机 ${v.spawn.rand}s</b></div>
      <div><span class="k">前 ${v.spawn.earlyUpTo} 位提前</span><b>×${v.spawn.earlyMult}</b></div>
      <div><span class="k">构成</span><b>货郎 ${v.kinds.peddler * 100}% · 稀客 ${v.kinds.rare * 100}% · 奇客 ${v.kinds.goldenShare * 100}%</b></div>
      <div><span class="k">摊位停留</span><b>${v.limit.pick}s（大雾 +${v.limit.fogBonus}s）</b></div>
      <div><span class="k">连客小费</span><b>${v.spawn.chainWindow}s 内第 ${v.spawn.chainNeed} 位起 ×${v.spawn.chainTip}</b></div>
    </div>
    <div class="note">${esc(v.note)}</div>
  </div>
  <div class="grid wide" style="margin-top:14px">
    <div class="ecard" id="v-peddler">
      <div class="ehead">${pic('visitor', 'peddler', '走货郎', 's72')}
        <div><div class="ename">🧳 走货郎</div><div class="esub">最常见的散客，收 ${v.peddler.nMin}–${v.peddler.nMax} 件货</div></div></div>
      <div class="tbwrap"><table class="tb"><tr><th>关段</th><th>心仪货值</th></tr>
        ${v.peddler.valueBands.map(b => `<tr><td>≤ 第 ${b.upTo} 关</td><td class="num">$${b.lo} – $${b.hi}</td></tr>`).join('')}</table></div>
      <div class="statline"><span>溢价 <b>${premiumText(v.peddler.premium)}</b></span><span>停留 <b>${v.peddler.limitBase}+${v.peddler.limitPerItem}s/件</b></span></div>
    </div>
    <div class="ecard" id="v-ranger">
      <div class="ehead">${pic('visitor', 'rare', v.rare.ranger.name, 's72')}
        <div><div class="ename">${v.rare.ranger.icon} ${esc(v.rare.ranger.name)}</div><div class="esub">稀客</div></div></div>
      <div class="esub" style="font-style:italic">“${esc(v.rare.ranger.line)}”</div>
      <div class="statline"><span>拆一份诅咒契约 <b>${money(v.rare.ranger.removeCost)}</b></span><span>身上干净则慰问 <b>${money(v.rare.ranger.consolation)}</b></span></div>
    </div>
    <div class="ecard" id="v-gambler">
      <div class="ehead">${pic('visitor', 'rare', v.rare.gambler.name, 's72')}
        <div><div class="ename">${v.rare.gambler.icon} ${esc(v.rare.gambler.name)}</div><div class="esub">稀客</div></div></div>
      <div class="esub" style="font-style:italic">“${esc(v.rare.gambler.line)}”</div>
      <div class="statline"><span>赌注 <b>${money(v.rare.gambler.bet)}</b></span><span>赢拿 <b>${v.rare.gambler.winN} 件</b></span><span>输赔 <b>${v.rare.gambler.loseN} 件</b></span></div>
    </div>
    <div class="ecard" id="v-lampman">
      <div class="ehead">${pic('visitor', 'rare', v.rare.lampman.name, 's72')}
        <div><div class="ename">${v.rare.lampman.icon} ${esc(v.rare.lampman.name)}</div><div class="esub">稀客</div></div></div>
      <div class="esub" style="font-style:italic">“${esc(v.rare.lampman.line)}”</div>
      <div class="statline"><span>借灯 <b>${v.rare.lampman.dur}s</b></span><span>期间 <b>×${v.rare.lampman.up}</b></span><span>到期回落 <b>×${v.rare.lampman.down}</b></span></div>
    </div>
    <div class="ecard" id="v-golden">
      <div class="ehead">${pic('visitor', 'golden', v.golden.name, 's72')}
        <div><div class="ename">${v.golden.icon} ${esc(v.golden.name)}</div><div class="esub">金饰客 · 每局限量</div></div></div>
      <div class="esub" style="font-style:italic">“${esc(v.golden.line)}”</div>
      <div class="statline"><span>原木生意 <b>${v.golden.logN} 根 → ${money(v.golden.logCost)}</b></span><span>无卡兜底 <b>${money(v.golden.cardFallback)}</b></span></div>
    </div>
    <div class="ecard" id="v-hawker">
      <div class="ehead"><span class="gicon" style="font-size:34px;width:76px;height:76px;border-color:var(--line-soft)">${v.hawker.icon}</span>
        <div><div class="ename">${v.hawker.icon} ${esc(v.hawker.name)}</div><div class="esub">跨关生意，一局三顾</div></div></div>
      <div class="esub" style="font-style:italic">“${esc(v.hawker.line)}”</div>
      <div class="tbwrap"><table class="tb"><tr><th>到访</th><th>进货价</th></tr>
        ${v.hawker.stages.map(s => `<tr><td>第 ${s.at} 关</td><td class="num">${money(s.cost)}</td></tr>`).join('')}</table></div>
      <div class="statline"><span>货值 <b>×${v.hawker.goodsMult}</b>（T${v.hawker.midTiers[0]}–${v.hawker.midTiers[1]} 货，至多 ${v.hawker.goodsMaxN} 件）</span><span>三单全成尾金 <b>${money(v.hawker.bonusGold)}</b></span></div>
    </div>
  </div>`;
  flashTo(anchor);
}

/* ------------------------------------------------ 山野图鉴 */

function rWild(anchor) {
  document.title = '山野图鉴 · 锯鸣谷图鉴';
  const ws = W.wildlifeSystem;
  const CLS = { thief: ['cls-thief', '偷'], blocker: ['cls-blocker', '挡'], harasser: ['cls-harasser', '骚'] };
  const beastStats = b => {
    const rows = [];
    if (b.gate != null) rows.push(`目标堆存 ≥<b>${b.gate}</b> 才动手`);
    if (b.grab != null) rows.push(`一次叼走 <b>${b.grab}</b> 根（${b.grabTime}s 得手）`);
    if (b.inSpeed != null) rows.push(`潜入 <b>${b.inSpeed}</b> / 逃离 <b>${b.fleeSpeed}</b>`);
    if (b.r != null) rows.push(`影响半径 <b>${b.r}</b>`);
    if (b.mult != null) rows.push(`范围内工作 <b>×${b.mult}</b>`);
    if (b.stay != null) rows.push(`赖着 <b>${b.stay}s</b>`);
    if (b.targets != null) rows.push(`纠缠对象 <b>${esc(Array.isArray(b.targets) ? b.targets.map(t => (workerById[t] || { name: t }).name).join('/') : b.targets)}</b>`);
    if (b.moveMult != null) rows.push(`拖慢移速 <b>×${b.moveMult}</b>`);
    if (b.workMult != null) rows.push(`拖慢干活 <b>×${b.workMult}</b>`);
    if (b.dur != null) rows.push(`纠缠 <b>${b.dur}s</b>`);
    if (b.tapDrop) rows.push(`每次点按掉 <b>${b.tapDrop} 根</b>叼走的原木`);
    if (b.drop && typeof b.drop === 'object') {
      const { chance, ...loot } = b.drop;
      const parts = Object.entries(loot).map(([k, q]) => `${esc(itemName(k))}×${q}`).join('、');
      rows.push(`驱赶掉落 <b>${chance != null ? Math.round(chance * 100) + '% 概率 ' : ''}${parts}</b>`);
    } else if (b.drop) rows.push(`驱赶掉落 <b>${esc(String(b.drop))}</b>`);
    if (b.extraLog) rows.push(`额外掉原木 <b>${b.extraLog}</b>`);
    if (b.fogWeight != null) rows.push(`大雾出没权重 <b>×${b.fogWeight}</b>`);
    if (b.calmAfter != null) rows.push(`安抚后消停 <b>${b.calmAfter}s</b>`);
    if (b.roadSleeper) rows.push('<b>专挑路中间卧倒</b>');
    return rows.map(r => `<span>${r}</span>`).join('');
  };

  app.innerHTML = `
  <div class="pagehead"><h1><span class="stamp">山野图鉴</span> 林子里的邻居</h1>
    <div class="sub">九种野怪、十种活树、二十四样地景——出了谷地，林子就不再客气了。</div></div>

  ${secHead('野怪', '9 种', 'sec-beasts')}
  <div class="grid wide">${W.beasts.map(b => {
    const cls = CLS[b.cls] || ['', b.clsName];
    return `<div class="ecard" id="b-${b.id}">
      <div class="ehead">${pic('beast', b.id, b.name, 's72')}
        <div><div class="ename"><span class="cls-badge ${cls[0]}" ${tipAttr(`<div class="tt">${esc(b.clsName)}类</div><div class="td">${esc(b.clsDesc)}</div>`)}>${cls[1]}</span> ${esc(b.name)}</div>
        <div class="esub"><span class="tag w${b.biome === 'valley' ? 1 : b.biome === 'darkfir' ? 2 : 3}">${esc(b.biomeName)}</span>
        ${b.deployed === false ? '<span class="tag">预留 · 谷地未投放</span>' : ''}</div></div></div>
      <div class="esub">${esc(b.counter)}</div>
      <div class="statline">${beastStats(b)}</div>
      <div class="emeta"><span>驱赶点按 <b>×${b.taps}</b></span><span>·</span><span class="price">${num(b.bounty)}</span><span>赏钱</span></div>
    </div>`;
  }).join('')}</div>

  <div class="panel" style="margin-top:14px"><h3>🌲 出没规律</h3>
    <div class="kv" style="margin-bottom:10px">
      <div><span class="k">类型权重</span><b>偷 ${ws.weights.thief} · 挡 ${ws.weights.blocker} · 骚 ${ws.weights.harasser}</b></div>
      <div><span class="k">减速钳制</span><b>×${ws.slowClamp[0]} – ×${ws.slowClamp[1]}</b></div>
    </div>
    <div class="tbwrap"><table class="tb">
      <tr><th>大关</th><th>关段</th><th>首刷 (s)</th><th>间隔 (s)</th><th>同屏上限</th><th>失窃上限</th></tr>
      ${ws.freq.map(f => `<tr><td><span class="tag w${f.world}">大关${WORLD_CN[f.world]}</span></td>
        <td>第 ${f.from}–${f.to} 关</td><td class="num">${f.first[0]} + 随机 ${f.first[1]}</td>
        <td class="num">${f.gap[0]} + 随机 ${f.gap[1]}</td><td class="num">${f.cap}</td><td class="num">${f.stolenMax}</td></tr>`).join('')}
    </table></div>
    <div class="note">刷怪门槛：${esc(ws.spawnGate)}</div>
    <div class="note">损失红线：${esc(ws.lossRedline)}</div>
  </div>

  ${secHead('树种', '10 + 4 预留', 'sec-trees')}
  <div class="panel"><div class="tbwrap"><table class="tb">
    <tr><th>树</th><th>砍伐</th><th>出材</th><th>重生</th><th>加成</th><th>首现</th><th>点树一句</th></tr>
    ${W.trees.live.map(t => `<tr id="t-${t.id}">
      <td style="white-space:nowrap">${pic('tree', t.id, t.name, 's36')} <b>${esc(t.name)}</b></td>
      <td class="num">${(4.8 * t.chopMult).toFixed(1)}s <span style="color:var(--dim)">(×${t.chopMult})</span></td>
      <td class="num">${t.logs} 根</td>
      <td class="num">${t.regrowMult == null ? '不重生' : (20 * t.regrowMult).toFixed(0) + 's'}</td>
      <td>${t.bonus ? Object.entries(t.bonus).map(([k, q]) => `+${q} ${esc(itemName(k))}`).join('、') : '—'}</td>
      <td>${t.firstLevel ? lvLink(levelById[t.firstLevel.id]) : '—'}</td>
      <td style="font-size:12px;color:var(--dim)">${esc(t.tip || '')}</td></tr>`).join('')}
  </table></div>
  <div class="note">${esc(W.trees.baseline)}</div>
  <details class="fold"><summary>W4+ 预留树种（暂用松树造型）</summary>
    <div class="tbwrap"><table class="tb"><tr><th>树</th><th>砍伐</th><th>出材</th><th>重生</th></tr>
    ${W.trees.reserved.map(t => `<tr id="t-${t.id}"><td><b>${esc(t.name)}</b></td>
      <td class="num">×${t.chopMult}</td><td class="num">${t.logs} 根</td>
      <td class="num">${t.regrowMult == null ? '不重生' : '×' + t.regrowMult}</td></tr>`).join('')}
    </table></div></details>
  </div>

  ${secHead('地形装饰', '24 样', 'sec-decor')}
  ${[1, 2, 3].map(w => {
    const b = WORLD_META[w];
    const list = W.decor.filter(d => d.biomes.includes(b.id));
    return `<h2 class="sec" style="font-size:15px"><span class="tag w${w}" style="font-size:13px">${esc(b.name)}</span><span class="cnt">${list.length} 样</span></h2>
    <div class="grid narrow">${list.map(d => `
      <div class="ecard" id="d-${b.id}-${d.id}">
        <div class="ehead">${pic('decor', d.id, d.name, 's56')}
        <div><div class="ename" style="font-size:14px">${esc(d.name)}</div>
        <div class="esub">${d.biomes.length > 1 ? '双生态通用' : '&nbsp;'}</div></div></div>
      </div>`).join('')}</div>`;
  }).join('')}`;
  flashTo(anchor);
}

/* ------------------------------------------------ 关卡 */

function rLevels(worldArg) {
  const world = [1, 2, 3].includes(+worldArg) ? +worldArg : 1;
  document.title = `关卡 · 大关${WORLD_CN[world]} · 锯鸣谷图鉴`;
  const list = W.levels.filter(l => l.world === world);
  const b = WORLD_META[world];
  app.innerHTML = `
  <div class="pagehead"><h1><span class="stamp">关卡</span> 大关${WORLD_CN[world]} · ${esc(b.name)}</h1>
    <div class="sub">${esc(b.theme)}。每关两道里程碑、一张大单，胆子大的还能签风险合同 B。</div></div>
  <div class="filters">${[1, 2, 3].map(w =>
    `<a class="chip ${w === world ? 'on' : ''}" href="#/levels/${w}">大关${WORLD_CN[w]} · ${esc(WORLD_META[w].name)}</a>`).join('')}
  </div>
  <div class="grid wide">${list.map(l => {
    const msSum = l.milestones.reduce((s, m) => s + m.reward, 0);
    return `<div class="ecard lvcard" data-href="#/level/${l.id}">
      <div class="ehead"><span class="lvnum" style="background:${WORLD_COLOR[world]}">${l.stage}</span>
        <div><div class="ename">${esc(l.name)}</div>
        <div class="esub"><span class="tag">${esc(biomeName[l.biome] || l.biome)}</span>${l.wild ? '<span class="tag w2">🐾 野怪</span>' : ''}</div></div></div>
      <div class="lvintro">${esc(l.intro)}</div>
      <div class="lvrows">
        <div><span class="k">开局</span>${money(l.startMoney)} · 树 ${l.trees.total} 棵 · 机位 ${l.slots}</div>
        <div><span class="k">里程碑</span>${l.milestones.length} 道 · 合计 ${money(msSum)}</div>
        <div><span class="k">大单</span>${esc(l.boss.name)} · <span class="price">${num(l.boss.reward)}</span></div>
        <div><span class="k">风险B</span>${esc(l.boss.riskB && l.boss.riskB.name || '—')}</div>
        <div><span class="k">词缀</span>${esc(l.affix.text)}</div>
      </div>
    </div>`;
  }).join('')}</div>`;
  flashTo();
}

function rLevel(idArg) {
  const l = levelById[+idArg];
  if (!l) { rLevels(); return; }
  document.title = `${l.name} · 关卡 · 锯鸣谷图鉴`;
  const idx = W.levels.indexOf(l);
  const prev = W.levels[idx - 1], next = W.levels[idx + 1];
  const boss = l.boss;
  const treeChips = Object.entries(l.trees.byKind).map(([k, n]) => {
    const t = treeById[k] || { name: k };
    return `<a class="needchip" href="#/wild/t-${k}">${pic('tree', k, t.name, 's16')}${esc(t.name)}<span class="q">×${n}</span></a>`;
  }).join('');
  const unitChips = Object.entries(l.units || {}).map(([k, n]) =>
    `<a class="needchip" href="#/workers/w-${k}">${pic('worker', k, (workerById[k] || {}).name, 's16')}${esc((workerById[k] || { name: k }).name)}<span class="q">×${n}</span></a>`).join('');
  const hireRows = Object.entries(l.hires || {}).map(([k, h]) =>
    `<tr><td>${workerLink(k)}</td><td class="num">${money(h.base)}</td><td class="num">${h.max}</td></tr>`).join('');
  const bossBody = boss.waves
    ? boss.waves.map((wv, i) => `<div class="mstone"><span class="mi">第${['一', '二', '三'][i]}潮</span>${needChips(wv.demand)}<span class="tag">限时 ${wv.time}s</span></div>`).join('')
    : boss.demandValue != null
      ? `<div class="mstone"><span class="mi">总额单</span><span>交付总值 ≥ <b class="price">${num(boss.demandValue)}</b></span><span class="tag">限时 ${boss.time}s</span></div>`
      : `<div class="mstone"><span class="mi">交付</span>${needChips(boss.demand)}<span class="tag">限时 ${boss.time}s</span></div>`;
  const rb = boss.riskB;

  app.innerHTML = `
  <div class="dhead">
    <div class="backrow">
      ${prev ? `<a href="#/level/${prev.id}">← ${esc(prev.name)}</a> · ` : ''}
      <a href="#/levels/${l.world}">大关${WORLD_CN[l.world]}一览</a>
      ${next ? ` · <a href="#/level/${next.id}">${esc(next.name)} →</a>` : ''}
    </div>
    <span class="lvnum" style="background:${WORLD_COLOR[l.world]};width:56px;height:56px;font-size:26px;border-radius:14px">${l.stage}</span>
    <div style="flex:1;min-width:240px">
      <h1>${esc(l.name)} ${worldTag(l.world)}<span class="tag">${esc(biomeName[l.biome] || l.biome)}</span>${l.wild ? '<span class="tag w2">🐾 野怪出没</span>' : ''}</h1>
      <div class="dmeta" style="font-style:italic">${esc(l.intro)}</div>
    </div>
  </div>

  <div class="cols2">
    <div class="panel"><h3>🏕️ 开局盘面</h3>
      <div class="kv">
        <div><span class="k">开局资金</span><b class="price">${num(l.startMoney)}</b></div>
        <div><span class="k">机位</span><b>${l.slots}</b></div>
        <div><span class="k">集材堆</span><b>${l.collections.join(' / ')}</b></div>
        <div><span class="k">货栈</span><b>${l.storeCap == null ? '与集材点同址' : l.storeCap}</b></div>
      </div>
      <div style="margin-top:10px;font-size:12.5px"><span class="k" style="color:var(--dim)">初始伙计</span></div>
      <div class="needchips" style="margin-top:4px">${unitChips || '<span class="tag">—</span>'}</div>
      <div style="margin-top:10px;font-size:12.5px"><span class="k" style="color:var(--dim)">林子（共 ${l.trees.total} 棵）</span></div>
      <div class="needchips" style="margin-top:4px">${treeChips}</div>
    </div>
    <div class="panel"><h3>🚚 运输</h3>
      ${l.truck ? `<div class="kv">
        <div><span class="k">卡车载量</span><b>${l.truck.capacity}</b></div>
        <div><span class="k">装载</span><b>${l.truck.loadTime}s/根</b></div>
        ${l.truck.dual ? '<div><span class="tag gold">双车道班</span></div>' : ''}
        ${l.truck.raft ? '<div><span class="tag w2">🛶 浮渠木排</span></div>' : ''}
      </div>` : '<span style="font-size:13px;color:var(--dim)">本关没有卡车——原木全靠人力背回。</span>'}
      <h3 style="margin-top:16px">🏗️ 预建机器</h3>
      <div class="needchips">${l.prebuilt.map(p =>
        `<a class="needchip" href="#/machine/${p.type}">${machById[p.type] ? machPic(machById[p.type], 's16') : ''}${esc(p.name)}${p.affix ? `<span class="tag gold">${esc(AFFIX_NAME[p.affix] || p.affix)}</span>` : ''}</a>`).join('')}</div>
      <h3 style="margin-top:16px">🔨 可建（${l.buildable.length} 种）</h3>
      <div class="needchips">${l.buildable.map(t =>
        machById[t] ? `<a class="needchip" href="#/machine/${t}">${machPic(machById[t], 's16')}${esc(machById[t].name)}</a>` : esc(t)).join('')}</div>
    </div>
  </div>

  <div class="cols2" style="margin-top:14px">
    <div class="panel"><h3>🎯 里程碑</h3>
      ${l.milestones.map((m, i) => `<div class="mstone"><span class="mi">里程碑${i + 1}</span>${needChips(m.need)}<span class="price" style="margin-left:auto">${num(m.reward)}</span></div>`).join('')}
      <h3 style="margin-top:16px">🧾 雇佣行情</h3>
      ${hireRows ? `<div class="tbwrap"><table class="tb"><tr><th>工种</th><th>底价</th><th>上限</th></tr>${hireRows}</table></div>` : '—'}
    </div>
    <div class="bosspanel"><h3>👑 ${esc(boss.name)}</h3>
      <div class="kv" style="margin-bottom:8px">
        <div><span class="k">预告</span><b>${boss.announceDelay}s</b></div>
        <div><span class="k">备货窗口</span><b>${boss.prep}s</b></div>
        <div><span class="k">报酬</span><b class="price">${num(boss.reward)}</b></div>
      </div>
      ${bossBody}
      ${boss.surge ? `<div class="note">⚓ 加单：倒计时剩 <b>${boss.surge.at}s</b> 时第二班货船进港，追加 <b>${Object.entries(boss.surge.add || {}).map(([k, q]) => `${esc(itemName(k))}×${q}`).join('、')}</b>，按时交付额外 <b class="price">+$${boss.surge.bonus}</b></div>` : ''}
      ${rb ? `<div class="riskbox"><div class="rname">⚖️ 风险合同 B · ${esc(rb.name)}${rb.noRetry ? ' <span class="tag red">失败不可重试</span>' : ''}</div>
        <div>${esc(rb.desc || '')}</div></div>` : ''}
    </div>
  </div>

  <div class="panel" style="margin-top:14px"><h3>🎲 本关词缀</h3>
    <span style="font-size:13.5px"><b>${esc(l.affix.text)}</b></span>
    <span style="font-size:12.5px;color:var(--dim)"> —— 词缀池见 <a href="#/systems/sys-affix">系统·林场词缀</a>${l.wild ? '；野怪档位见 <a href="#/wild/sec-beasts">山野图鉴</a>' : ''}</span>
  </div>`;
  flashTo();
}

/* ------------------------------------------------ 系统 */

function rSystems(anchor) {
  document.title = '系统 · 锯鸣谷图鉴';
  const S = W.systems;
  const secs2 = [
    ['sys-rings', '年轮'], ['sys-seals', '佩印'], ['sys-ach', '考较'], ['sys-daily', '每日规矩'],
    ['sys-affix', '词缀'], ['sys-bag', '行囊'], ['sys-ledger', '账房养成'], ['sys-economy', '经济'],
  ];
  const tiersMeta = {}; S.achievements.tiers.forEach(t => tiersMeta[t.id] = t);
  const tierOrder = [];
  S.achievements.list.forEach(a => { if (!tierOrder.includes(a.tier)) tierOrder.push(a.tier); });
  const ul = S.unlocks;
  const diffLabel = { workerCap: '伙计上限', masteryCap: '精通上限', loadoutSlots: '出战栏', stockCap: '道具库存' };
  const eco = S.economy;
  const inc = eco.income;

  const tlSteps = ul.byLevel.map((b, i) => {
    const prevB = ul.byLevel[i - 1];
    const diffs = prevB ? Object.keys(diffLabel).filter(k => b[k] !== prevB[k])
      .map(k => `${diffLabel[k]} ${prevB[k]}→${b[k]}`) : [];
    const cap = ul.captions[String(b.level)];
    if (!cap && !diffs.length && b.level !== 1) return '';
    return `<div class="tl-step ${ul.milestoneLevels.includes(b.level) ? 'milestone' : ''}">
      <span class="lv">Lv${b.level}</span>${cap ? `<span class="cap">${esc(cap)}</span>` : b.level === 1 ? '<span class="cap">开张</span>' : ''}
      ${diffs.length ? `<span class="diff">${diffs.join(' · ')}</span>` : ''}</div>`;
  }).join('');

  app.innerHTML = `
  <div class="pagehead"><h1><span class="stamp">系统</span> 局外的大账</h1>
    <div class="sub">年轮定难度、佩印立规矩、考较记功名、账房攒家底——每一局都为下一局铺路。</div></div>
  <div class="subnav">${secs2.map(([id, n]) => `<a class="chip" href="#/systems/${id}">${n}</a>`).join('')}</div>

  ${secHead('年轮 · 线性难度环', '8 环', 'sys-rings')}
  <div class="panel"><div class="ringline">
    ${S.rings.map(r => `<div class="ringstep" data-n="${r.ring}" id="ring-${r.ring}">
      <span class="rn">${esc(r.name)}</span>
      ${r.unlock ? `<span class="tag gold">${esc(r.unlock)}</span>` : ''}
      <div class="rd">${esc(r.desc)}</div>
    </div>`).join('')}
  </div><div class="note">${esc(S.ringsNote)}</div></div>

  ${secHead('佩印 · 约束换收益', '6 枚', 'sys-seals')}
  <div class="grid">${S.seals.map(s => `
    <div class="ecard sealcard" id="seal-${s.id}">
      <div class="ehead"><span class="gicon" style="font-size:24px;border-color:var(--line-soft)">${s.icon}</span>
        <div><div class="ename">${esc(s.name)}</div>
        ${s.conflict ? `<div class="conflict"><span class="tag red" ${tipAttr(`<div class="td">${esc(s.conflict.why)}</div>`)}>⚔ 与年轮环 ${s.conflict.ring} 互斥</span></div>` : '<div class="esub">与全部年轮兼容</div>'}</div></div>
      <div class="constraint">🔒 ${esc(s.constraint)}</div>
      <div class="bonus">🎁 ${esc(s.bonus)}</div>
    </div>`).join('')}</div>

  ${secHead('考较 · 成就', S.achievements.list.length + ' 项', 'sys-ach')}
  ${tierOrder.map(tid => {
    const list = S.achievements.list.filter(a => a.tier === tid);
    const tm = tiersMeta[tid];
    return `<h2 class="sec" style="font-size:15px"><span class="tag gold" style="font-size:13px">${esc(list[0].tierName)}档</span>
      <span class="cnt">${list.length} 项${tm ? ` · 每项 +${tm.resin} 松脂${tm.title ? ` · 集齐授头衔「${esc(tm.title)}」` : ''}` : ''}</span></h2>
    <div class="grid">${list.map(a => `
      <div class="ecard" id="ach-${a.id}">
        <div class="ehead"><span class="gicon" style="font-size:22px;width:40px;height:40px;border-color:var(--line-soft)">${a.icon}</span>
        <div><div class="ename" style="font-size:14px">${esc(a.name)}</div></div></div>
        <div class="esub">${esc(a.desc)}</div>
      </div>`).join('')}</div>`;
  }).join('')}

  ${secHead('每日规矩 · 谷市日签', '8 条', 'sys-daily')}
  <div class="grid narrow">${S.dailyRules.map(d => `
    <div class="ecard" id="daily-${d.id}">
      <div class="ehead"><span class="gicon" style="font-size:22px;width:40px;height:40px;border-color:var(--line-soft)">${d.icon}</span>
      <div><div class="ename" style="font-size:14px">${esc(d.name)}</div></div></div>
      <div class="esub">${esc(d.desc)}</div>
    </div>`).join('')}</div>
  <div class="note">${esc(S.dailyNote)}</div>

  ${secHead('词缀两表', null, 'sys-affix')}
  <div class="cols2">
    <div class="panel"><h3>🏞️ 林场词缀（开局环境）</h3>
      <div class="tbwrap"><table class="tb"><tr><th>词缀</th><th>效果</th><th>出现</th></tr>
      ${S.farmAffixes.map(a => `<tr id="affix-${a.id}"><td><b>${esc(a.name)}</b>${a.wildOnly ? ' <span class="tag w2">山野限定</span>' : ''}</td>
        <td>${esc(a.desc)}</td><td class="num">第 ${a.from} 关起</td></tr>`).join('')}
      </table></div></div>
    <div class="panel"><h3>🎲 购机词缀（开机随机附体）</h3>
      <div class="tbwrap"><table class="tb"><tr><th>词缀</th><th>效果</th><th>权重</th></tr>
      <tr><td>无词缀</td><td>—</td><td class="num">${S.machineAffixes.noneWeight}</td></tr>
      ${S.machineAffixes.list.map(a => `<tr id="maffix-${a.id}"><td><b>${esc(a.name)}</b>${a.unlock ? ` <span class="tag gold">${esc(ringLabel(a.unlock))}</span>` : ''}</td>
        <td>${esc(a.desc)}</td><td class="num">${a.weight}</td></tr>`).join('')}
      </table></div>
      <div class="note">重掷：${esc(S.machineAffixes.rerollCost)}。${esc(S.machineAffixes.note)}</div></div>
  </div>

  ${secHead('行囊道具 · 杂货摊', '9 件', 'sys-bag')}
  <div class="grid">${S.bagItems.map(b => `
    <div class="ecard" id="bag-${b.id}" style="border-color:${(W.systems.rarity.find(r => r.id === b.rarity) || {}).color || 'var(--line-soft)'}">
      <div class="ehead"><span class="gicon" style="font-size:24px;border-color:var(--line-soft)">${BAG_EMOJI[b.icon] || '🎒'}</span>
        <div><div class="ename" style="font-size:14px">${esc(b.name)}</div>
        <div class="esub">${esc(b.rarityName)} · ${price(b.price)} 刨金</div></div></div>
      <div class="esub">${esc(b.desc)}</div>
      <div class="emeta"><span class="tag">账房 Lv${b.unlock}</span>${b.ring ? `<span class="tag gold">年轮 ${b.ring} 环</span>` : ''}<span class="tag">带 ${b.max} 件</span></div>
      <div style="font-size:11.5px;color:var(--dim)">👉 ${esc(b.when)}</div>
    </div>`).join('')}</div>
  <div class="panel" style="margin-top:14px"><h3>🎁 掉落池与首通礼</h3>
    <div class="tbwrap"><table class="tb"><tr><th>关段</th><th>过关道具掉落池</th></tr>
    ${S.dropPools.map(p => `<tr><td>≤ 第 ${p.upTo} 关</td><td>${p.pool.map(x => {
      const bi = S.bagItems.find(b2 => b2.id === x);
      return `<a href="#/systems/bag-${x}">${bi ? BAG_EMOJI[bi.icon] + esc(bi.name) : esc(x)}</a>`;
    }).join('、')}</td></tr>`).join('')}
    </table></div>
    <div class="note">掉落率 ${inc.dropRate * 100}%（章节起步局 ${inc.dropRateChapter * 100}%）；首通必得：${Object.entries(S.firstClearDrops).map(([k, x]) => {
      const bi = S.bagItems.find(b2 => b2.id === x);
      return `${esc(k)} 关 → ${bi ? esc(bi.name) : esc(x)}`;
    }).join('；')}</div>
  </div>

  ${secHead('账房养成', null, 'sys-ledger')}
  <div class="panel"><h3>🏦 工坊主 30 级解锁时间轴</h3>
    <div class="timeline30">${tlSteps}</div>
    <div class="note">${esc(ul.xpFormula)}；里程碑等级（★底色）：Lv ${ul.milestoneLevels.join(' / ')}，升级奖励 ${inc.levelupReward.normal} 刨金（里程碑 ${inc.levelupReward.milestone}）。</div>
  </div>
  <div class="grid" style="margin-top:14px;grid-template-columns:repeat(auto-fit,minmax(280px,1fr))">
    ${S.workerLines.lines.map(ln => `
    <div class="panel"><h3>${(workerById[ln.id] || {}).icon || ''} ${esc(ln.name)}线 ·「${esc(ln.line)}」</h3>
      <div class="tbwrap"><table class="tb"><tr><th>升到</th>${ln.costs.map((_, i) => `<th>Lv${i + 2}</th>`).join('')}</tr>
      <tr><td>刨金</td>${ln.costs.map(c => `<td class="num">${c}</td>`).join('')}</tr></table></div>
      <div class="esub" style="margin-top:6px">Lv10 效果：<b>${esc(ln.effectByLv[9])}</b></div>
      <div class="note">Lv5 天赋：${esc(ln.perk)}</div>
    </div>`).join('')}
  </div>
  <div class="panel" style="margin-top:14px"><h3>📐 养成公式</h3>
    <div class="kv" style="flex-direction:column;align-items:flex-start;gap:6px">
      <div style="white-space:normal">🧮 工人线步进：${esc(S.workerLines.stepFormula)}；${esc(S.workerLines.note)}；Lv9→10 另需 ${S.workerLines.resinAtLv10} 松脂</div>
      <div style="white-space:normal">🎖️ 精通：${esc(S.masteryRules.stepFormula)}；${esc(S.masteryRules.timeFormula)}；${esc(S.masteryRules.capDefault)}；${esc(S.masteryRules.capLimit)}</div>
    </div>
  </div>

  ${secHead('经济细账', null, 'sys-economy')}
  <div class="cols2">
    <div class="panel"><h3>🔁 过关 · 重试 · 评级</h3>
      <div class="esub">💰 ${esc(eco.carryNote)}</div>
      <div class="esub" style="margin-top:4px">🔄 ${esc(eco.retry.note)}</div>
      <div class="tbwrap" style="margin-top:8px"><table class="tb"><tr><th>评级</th><th>用时</th><th>刨金</th></tr>
        ${['S', 'A', 'B', 'C'].map(g => `<tr><td><b>${g}</b></td><td>${esc(eco.rating.thresholds[g])}</td><td class="num">+${eco.rating.shavings[g]}</td></tr>`).join('')}
      </table></div>
      <div class="note">${esc(eco.rating.contractBump)}</div>
    </div>
    <div class="panel"><h3>🏷️ 价格公式</h3>
      <div class="esub">🧑‍🌾 雇佣：${esc(eco.hirePriceFormula)}</div>
      <div class="esub" style="margin-top:4px">⚙️ 购机：${esc(eco.machinePriceFormula)}</div>
      <div class="esub" style="margin-top:4px">🌍 世界收益系数：大关一 ×${eco.worldGain['1']} / 大关二 ×${eco.worldGain['2']} / 大关三 ×${eco.worldGain['3']}</div>
      <div class="esub" style="margin-top:4px">🏁 完整通关加成：+${inc.runComplete.shavings} 刨金 · +${inc.runComplete.resin} 松脂 · +${inc.runComplete.xp} XP；失败慰问 ${inc.runFailConsolation} 刨金</div>
    </div>
  </div>
  <div class="cols2" style="margin-top:14px">
    <div class="panel"><h3>🪙 过关收益</h3>
      <div class="esub">${esc(inc.clearGain)}</div>
      <div class="tbwrap" style="margin-top:8px"><table class="tb">
        <tr><th>关</th><th>大关一</th><th>大关二</th><th>大关三</th></tr>
        ${inc.clearGainSample.map(s => `<tr><td class="num">第${s.stage}关</td>
          <td class="num">${s.w1.shavings}金/${s.w1.xp}xp</td>
          <td class="num">${s.w2 ? s.w2.shavings + '金/' + s.w2.xp + 'xp' : '—'}</td>
          <td class="num">${s.w3 ? s.w3.shavings + '金/' + s.w3.xp + 'xp' : '—'}</td></tr>`).join('')}
      </table></div>
      <div class="note">首通刨金：${esc(inc.firstClearShavings)}；${esc(inc.firstClearResin)}；风险合同另算：${esc(inc.contractGain)}</div>
    </div>
    <div class="panel"><h3>🧭 章节起步 & 图鉴奖励</h3>
      <div class="tbwrap"><table class="tb"><tr><th>章节</th><th>起点</th><th>资金</th><th>条件</th></tr>
        ${eco.chapters.map(ch => `<tr><td><span class="tag w${ch.world}">${esc(ch.name)}</span></td>
          <td class="num">第 ${ch.from} 关</td><td class="num">${ch.money ? money(ch.money) : '—'}</td>
          <td>${ch.needClear ? `通过第 ${ch.needClear} 关` : '默认'}</td></tr>`).join('')}
      </table></div>
      <div class="note">${esc(eco.chapterCoef.note)}：×${eco.chapterCoef.default}（账房 Lv21 → ×${eco.chapterCoef.lv21}）</div>
      <div class="tbwrap" style="margin-top:8px"><table class="tb"><tr><th>图鉴收集</th><th>门槛</th><th>松脂</th></tr>
        ${Object.entries(eco.codexRewards).map(([k, r2]) => {
          const nm = { items: '物品图鉴', cards: '卡牌图鉴', affixes: '词缀图鉴', itemsFull: '物品全收集', machinesFull: '机器全收集' }[k] || k;
          return `<tr><td>${nm}</td><td class="num">${r2.need}</td><td class="num">+${r2.resin}</td></tr>`;
        }).join('')}
      </table></div>
    </div>
  </div>`;
  flashTo(anchor);
}

/* ------------------------------------------------ 数值关系 */

function rStats() {
  document.title = '数值关系 · 锯鸣谷图鉴';

  /* ---- 图1：boss 报酬曲线 ---- */
  const curve = W.derived.bossRewardCurve.slice().sort((a, b) => (a.world - b.world) || (a.stage - b.stage));
  const CW = 940, CH = 340, pl = 60, pr = 16, pt = 18, pb = 34;
  const plotW = CW - pl - pr, plotH = CH - pt - pb;
  const ymax = 75000;
  const xAt = i => pl + (i + 0.5) * plotW / curve.length;
  const yAt = val => pt + plotH * (1 - val / ymax);
  const lineOf = get => curve.map((d, i) => `${i ? 'L' : 'M'}${xAt(i).toFixed(1)},${yAt(get(d)).toFixed(1)}`).join(' ');
  const chartA = `<svg viewBox="0 0 ${CW} ${CH}">
    <g class="axis">
      ${[0, 15000, 30000, 45000, 60000, 75000].map(v => `
        <line class="gridline" x1="${pl}" y1="${yAt(v)}" x2="${CW - pr}" y2="${yAt(v)}"></line>
        <text x="${pl - 8}" y="${yAt(v) + 4}" text-anchor="end">${v / 1000}k</text>`).join('')}
      ${[1, 2, 3].map(w2 => `<text x="${xAt((w2 - 1) * 10 + 4.5)}" y="${CH - 8}" text-anchor="middle" style="font-weight:800;fill:${WORLD_COLOR[w2]}">大关${WORLD_CN[w2]}</text>`).join('')}
      ${[10, 20].map(i => `<line x1="${pl + i * plotW / 30}" y1="${pt}" x2="${pl + i * plotW / 30}" y2="${CH - pb}" stroke-dasharray="4 5"></line>`).join('')}
    </g>
    <path d="${lineOf(d => d.riskReward)}" fill="none" stroke="var(--seal)" stroke-width="2" stroke-dasharray="6 5" opacity=".8"></path>
    <path d="${lineOf(d => d.reward)}" fill="none" stroke="#7a4f26" stroke-width="2.5"></path>
    ${curve.map((d, i) => `
      <circle class="cpt" cx="${xAt(i)}" cy="${yAt(d.riskReward)}" r="3.5" fill="var(--seal)" opacity=".85" data-href="#/level/${d.id}"
        ${tipAttr(`<div class="tt">${esc(d.name)} · 风险B</div><div class="td">${money(d.riskReward)}（${RISK_TYPE[d.riskType] || esc(d.riskType)}）</div><div class="tm">点击进关卡</div>`)}></circle>
      <circle class="cpt" cx="${xAt(i)}" cy="${yAt(d.reward)}" r="4.5" fill="${WORLD_COLOR[d.world]}" stroke="#fff" stroke-width="1.2" data-href="#/level/${d.id}"
        ${tipAttr(`<div class="tt">${WORLD_CN[d.world]}-${d.stage} ${esc(d.name)}</div><div class="td">大单 ${money(d.reward)} · 风险B ${money(d.riskReward)}</div><div class="tm">开局 ${money(d.startMoney)} · 里程碑合计 ${money(d.milestoneTotal)} · 点击进关卡</div>`)}></circle>`).join('')}
  </svg>`;

  /* ---- 图2：配方增值率排行 ---- */
  const rv = W.derived.recipeValue.slice().sort((a, b) => b.addPerSec - a.addPerSec);
  const rMax = rv[0].addPerSec;
  const rowH = 22, bx = 160, bw = CW - bx - 86;
  const BH = rv.length * rowH + 34;
  const chartB = `<svg viewBox="0 0 ${CW} ${BH}">
    <g class="axis"><text x="${bx}" y="14">增值效率（$/s，含精通前基准）</text></g>
    ${rv.map((r, i) => {
      const y = 26 + i * rowH;
      const w2 = Math.max(2, r.addPerSec / rMax * bw);
      return `<g class="barrow" data-href="#/machine/${r.machine}"
        ${tipAttr(`<div class="tt">${esc(r.name)}</div><div class="td">增值 ${r.valueAdd}$/轮 ÷ ${r.time}s = ${r.addPerSec}/s</div><div class="tm">购价 ${money(r.price)} · 回本约 ${secs(r.paybackSec)} · 点击进详情</div>`)}>
        <rect x="${bx}" y="${y}" width="${w2}" height="${rowH - 6}" rx="5" fill="${WORLD_COLOR[r.world]}" opacity=".82"></rect>
        <text x="${bx - 8}" y="${y + rowH - 10}" text-anchor="end" style="font-size:11.5px;font-weight:700;fill:var(--txt)">${esc(r.name)}</text>
        <text x="${bx + w2 + 6}" y="${y + rowH - 10}" style="font-size:10.5px;fill:var(--dim);font-family:var(--font-num)">${r.addPerSec}</text>
      </g>`;
    }).join('')}
  </svg>`;

  /* ---- 图3：物品价格 × Tier 散点（对数轴） ---- */
  const pts = W.derived.priceVsTier;
  const SH = 380, spl = 56, spb = 32;
  const sPlotW = CW - spl - pr, sPlotH = SH - pt - spb;
  const lmax = Math.log10(1300);
  const sx = (tier, j) => spl + (tier + 0.5) * sPlotW / 8 + j;
  const sy = p => pt + sPlotH * (1 - Math.log10(Math.max(1, p)) / lmax);
  const jit = id => { let h = 0; for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) % 997; return (h % 37) - 18; };
  const TIER_COLORS = ['#93a89a', '#7fa653', '#4e9e58', '#3f8e6e', '#4d8ed1', '#8a6fd1', '#c9702e', '#b2452c'];
  const chartC = `<svg viewBox="0 0 ${CW} ${SH}">
    <g class="axis">
      ${[1, 2, 5, 10, 20, 50, 100, 200, 500, 1000].map(v => `
        <line class="gridline" x1="${spl}" y1="${sy(v)}" x2="${CW - pr}" y2="${sy(v)}"></line>
        <text x="${spl - 8}" y="${sy(v) + 4}" text-anchor="end">$${v}</text>`).join('')}
      ${[0, 1, 2, 3, 4, 5, 6, 7].map(t => `<text x="${sx(t, 0)}" y="${SH - 8}" text-anchor="middle" style="font-weight:800">T${t}</text>`).join('')}
    </g>
    ${pts.map(p => `<circle class="cpt" cx="${sx(p.tier, jit(p.id)).toFixed(1)}" cy="${sy(p.price).toFixed(1)}" r="6"
      fill="${TIER_COLORS[p.tier]}" opacity=".85" stroke="#fff" stroke-width="1" data-href="#/item/${p.id}"
      ${tipAttr(`<div class="tt">${esc(p.name)}</div><div class="td">Tier ${p.tier} · ${money(p.price)}</div><div class="tm">点击进详情</div>`)}></circle>`).join('')}
  </svg>`;

  app.innerHTML = `
  <div class="pagehead"><h1><span class="stamp">数值</span> 三张关系图</h1>
    <div class="sub">纯手绘 SVG 小图表——悬停看数，点击直达词条。</div></div>
  <div class="panel"><h3>👑 Boss 报酬曲线（实线 = 大单 · 虚线 = 风险合同 B）</h3>
    <div class="chartbox">${chartA}</div></div>
  <div class="panel" style="margin-top:14px"><h3>⚙️ 配方增值率排行（40 台机器）</h3>
    <div class="chartbox">${chartB}</div></div>
  <div class="panel" style="margin-top:14px"><h3>📦 物品价格 × Tier 散点（价格对数轴）</h3>
    <div class="chartbox">${chartC}</div></div>`;
  flashTo();
}

/* ------------------------------------------------ 全局搜索 */

const INDEX = [];
function buildIndex() {
  W.machines.forEach(m => INDEX.push({ name: m.name, id: m.id, cat: '机器', href: '#/machine/' + m.id, img: ['machine', m.kind] }));
  W.items.forEach(i => INDEX.push({ name: i.name, id: i.id, cat: '物品', href: '#/item/' + i.id, img: ['item', i.id] }));
  W.cards.forEach(c => INDEX.push({ name: c.name, id: c.id, cat: '卡牌', href: '#/cards/c-' + c.id, emoji: c.icon, extra: c.desc }));
  W.veins.forEach(v => INDEX.push({ name: v.name, id: v.id, cat: '卡脉', href: '#/cards', emoji: v.icon }));
  W.workers.forEach(w2 => INDEX.push({ name: w2.name, id: w2.id, cat: '工种', href: '#/workers/w-' + w2.id, img: ['worker', w2.id] }));
  INDEX.push({ name: W.vehicles.truck.name, id: 'truck', cat: '载具', href: '#/workers/v-truck', img: ['vehicle', 'truck'] });
  INDEX.push({ name: W.vehicles.raft.name, id: 'raft', cat: '载具', href: '#/workers/v-raft', img: ['vehicle', 'raft'] });
  [['peddler', '走货郎', 'peddler'], ['ranger', W.systems.visitors.rare.ranger.name, 'rare'],
   ['gambler', W.systems.visitors.rare.gambler.name, 'rare'], ['lampman', W.systems.visitors.rare.lampman.name, 'rare'],
   ['golden', W.systems.visitors.golden.name, 'golden'], ['hawker', W.systems.visitors.hawker.name, null]]
    .forEach(([id, nm, im]) => INDEX.push({ name: nm, id, cat: '来客', href: '#/workers/v-' + id, img: im ? ['visitor', im] : null, emoji: im ? null : '🧺' }));
  W.beasts.forEach(b => INDEX.push({ name: b.name, id: b.id, cat: '野怪', href: '#/wild/b-' + b.id, img: ['beast', b.id] }));
  W.trees.live.forEach(t => INDEX.push({ name: t.name, id: t.id, cat: '树种', href: '#/wild/t-' + t.id, img: ['tree', t.id] }));
  W.trees.reserved.forEach(t => INDEX.push({ name: t.name, id: t.id, cat: '树种·预留', href: '#/wild/t-' + t.id, emoji: '🌲' }));
  W.decor.forEach(d => INDEX.push({ name: d.name, id: d.id, cat: '装饰', href: '#/wild/d-' + d.biomes[0] + '-' + d.id, img: ['decor', d.id] }));
  W.levels.forEach(l => INDEX.push({ name: `${l.name}`, id: String(l.id), cat: `关卡 ${WORLD_CN[l.world]}-${l.stage}`, href: '#/level/' + l.id, emoji: '🗺️', extra: l.intro }));
  W.systems.rings.forEach(r => INDEX.push({ name: r.name, id: 'ring' + r.ring, cat: '年轮', href: '#/systems/ring-' + r.ring, emoji: '🪵', extra: r.desc }));
  W.systems.seals.forEach(s => INDEX.push({ name: s.name, id: s.id, cat: '佩印', href: '#/systems/seal-' + s.id, emoji: s.icon, extra: s.constraint }));
  W.systems.achievements.list.forEach(a => INDEX.push({ name: a.name, id: a.id, cat: '考较', href: '#/systems/ach-' + a.id, emoji: a.icon, extra: a.desc }));
  W.systems.dailyRules.forEach(d => INDEX.push({ name: d.name, id: d.id, cat: '每日规矩', href: '#/systems/daily-' + d.id, emoji: d.icon, extra: d.desc }));
  W.systems.farmAffixes.forEach(a => INDEX.push({ name: a.name, id: a.id, cat: '林场词缀', href: '#/systems/affix-' + a.id, emoji: '🏞️', extra: a.desc }));
  W.systems.machineAffixes.list.forEach(a => INDEX.push({ name: a.name, id: a.id, cat: '购机词缀', href: '#/systems/maffix-' + a.id, emoji: '🎲', extra: a.desc }));
  W.systems.bagItems.forEach(b => INDEX.push({ name: b.name, id: b.id, cat: '行囊', href: '#/systems/bag-' + b.id, emoji: BAG_EMOJI[b.icon] || '🎒', extra: b.desc }));
}
function doSearch(q) {
  q = q.trim().toLowerCase();
  if (!q) return [];
  const out = [];
  for (const e of INDEX) {
    const nm = e.name.toLowerCase(), id = (e.id || '').toLowerCase();
    let s = 0;
    if (nm === q || id === q) s = 100;
    else if (nm.startsWith(q)) s = 60;
    else if (nm.includes(q)) s = 45;
    else if (id.startsWith(q)) s = 30;
    else if (id.includes(q)) s = 20;
    else if (e.extra && e.extra.toLowerCase().includes(q)) s = 10;
    if (s) out.push([s, e]);
  }
  out.sort((a, b) => b[0] - a[0]);
  return out.slice(0, 14).map(x => x[1]);
}
function wireSearch() {
  const inp = document.getElementById('search');
  const drop = document.getElementById('search-drop');
  let sel = -1, results = [];
  const close = () => { drop.classList.remove('open'); sel = -1; };
  const go = e => { close(); inp.value = ''; inp.blur(); location.hash = e.href; };
  const paint = () => {
    if (!results.length) {
      drop.innerHTML = inp.value.trim() ? '<div class="sr-empty">谷里翻遍了也没找到…换个词试试？</div>' : '';
      drop.classList.toggle('open', !!inp.value.trim());
      return;
    }
    drop.innerHTML = results.map((e, i) => `
      <div class="sr-item ${i === sel ? 'sel' : ''}" data-i="${i}">
        ${e.img ? pic(e.img[0], e.img[1], e.name, 's24') : `<span style="font-size:19px;width:26px;text-align:center">${e.emoji || '📄'}</span>`}
        <span class="sr-name">${esc(e.name)}</span>
        <span class="sr-cat">${esc(e.cat)}</span>
      </div>`).join('');
    drop.classList.add('open');
    drop.querySelectorAll('.sr-item').forEach(el =>
      el.addEventListener('mousedown', ev => { ev.preventDefault(); go(results[+el.getAttribute('data-i')]); }));
  };
  inp.addEventListener('input', () => { results = doSearch(inp.value); sel = -1; paint(); });
  inp.addEventListener('focus', () => { if (inp.value.trim()) { results = doSearch(inp.value); paint(); } });
  inp.addEventListener('blur', () => setTimeout(close, 120));
  inp.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(results.length - 1, sel + 1); paint(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(0, sel - 1); paint(); }
    else if (e.key === 'Enter') { if (results.length) go(results[Math.max(0, sel)]); }
    else if (e.key === 'Escape') { close(); inp.blur(); }
  });
}

/* ------------------------------------------------ 启动 */

const backtop = document.getElementById('backtop');
window.addEventListener('scroll', () => backtop.classList.toggle('show', scrollY > 600));
backtop.onclick = () => window.scrollTo({ top: 0, behavior: 'smooth' });

buildNav();
buildIndex();
wireSearch();
window.addEventListener('hashchange', render);
render();

})();
