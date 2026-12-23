const $ = s => document.querySelector(s)
const el = id => document.getElementById(id)

const THEMES = {
  sandrone:  { glow: '#352530', gold: '#f6d59d', b1: '#a43e4b', b2: '#521d26', body: '#261b29' },
  columbina: { glow: '#382436', gold: '#ffd0d9', b1: '#a64d7a', b2: '#552440', body: '#251b2b' },
  layla:     { glow: '#1e2e4e', gold: '#bee6ff', b1: '#375ca3', b2: '#182856', body: '#1e1b2d' },
  yoimiya:   { glow: '#40231d', gold: '#ffbf7d', b1: '#d45c28', b2: '#7a2c12', body: '#281b25' },
  varesa:    { glow: '#3d1f35', gold: '#ffb8d6', b1: '#c4497e', b2: '#602040', body: '#281a28' }
}

const RARITY = {
  Common:   { zh: '普通', en: 'Common',   rim: ['#eef4fa', '#9aa7b8', '#d5dfe7'], pill: ['#e9eff6', '#9ba8b8'], solid: '#cbd6e2', text: '#d5dfe7' },
  Uncommon: { zh: '罕见', en: 'Uncommon', rim: ['#b6f3ff', '#49a6cf', '#8be4ff'], pill: ['#b4f1ff', '#479fc9'], solid: '#7edcf7', text: '#76dafa' },
  Rare:     { zh: '稀有', en: 'Rare',     rim: ['#fff0ac', '#c79538', '#ffe088'], pill: ['#ffefa8', '#c79336'], solid: '#f7d074', text: '#fbd080' },
  Ancient:  { zh: '先古', en: 'Ancient',  rim: ['#f8d6ff', '#a76cd9', '#b9e7ff', '#e2b4ff'], pill: ['#f3cdff', '#9d68cc'], solid: '#dfa8ff', text: '#e0abff' }
}

const TIER_NAMES = [
  ['夯', '顶级', '人上人', 'NPC', '拉完了'],
  ['GOAT', 'Top', 'Solid', 'NPC', 'Trash']
]
const TIER_COLORS = ['#ff827e', '#ffb374', '#ffe289', '#91dab4', '#9abdfa']
const GRADES = ['Common', 'Uncommon', 'Rare', 'Ancient', 'All']
const GRADE_DOTS = ['#d5dfe7', '#76dafa', '#fbd080', '#d597fa', '#fef9f0']
const TYPE_LABELS = {
  Attack: ['攻击', 'Attack'],
  Skill: ['技能', 'Skill'],
  Power: ['能力', 'Power'],
  Status: ['状态', 'Status'],
  Curse: ['诅咒', 'Curse']
}

const esc = s => String(s)
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;')

const tr = (zh, eng) => (en ? eng : zh)
const blank = () => TIER_COLORS.map(() => [])

let en = Number(localStorage.getItem('yadon-lang') === '1')
let showMulti = localStorage.getItem('yadon-tiers-multi') === '1'
let showUp = false
let heroId = (() => {
  const param = new URLSearchParams(location.search).get('hero')
  if (param && heroes.some(h => h.id === param)) return param
  const saved = localStorage.getItem('yadon-tiers-hero')
  if (saved && heroes.some(h => h.id === saved)) return saved
  return heroes[0].id
})()

const board = el('board')
const pile = el('pile')
const peek = el('peek')
const ghost = el('ghost')
const info = el('info')
const query = el('query')

let tab = 0
let drag = null
let hoverTimer = null
let scrolling = 0
let stored = false
let modalCardId = null
let modalUp = false

const stacks = {}
const poolByHero = {}
const cardById = new Map()
const termRegexByHero = {}

// Precompute pool cards and keyword-highlight regexes per hero (matching Wiki app.js logic)
const termEntries = entries.filter(x =>
  ['card_keywords', 'static_hover_tips', 'powers', 'orbs'].includes(x.k)
)

function buildHighlighters() {
  for (const h of heroes) {
    const regs = [null, null]
    for (const lang of [0, 1]) {
      const words = new Set()
      for (const t of termEntries) {
        if (t.h !== h.id && t.h !== 'common') continue
        const w = t.d[lang][0]
        if (w && w.length > 1 && !w.includes('◇')) words.add(w)
      }
      const pool = poolByHero[h.id] || []
      for (const c of pool) {
        for (const g of c.gold?.[lang] || []) {
          if (g && g.length > 1) words.add(g)
        }
      }
      const list = Array.from(words)
        .sort((a, b) => b.length - a.length)
        .map(s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
      regs[lang] = list.length
        ? new RegExp(lang ? '(?<![a-zA-Z])(' + list.join('|') + ')(?![a-zA-Z])' : '(' + list.join('|') + ')', 'g')
        : null
    }
    termRegexByHero[h.id] = regs
  }
}

for (const h of heroes) {
  const list = entries
    .filter(x => x.h === h.id && x.k === 'cards' && x.pool)
    .sort((a, b) => (a.no ?? 999) - (b.no ?? 999))
  poolByHero[h.id] = list
  for (const c of list) cardById.set(c.id, c)
  stacks[h.id] = []
}
buildHighlighters()

function currentHero() {
  return heroes.find(h => h.id === heroId) || heroes[0]
}

function allHeroCards(hid = heroId) {
  return poolByHero[hid] || []
}

function visibleCards(hid = heroId) {
  const all = allHeroCards(hid)
  return showMulti ? all : all.filter(c => !c.multi)
}

function storageKey(hid = heroId) {
  return 'yadon-tiers-v1-' + hid
}

function validRows(v, hid = heroId) {
  if (!Array.isArray(v) || v.length !== 5) return false
  const validSet = new Set(allHeroCards(hid).map(c => c.id))
  const seen = new Set()
  for (const r of v) {
    if (!Array.isArray(r)) return false
    for (const id of r) {
      if (!validSet.has(id) || seen.has(id)) return false
      seen.add(id)
    }
  }
  return true
}

function loadRows(hid = heroId) {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey(hid)))
    if (validRows(saved, hid)) return saved
  } catch {}
  return blank()
}

let rows = loadRows(heroId)

function saveRows() {
  try {
    localStorage.setItem(storageKey(heroId), JSON.stringify(rows))
    stored = true
  } catch {
    stored = false
  }
}

function cardChanged(c) {
  return c.d[en][1] !== c.d[en][2] || c.c[0] !== c.c[1]
}

function fmtGoldText(c, str) {
  const re = termRegexByHero[c.h]?.[en]
  const highlightNums = s => esc(s).replace(/\d+(?:\.\d+)?%?/g, '<span class="gc-gold">$&</span>')
  if (!re) return highlightNums(str)
  return str.split(re).map((part, i) => (
    i % 2 ? `<span class="gc-gold">${esc(part)}</span>` : highlightNums(part)
  )).join('')
}

function cardEffectHTML(c, upgraded) {
  if (!upgraded || !c.diff) return fmtGoldText(c, c.d[en][1])
  const [pieces, deleted] = c.diff[en]
  const body = pieces.map(([gain, val]) => (
    gain ? `<span class="gc-gain">${fmtGoldText(c, val)}</span>` : fmtGoldText(c, val)
  )).join('')
  const removed = deleted.map(t => (
    `<span class="gc-removed">${tr('已移除', 'Removed')} <del>${esc(t.replace(/^[。.\s]+/, ''))}</del></span>`
  )).join('')
  return body + removed
}

function descSizeClass(text) {
  const len = text.length + (text.match(/\n/g)?.length || 0) * 14
  if (en) {
    if (len > 155) return 'xs'
    if (len > 110) return 'sm'
    if (len > 70) return 'md'
    return ''
  }
  if (len > 92) return 'xs'
  if (len > 65) return 'sm'
  if (len > 42) return 'md'
  return ''
}

function titleSizeClass(name) {
  const len = name.length
  if (en) {
    if (len > 20) return 'xs'
    if (len > 13) return 'sm'
    return ''
  }
  if (len > 8) return 'xs'
  if (len > 6) return 'sm'
  return ''
}

function artStrokeSVG(type, rarity) {
  const grad = `url(#rim-${RARITY[rarity] ? rarity : 'Common'})`
  let shape
  if (type === 'Attack') {
    shape = '<polygon points="2,2 230,2 230,120 116,155 2,120"'
  } else if (type === 'Power') {
    shape = '<path d="M 9.25,2 H 222.75 A 114,114 0 1 1 9.25,2 Z"'
  } else {
    shape = '<path d="M 2,5 Q 2,2 5,2 H 227 Q 230,2 230,5 V 144 Q 230,156 218,156 H 14 Q 2,156 2,144 Z"'
  }
  return `<svg class="gc-art-stroke" viewBox="0 0 232 158" aria-hidden="true">` +
    `${shape} fill="none" stroke="#140f19" stroke-width="5.2" stroke-linejoin="round"/>` +
    `${shape} fill="none" stroke="${grad}" stroke-width="2.8" stroke-linejoin="round"/>` +
    `</svg>`
}

function buildFullCardHTML(c, upgraded, lazy = false) {
  const hero = heroes.find(h => h.id === c.h)
  const u = +upgraded
  const changed = u && cardChanged(c)
  const costChanged = u && c.c[0] !== c.c[1]
  const rawTitle = c.d[en][0] + (changed ? ' +' : '')
  const rawText = c.d[en][u ? 2 : 1]
  const typeText = (TYPE_LABELS[c.t] || [c.t, c.t])[en]
  const rMeta = RARITY[c.r] || RARITY.Common
  const noStr = c.no != null ? String(c.no).padStart(3, '0') : ''
  const isAncient = c.r === 'Ancient'

  return `<div class="game-card r-${c.r}${isAncient ? ' is-ancient' : ''}">` +
    `<div class="gc-orb"><img src="${hero.orb}" alt=""><span class="gc-cost${costChanged ? ' gain' : ''}">${esc(c.c[u])}</span></div>` +
    (c.multi ? `<span class="gc-multi-pill">${tr('联机', 'Co-op')}</span>` : '') +
    `<div class="gc-shell"><div class="gc-rim"><div class="gc-body">` +
    (isAncient ? `<img class="gc-fullart" src="${c.a}"${lazy ? ' loading="lazy"' : ''} alt=""><div class="gc-scrim"></div>` : '') +
    `<div class="gc-banner"><span class="gc-title ${titleSizeClass(rawTitle)}${changed ? ' gain' : ''}">${esc(rawTitle)}</span></div>` +
    (isAncient
      ? `<div class="gc-art-spacer"></div>`
      : `<div class="gc-art t-${c.t}"><img src="${c.a}"${lazy ? ' loading="lazy"' : ''} alt="">${artStrokeSVG(c.t, c.r)}</div>`) +
    `<div class="gc-type">${esc(typeText)}</div>` +
    `<div class="gc-desc ${descSizeClass(rawText)}"><div class="gc-desc-inner">${cardEffectHTML(c, upgraded)}</div></div>` +
    `<div class="gc-foot"><span>${esc(en ? rMeta.en : rMeta.zh)}</span>${c.multi ? `<span>${tr('联机', 'Co-op')}</span>` : ''}${noStr ? `<span>${noStr}</span>` : ''}</div>` +
    `</div></div></div></div>`
}

function buildMiniCard(c) {
  const u = +showUp
  const changed = u && cardChanged(c)
  const name = c.d[en][0] + (changed ? ' +' : '')
  const b = document.createElement('button')
  b.type = 'button'
  b.className = `card r-${c.r}`
  b.dataset.id = c.id
  b.dataset.name = name
  b.setAttribute('aria-label', name)
  b.innerHTML = buildFullCardHTML(c, showUp, true)
  b.onclick = () => { if (!drag) openModal(c.id) }
  return b
}

function syncCardScales() {
  const w = innerWidth
  const h = innerHeight
  const boardH = w <= 640 ? Math.max(76, Math.min(92, h * 0.095))
    : w <= 950 ? Math.max(82, Math.min(100, h * 0.105))
      : Math.max(92, Math.min(118, h * 0.11))
  const pileH = w <= 640 ? 156
    : w <= 950 ? 182
      : Math.max(196, Math.min(232, w * 0.145))
  const root = document.documentElement.style
  root.setProperty('--board-s', (boardH / 364).toFixed(4))
  root.setProperty('--pile-s', (pileH / 364).toFixed(4))
}
syncCardScales()
window.addEventListener('resize', syncCardScales)

function applyTheme() {
  const hero = currentHero()
  const theme = THEMES[hero.id] || THEMES.columbina
  const root = document.documentElement.style
  root.setProperty('--glow', theme.glow)
  root.setProperty('--gold', theme.gold)
  root.setProperty('--b1', theme.b1)
  root.setProperty('--b2', theme.b2)
  root.setProperty('--body', theme.body)
  document.documentElement.lang = en ? 'en' : 'zh-CN'
  document.title = `${hero.name[en]} · ${tr('从夯到拉', 'Tier List')} · Yadon Mod Wiki`
  if (hero.icon) {
    el('favicon').href = hero.icon
    el('hero-icon').src = hero.icon
  }
  el('hero-icon').alt = hero.name[en]
  el('title').innerHTML = `${esc(hero.name[en])} <span>${tr('从夯到拉', 'Tier List')}</span>`
}

function renderChrome() {
  el('back').querySelector('span').textContent = tr('图鉴', 'Wiki')
  el('back').title = tr('返回图鉴主页', 'Back to Wiki')
  el('back').href = './index.html'

  const multiCount = allHeroCards().filter(c => c.multi).length
  const multiBtn = el('multi')
  multiBtn.setAttribute('aria-pressed', String(showMulti))
  multiBtn.querySelector('span').textContent = tr(`联机牌 (${multiCount})`, `Co-op (${multiCount})`)
  multiBtn.title = tr('开启后将联机专属牌加入排榜池（默认关闭）', 'Include multiplayer-only cards (off by default)')

  const upBtn = el('upgrade')
  upBtn.setAttribute('aria-pressed', String(showUp))
  upBtn.querySelector('span').textContent = tr('升级+', 'Upgraded')
  upBtn.title = tr('切换卡牌升级前后效果', 'Toggle base / upgraded preview')

  el('lang').textContent = en ? '中文' : 'EN'
  el('undo').querySelector('span').textContent = tr('撤销', 'Undo')
  el('reset').textContent = tr('清空榜单', 'Clear')
  el('save').textContent = tr('保存进度', 'Save')
  el('open').textContent = tr('载入', 'Load')
  el('share').querySelector('span').textContent = tr('导出图片', 'Export PNG')
  query.placeholder = tr('搜索牌名或编号', 'Search name or #')
  el('hint').textContent = tr(
    '拖动卡牌到任一档或拖回牌堆，点击可放大并选档。档内可拖动排序。',
    'Drag cards into tiers or back to the pile. Click to inspect & pick a tier. Drag within a tier to reorder.'
  )

  el('hero-switch').innerHTML = heroes.map(h => (
    `<button type="button" class="hero-btn" role="tab" data-hero="${h.id}" aria-selected="${h.id === heroId}">` +
    (h.icon ? `<img src="${h.icon}" alt="">` : '') +
    `<span>${esc(h.name[en])}</span></button>`
  )).join('')
}

function render() {
  applyTheme()
  renderChrome()
  peek.hidden = true
  clearTimeout(hoverTimer)

  // Keep viewport anchored cleanly if user is scrolled down into the card pool
  const poolEl = el('pool')
  const anchorPool = window.scrollY > 40 && poolEl.getBoundingClientRect().top < innerHeight * 0.6
  const prevPoolTop = anchorPool ? poolEl.getBoundingClientRect().top : 0

  const visList = visibleCards()
  const visSet = new Set(visList.map(c => c.id))
  const visRows = rows.map(r => r.filter(id => visSet.has(id)))
  const usedVis = new Set(visRows.flat())
  const unranked = visList.filter(c => !usedVis.has(c.id))
  const tierLabels = TIER_NAMES[en]

  board.innerHTML = tierLabels.map((label, i) => (
    `<section data-tier="${i}">` +
    `<div class="tag" style="--tag:${TIER_COLORS[i]}">${esc(label)}<b>${visRows[i].length}</b></div>` +
    `<div class="slot"></div></section>`
  )).join('')

  visRows.forEach((r, i) => {
    const slot = board.children[i].lastChild
    for (const id of r) slot.append(buildMiniCard(cardById.get(id)))
  })

  const tabLabels = [
    tr('普通', 'Common'),
    tr('罕见', 'Uncommon'),
    tr('稀有', 'Rare'),
    tr('先古', 'Ancient'),
    tr('全部', 'All')
  ]
  $('.tabs').innerHTML = `<strong>${tr('待排牌堆', 'Card Pool')}</strong>` + GRADES.map((g, i) => {
    const cnt = i === 4 ? unranked.length : unranked.filter(c => c.r === g).length
    return `<button type="button" class="${i === tab ? 'on' : ''}" data-gtab="${i}">` +
      `<i style="background:${GRADE_DOTS[i]}"></i>${esc(tabLabels[i])}<em>${cnt}</em></button>`
  }).join('')

  pile.replaceChildren()
  const qText = query.value.trim().toLowerCase()
  const filtered = unranked.filter(c => {
    if (tab !== 4 && c.r !== GRADES[tab]) return false
    if (!qText) return true
    const noStr = c.no != null ? String(c.no).padStart(3, '0') : ''
    return c.d[0][0].toLowerCase().includes(qText) ||
      c.d[1][0].toLowerCase().includes(qText) ||
      noStr.includes(qText) ||
      String(c.no ?? '').includes(qText)
  })
  for (const c of filtered) pile.append(buildMiniCard(c))

  if (!pile.children.length) {
    const msg = qText
      ? tr('没有符合条件的牌', 'No matching cards')
      : unranked.length
        ? tr('本组已排完，切换稀有度继续', 'Group complete — switch rarity tab to continue')
        : tr(`${visList.length} 张卡牌已全部排完，可导出图片`, `All ${visList.length} cards ranked — ready to export!`)
    pile.innerHTML = `<div class="empty">${esc(msg)}</div>`
  }

  if (anchorPool) {
    const delta = poolEl.getBoundingClientRect().top - prevPoolTop
    if (Math.abs(delta) > 1) window.scrollBy(0, delta)
  }

  el('count').textContent = tr(
    `已排 ${usedVis.size} / ${visList.length}  ·  剩余 ${unranked.length} 张`,
    `Ranked ${usedVis.size} / ${visList.length}  ·  ${unranked.length} left`
  )
  const prog = el('progress')
  prog.max = visList.length
  prog.value = usedVis.size
  el('undo').disabled = !(stacks[heroId]?.length)
  el('reset').disabled = !usedVis.size

  saveRows()
  el('status').textContent = stored
    ? tr('已自动保存到本机', 'Auto-saved locally')
    : tr('请使用「保存进度」备份', 'Use "Save" to back up')
}

function update(next) {
  if (JSON.stringify(rows) === JSON.stringify(next)) return
  const st = stacks[heroId]
  st.push(rows)
  if (st.length > 200) st.shift()
  rows = next
  render()
}

function move(id, targetTier, beforeId) {
  const next = rows.map(r => r.filter(x => x !== id))
  if (targetTier >= 0) {
    const row = next[targetTier]
    const idx = beforeId ? row.indexOf(beforeId) : -1
    row.splice(idx < 0 ? row.length : idx, 0, id)
  } else {
    const c = cardById.get(id)
    if (c) tab = Math.max(0, GRADES.indexOf(c.r))
    query.value = ''
  }
  update(next)
  if (targetTier < 0) {
    pile.querySelector(`[data-id="${CSS.escape(id)}"]`)?.scrollIntoView({ block: 'nearest' })
  }
}

function switchHero(nextId) {
  if (nextId === heroId || !heroes.some(h => h.id === nextId)) return
  cancelDrag()
  heroId = nextId
  rows = loadRows(heroId)
  tab = 0
  query.value = ''
  window.scrollTo(0, 0)
  try { localStorage.setItem('yadon-tiers-hero', heroId) } catch {}
  const url = new URL(location.href)
  url.searchParams.set('hero', heroId)
  history.replaceState(null, '', url)
  render()
}

function renderModal() {
  if (!modalCardId) return
  const c = cardById.get(modalCardId)
  if (!c) return
  const curTier = rows.findIndex(r => r.includes(c.id))
  const tierLabels = TIER_NAMES[en]
  const hasUpgradeDiff = cardChanged(c)

  info.innerHTML =
    `<div class="modal-card-wrap">${buildFullCardHTML(c, modalUp)}</div>` +
    `<div class="flex">` +
      `<button type="button" class="modal-up" id="m-up" aria-pressed="${modalUp}" ${hasUpgradeDiff ? '' : 'disabled'}>` +
      `${modalUp ? tr('当前：升级后 +', 'Viewing: Upgraded +') : tr('查看升级效果 +', 'Preview Upgraded +')}</button>` +
    `</div>` +
    `<div class="flex" id="m-tiers"></div>` +
    `<div class="flex">` +
      `<button type="button" id="m-back" ${curTier < 0 ? 'disabled' : ''}>${tr('放回牌堆', 'Return to pile')}</button>` +
      `<a class="modal-link" href="./index.html#${encodeURIComponent(c.id)}" target="_blank" rel="noopener">${tr('Wiki 详情 ↗', 'Wiki Detail ↗')}</a>` +
      `<button type="button" id="m-close">${tr('关闭', 'Close')}</button>` +
    `</div>`

  const tierBox = el('m-tiers')
  tierLabels.forEach((label, i) => {
    const b = document.createElement('button')
    b.type = 'button'
    b.className = 'tier-btn' + (curTier === i ? ' current' : '')
    b.textContent = label
    b.style.background = TIER_COLORS[i]
    b.style.color = '#201822'
    b.onclick = () => { info.close(); move(c.id, i) }
    tierBox.append(b)
  })

  el('m-up').onclick = () => { modalUp = !modalUp; renderModal() }
  el('m-back').onclick = () => { info.close(); move(c.id, -1) }
  el('m-close').onclick = () => info.close()
}

function openModal(id) {
  peek.hidden = true
  clearTimeout(hoverTimer)
  modalCardId = id
  modalUp = showUp
  renderModal()
  if (!info.open) info.showModal()
}

info.onclick = e => { if (e.target === info) info.close() }
info.onclose = () => { modalCardId = null }

// Controls & Delegation
document.addEventListener('click', e => {
  const hb = e.target.closest('.hero-btn')
  if (hb) { switchHero(hb.dataset.hero); return }
  const tb = e.target.closest('[data-gtab]')
  if (tb) { tab = +tb.dataset.gtab; query.value = ''; render(); return }
})

el('multi').onclick = () => {
  showMulti = !showMulti
  try { localStorage.setItem('yadon-tiers-multi', showMulti ? '1' : '0') } catch {}
  render()
}

el('upgrade').onclick = () => {
  showUp = !showUp
  render()
}

el('lang').onclick = () => {
  en = 1 - en
  try { localStorage.setItem('yadon-lang', String(en)) } catch {}
  render()
  if (info.open) renderModal()
}

el('undo').onclick = () => {
  const st = stacks[heroId]
  if (st?.length) { rows = st.pop(); render() }
}

el('reset').onclick = () => {
  if (confirm(tr('把当前角色所有卡牌送回待排牌堆？', 'Return all ranked cards for this character to the pool?'))) {
    update(blank())
  }
}

query.oninput = () => render()

document.onkeydown = e => {
  if (e.key === 'Escape') cancelDrag()
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && e.target !== query && !info.open) {
    e.preventDefault()
    el('undo').click()
  }
}

// Hover Peek
document.onpointerover = e => {
  const b = e.target.closest('.card')
  if (!b || e.pointerType !== 'mouse' || drag) return
  clearTimeout(hoverTimer)
  const cx = e.clientX
  const cy = e.clientY
  hoverTimer = setTimeout(() => {
    if (!b.matches(':hover') || drag || info.open) return
    const c = cardById.get(b.dataset.id)
    if (!c) return
    peek.innerHTML = buildFullCardHTML(c, showUp)
    peek.hidden = false
    const pw = 262
    const ph = 366
    const left = cx + pw + 24 > innerWidth ? Math.max(8, cx - pw - 16) : cx + 18
    const top = Math.max(8, Math.min(innerHeight - ph - 8, cy - ph / 2))
    peek.style.left = left + 'px'
    peek.style.top = top + 'px'
  }, 260)
}
document.onpointerout = e => {
  if (e.target.closest('.card')) { clearTimeout(hoverTimer); peek.hidden = true }
}
window.addEventListener('scroll', () => { clearTimeout(hoverTimer); peek.hidden = true }, { passive: true })

// Pointer Drag & Drop
function clearDropMarks() {
  document.querySelectorAll('.target,.before').forEach(n => n.classList.remove('target', 'before'))
}

function hitTest(x, y) {
  clearDropMarks()
  const n = document.elementFromPoint(x, y)
  const z = n?.closest('#board section,#pool')
  if (!z) return null
  z.classList.add('target')
  if (z.id === 'pool') return [-1, null]
  const cards = [...z.querySelectorAll('.card')].filter(b => b !== drag.b)
  const next = cards.find(b => {
    const r = b.getBoundingClientRect()
    return y < r.top - 2 || (y < r.bottom + 2 && x < r.left + r.width / 2)
  })
  next?.classList.add('before')
  return [+z.dataset.tier, next ? next.dataset.id : null]
}

function panBoard() {
  if (!drag?.active) return
  const y = drag.y
  const edge = 72
  let d = 0
  if (y < edge) d = -Math.ceil(((edge - y) / edge) * 18)
  else if (y > innerHeight - edge) d = Math.ceil(((y - (innerHeight - edge)) / edge) * 18)
  if (d) {
    window.scrollBy(0, d)
    hitTest(drag.x, y)
  }
  scrolling = requestAnimationFrame(panBoard)
}

function cancelDrag() {
  cancelAnimationFrame(scrolling)
  clearDropMarks()
  ghost.hidden = true
  ghost.replaceChildren()
  drag?.b.classList.remove('dragging')
  drag = null
}

document.onpointerdown = e => {
  const b = e.target.closest('.card')
  if (!b || e.button !== 0 || drag || info.open) return
  clearTimeout(hoverTimer)
  peek.hidden = true
  drag = { b, id: b.dataset.id, x: e.clientX, y: e.clientY, p: e.pointerId, active: false }
  b.setPointerCapture(e.pointerId)
}

document.onpointermove = e => {
  if (!drag || drag.p !== e.pointerId) return
  const x = e.clientX
  const y = e.clientY
  if (!drag.active) {
    if (Math.hypot(x - drag.x, y - drag.y) < 6) return
    drag.active = true
    drag.b.classList.add('dragging')
    const clone = drag.b.cloneNode(true)
    clone.classList.remove('dragging')
    ghost.replaceChildren(clone)
    ghost.hidden = false
    panBoard()
  }
  drag.x = x
  drag.y = y
  ghost.style.left = x + 'px'
  ghost.style.top = y + 'px'
  hitTest(x, y)
}

document.onpointerup = e => {
  if (!drag || drag.p !== e.pointerId) return
  const { active, id } = drag
  if (!active) { cancelDrag(); return }
  const to = hitTest(e.clientX, e.clientY)
  cancelDrag()
  if (to && !(to[0] < 0 && !rows.flat().includes(id))) {
    move(id, to[0], to[1])
  } else {
    render()
  }
}
document.onpointercancel = cancelDrag
window.onblur = cancelDrag

// JSON Save / Load
function downloadBlob(blob, suffix) {
  const hero = currentHero()
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `${hero.name[en]}-${suffix}`
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 30000)
}

el('save').onclick = () => {
  const payload = { version: 1, hero: heroId, multi: showMulti, rows }
  downloadBlob(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }), tr('排名.json', 'tiers.json'))
}

el('open').onclick = () => el('file').click()

el('file').onchange = async e => {
  try {
    const file = e.target.files[0]
    if (!file) return
    const obj = JSON.parse(await file.text())
    const targetHero = obj.hero
    if (!heroes.some(h => h.id === targetHero)) throw new Error('Invalid hero')
    if (!validRows(obj.rows, targetHero)) throw new Error('Invalid rows')
    if (targetHero !== heroId) switchHero(targetHero)
    const hasMulti = obj.rows.flat().some(id => cardById.get(id)?.multi)
    if (hasMulti && !showMulti) {
      showMulti = true
      try { localStorage.setItem('yadon-tiers-multi', '1') } catch {}
    }
    update(obj.rows)
  } catch {
    alert(tr('请选择从此排榜页面保存的 JSON 进度文件。', 'Please select a valid JSON file saved from this tier list page.'))
  }
  e.target.value = ''
}

// ============================================================
// Canvas Export (draws authentic StS2 game card frames on PNG)
// ============================================================
const imgCache = new Map()
function loadImage(src) {
  if (!src) return Promise.resolve(null)
  if (imgCache.has(src)) return imgCache.get(src)
  const p = new Promise(resolve => {
    const im = new Image()
    im.onload = () => resolve(im)
    im.onerror = () => resolve(null)
    im.src = src
  })
  imgCache.set(src, p)
  return p
}

function roundRectPath(g, x, y, w, h, r) {
  const rad = typeof r === 'number' ? [r, r, r, r] : r
  const [tl, trR, br, bl] = rad
  g.beginPath()
  g.moveTo(x + tl, y)
  g.lineTo(x + w - trR, y)
  g.quadraticCurveTo(x + w, y, x + w, y + trR)
  g.lineTo(x + w, y + h - br)
  g.quadraticCurveTo(x + w, y + h, x + w - br, y + h)
  g.lineTo(x + bl, y + h)
  g.quadraticCurveTo(x, y + h, x, y + h - bl)
  g.lineTo(x, y + tl)
  g.quadraticCurveTo(x, y, x + tl, y)
  g.closePath()
}

function drawCoverImage(g, img, x, y, w, h) {
  if (!img || !img.naturalWidth) return
  const sr = img.naturalWidth / img.naturalHeight
  const dr = w / h
  let sx = 0, sy = 0, sw = img.naturalWidth, sh = img.naturalHeight
  if (sr > dr) {
    sw = sh * dr
    sx = (img.naturalWidth - sw) / 2
  } else {
    sh = sw / dr
    sy = (img.naturalHeight - sh) / 2
  }
  g.drawImage(img, sx, sy, sw, sh, x, y, w, h)
}

function tokenizeRuns(c, upgraded) {
  const re = termRegexByHero[c.h]?.[en]
  const pushWithGold = (runs, text, forceGain) => {
    if (!text) return
    const addNums = (seg, isGold) => {
      if (isGold) {
        runs.push({ text: seg, color: forceGain ? '#79ff9d' : '#f3c96b', bold: true })
        return
      }
      const parts = seg.split(/(\d+(?:\.\d+)?%?)/g)
      for (let i = 0; i < parts.length; i++) {
        if (!parts[i]) continue
        const isNum = i % 2 === 1
        runs.push({
          text: parts[i],
          color: forceGain ? '#79ff9d' : (isNum ? '#f3c96b' : '#f6f2fa'),
          bold: forceGain || isNum
        })
      }
    }
    if (!re) { addNums(text, false); return }
    const split = text.split(re)
    for (let i = 0; i < split.length; i++) {
      if (split[i]) addNums(split[i], i % 2 === 1)
    }
  }

  const runs = []
  if (upgraded && c.diff) {
    for (const [gain, val] of c.diff[en][0]) pushWithGold(runs, val, gain)
  } else {
    pushWithGold(runs, c.d[en][1], false)
  }
  return runs
}

function layoutRichLines(g, runs, maxWidth, fontSize) {
  const atoms = []
  for (const run of runs) {
    const pieces = run.text.split('\n')
    pieces.forEach((p, idx) => {
      if (idx > 0) atoms.push({ nl: true })
      const chunks = en ? p.match(/[A-Za-z0-9']+|[ \t]+|./g) || [] : [...p]
      for (const ch of chunks) atoms.push({ text: ch, color: run.color, bold: run.bold })
    })
  }

  const lines = []
  let line = []
  let lineW = 0
  const measure = a => {
    g.font = `${a.bold ? '700 ' : ''}${fontSize}px "Yadon Sans","Microsoft YaHei",sans-serif`
    return g.measureText(a.text).width
  }
  const noBreakStart = /^[。，、：；！？.,;:!?）)」』%]/
  for (const a of atoms) {
    if (a.nl) {
      lines.push({ items: line, width: lineW })
      line = []
      lineW = 0
      continue
    }
    const w = measure(a)
    if (line.length && lineW + w > maxWidth) {
      if (/^\s+$/.test(a.text)) continue
      if (noBreakStart.test(a.text)) {
        if (lineW + w <= maxWidth + fontSize * 0.65) {
          line.push({ ...a, width: w })
          lineW += w
          continue
        }
        const prev = line.length > 1 ? line.pop() : null
        if (prev) lineW -= prev.width
        lines.push({ items: line, width: lineW })
        line = prev ? [prev, { ...a, width: w }] : [{ ...a, width: w }]
        lineW = line.reduce((sum, it) => sum + it.width, 0)
        continue
      }
      lines.push({ items: line, width: lineW })
      line = []
      lineW = 0
    }
    if (!line.length && /^\s+$/.test(a.text)) continue
    line.push({ ...a, width: w })
    lineW += w
  }
  if (line.length || !lines.length) lines.push({ items: line, width: lineW })
  return lines
}

function traceArtShape(g, type, x, y, w, h) {
  if (type === 'Attack') {
    const midY = y + h * 0.76
    g.beginPath()
    g.moveTo(x, y)
    g.lineTo(x + w, y)
    g.lineTo(x + w, midY)
    g.lineTo(x + w / 2, y + h)
    g.lineTo(x, midY)
    g.closePath()
  } else if (type === 'Power') {
    // True wide circle matching StS Power frame: diameter ~full width, clipped cleanly along top edge
    const r = w * 0.496
    const cx = x + w / 2
    const cy = y + h - r
    const dy = y - cy
    const ang = Math.asin(Math.max(-0.99, Math.min(0.99, dy / r)))
    const dx = Math.sqrt(Math.max(0, r * r - dy * dy))
    g.beginPath()
    g.moveTo(cx - dx, y)
    g.lineTo(cx + dx, y)
    g.arc(cx, cy, r, ang, Math.PI - ang, false)
    g.closePath()
  } else {
    roundRectPath(g, x, y, w, h, [3, 3, 10, 10])
  }
}

function drawCanvasCard(g, c, x, y, w, h, artImg, orbImg, theme, upgraded) {
  const rMeta = RARITY[c.r] || RARITY.Common
  const u = +upgraded
  const changed = u && cardChanged(c)
  const costChanged = u && c.c[0] !== c.c[1]
  const titleText = c.d[en][0] + (changed ? ' +' : '')
  const typeText = (TYPE_LABELS[c.t] || [c.t, c.t])[en]
  const noStr = c.no != null ? String(c.no).padStart(3, '0') : ''
  const isAncient = c.r === 'Ancient'

  g.save()
  g.translate(x, y)

  // Outer dark card body
  roundRectPath(g, 0, 0, w, h, 14)
  g.fillStyle = '#141019'
  g.fill()

  // Metallic rarity frame
  const pOuter = 4
  const rimGrad = g.createLinearGradient(0, 0, w, h)
  if (rMeta.rim.length === 4) {
    rimGrad.addColorStop(0, rMeta.rim[0])
    rimGrad.addColorStop(0.38, rMeta.rim[1])
    rimGrad.addColorStop(0.68, rMeta.rim[2])
    rimGrad.addColorStop(1, rMeta.rim[3])
  } else {
    rimGrad.addColorStop(0, rMeta.rim[0])
    rimGrad.addColorStop(0.5, rMeta.rim[1])
    rimGrad.addColorStop(1, rMeta.rim[2])
  }
  roundRectPath(g, pOuter, pOuter, w - pOuter * 2, h - pOuter * 2, 11)
  g.fillStyle = rimGrad
  g.fill()

  // Inner card body (full-art illustration for Ancient, dark plum for standard)
  const pInner = 7
  const bodyW = w - pInner * 2
  const bodyH = h - pInner * 2
  roundRectPath(g, pInner, pInner, bodyW, bodyH, 8.5)
  g.fillStyle = isAncient ? '#14101c' : theme.body
  g.fill()

  if (isAncient) {
    g.save()
    roundRectPath(g, pInner, pInner, bodyW, bodyH, 8.5)
    g.clip()
    drawCoverImage(g, artImg, pInner, pInner, bodyW, bodyH)
    const scrim = g.createLinearGradient(0, pInner, 0, pInner + bodyH)
    scrim.addColorStop(0, 'rgba(12,9,20,0.22)')
    scrim.addColorStop(0.22, 'rgba(12,9,20,0.02)')
    scrim.addColorStop(0.44, 'rgba(12,9,20,0.08)')
    scrim.addColorStop(0.60, 'rgba(14,10,22,0.70)')
    scrim.addColorStop(0.80, 'rgba(13,9,21,0.88)')
    scrim.addColorStop(1, 'rgba(11,8,18,0.94)')
    g.fillStyle = scrim
    g.fillRect(pInner, pInner, bodyW, bodyH)
    g.restore()
  }

  const ix = pInner + 4
  const iw = w - ix * 2

  // Title banner
  const bx = ix
  const by = pInner + 4
  const bw = iw
  const bh = Math.round(h * 0.118)
  const bGrad = g.createLinearGradient(0, by, 0, by + bh)
  bGrad.addColorStop(0, theme.b1)
  bGrad.addColorStop(1, theme.b2)
  g.save()
  if (isAncient) g.globalAlpha = 0.86
  roundRectPath(g, bx, by, bw, bh, [5, 8, 8, 5])
  g.fillStyle = bGrad
  g.fill()
  g.restore()
  roundRectPath(g, bx, by, bw, bh, [5, 8, 8, 5])
  g.lineWidth = 1.4
  g.strokeStyle = rMeta.solid
  g.stroke()

  // Title text
  let tSize = 15.5
  const maxTitleW = bw - 48
  while (tSize > 9.5) {
    g.font = `700 ${tSize}px "Yadon Sans","Microsoft YaHei",sans-serif`
    if (g.measureText(titleText).width <= maxTitleW) break
    tSize -= 0.8
  }
  const titleCx = bx + 38 + (bw - 42) / 2
  const titleCy = by + bh / 2 + 1
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.lineWidth = 3.2
  g.lineJoin = 'round'
  g.strokeStyle = '#1b121e'
  g.strokeText(titleText, titleCx, titleCy)
  g.fillStyle = changed ? '#79ff9d' : '#fff8ea'
  g.fillText(titleText, titleCx, titleCy)

  // Card art (boxed type-specific clip for standard cards; full-bleed already drawn for Ancient)
  const ax = ix
  const ay = by + bh + 2
  const aw = iw
  const ah = Math.round(h * 0.425)
  if (!isAncient) {
    g.save()
    traceArtShape(g, c.t, ax, ay, aw, ah)
    g.clip()
    g.fillStyle = '#12101a'
    g.fillRect(ax, ay, aw, ah)
    drawCoverImage(g, artImg, ax, ay, aw, ah)
    g.restore()
    traceArtShape(g, c.t, ax, ay, aw, ah)
    g.lineWidth = 3.8
    g.lineJoin = 'round'
    g.strokeStyle = '#140f19'
    g.stroke()
    g.lineWidth = 2.1
    g.strokeStyle = rimGrad
    g.stroke()
  }

  // Energy orb (overlapping top-left)
  const orbSize = Math.round(w * 0.24)
  if (orbImg) g.drawImage(orbImg, -3, -3, orbSize, orbSize)
  g.font = `700 ${Math.round(orbSize * 0.56)}px "Yadon Sans","Microsoft YaHei",sans-serif`
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.lineWidth = 4
  g.strokeStyle = '#1b121e'
  g.strokeText(String(c.c[u]), -3 + orbSize / 2, -2 + orbSize / 2)
  g.fillStyle = costChanged ? '#79ff9d' : '#fffbe8'
  g.fillText(String(c.c[u]), -3 + orbSize / 2, -2 + orbSize / 2)

  // Type pill
  const pw = Math.round(w * 0.4)
  const ph = 21
  const px = (w - pw) / 2
  const py = ay + ah - ph / 2
  const pGrad = g.createLinearGradient(0, py, 0, py + ph)
  pGrad.addColorStop(0, rMeta.pill[0])
  pGrad.addColorStop(1, rMeta.pill[1])
  roundRectPath(g, px, py, pw, ph, ph / 2)
  g.fillStyle = pGrad
  g.fill()
  g.lineWidth = 2
  g.strokeStyle = '#18121d'
  g.stroke()
  g.font = '700 11.5px "Yadon Sans","Microsoft YaHei",sans-serif'
  g.fillStyle = '#19141f'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText(typeText, w / 2, py + ph / 2 + 0.5)

  // Description text (auto-fit)
  const descTop = py + ph + 5
  const footY = h - pInner - 11
  const descAvailH = footY - 10 - descTop
  const descMaxW = iw - 12
  const runs = tokenizeRuns(c, upgraded)
  let fSize = en ? 11.2 : 12.2
  let lines = []
  while (fSize >= 7.8) {
    lines = layoutRichLines(g, runs, descMaxW, fSize)
    if (lines.length * (fSize * 1.34) <= descAvailH) break
    fSize -= 0.6
  }
  const lineH = fSize * 1.34
  const totalH = lines.length * lineH
  let ly = descTop + Math.max(0, (descAvailH - totalH) / 2) + fSize * 0.55
  g.textAlign = 'left'
  g.textBaseline = 'middle'
  for (const ln of lines) {
    if (ly > footY - 8) break
    let lx = (w - ln.width) / 2
    for (const item of ln.items) {
      g.font = `${item.bold ? '700 ' : ''}${fSize}px "Yadon Sans","Microsoft YaHei",sans-serif`
      if (isAncient) {
        g.lineWidth = 2.6
        g.strokeStyle = 'rgba(10,7,18,0.9)'
        g.strokeText(item.text, lx, ly)
      }
      g.fillStyle = item.color
      g.fillText(item.text, lx, ly)
      lx += item.width
    }
    ly += lineH
  }

  // Footer (rarity + optional multi + design number)
  const footParts = [en ? rMeta.en : rMeta.zh]
  if (c.multi) footParts.push(tr('联机', 'Co-op'))
  if (noStr) footParts.push(noStr)
  g.font = '700 10.5px "Yadon Sans","Microsoft YaHei",sans-serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  if (isAncient) {
    g.lineWidth = 2.4
    g.strokeStyle = 'rgba(10,7,18,0.9)'
    g.strokeText(footParts.join('  '), w / 2, footY)
  }
  g.fillStyle = rMeta.text
  g.fillText(footParts.join('  '), w / 2, footY)

  g.restore()
}

el('share').onclick = async () => {
  const visList = visibleCards()
  const visSet = new Set(visList.map(c => c.id))
  const state = rows.map(r => r.filter(id => visSet.has(id)))
  const totalRanked = state.flat().length
  if (!totalRanked) {
    alert(tr('请先把卡牌放入榜单。', 'Please place at least one card on the board first.'))
    return
  }

  const btn = el('share')
  btn.disabled = true
  try {
    if (document.fonts?.ready) await document.fonts.ready
    const hero = currentHero()
    const theme = THEMES[hero.id] || THEMES.columbina
    const tierLabels = TIER_NAMES[en]
    const w = 200
    const h = 280
    const gap = 12
    const padX = 14
    const padY = 12
    const tagW = 176
    const headerH = 98
    const cols = Math.min(10, Math.max(6, ...state.map(a => a.length)))
    const rowHeights = state.map(a => Math.max(1, Math.ceil(a.length / cols)) * (h + gap) - gap + padY * 2)

    const cv = document.createElement('canvas')
    cv.width = tagW + padX * 2 + cols * w + (cols - 1) * gap
    cv.height = headerH + rowHeights.reduce((a, b) => a + b + 4, 0) + 8
    const g = cv.getContext('2d')

    // Preload images
    const [iconImg, orbImg, ...cardImgs] = await Promise.all([
      loadImage(hero.icon),
      loadImage(hero.orb),
      ...state.flat().map(id => loadImage(cardById.get(id)?.a))
    ])
    const artById = new Map()
    state.flat().forEach((id, i) => artById.set(id, cardImgs[i]))

    // Background
    g.fillStyle = '#17161e'
    g.fillRect(0, 0, cv.width, cv.height)
    const glow = g.createRadialGradient(140, 0, 20, 140, 0, 520)
    glow.addColorStop(0, theme.glow)
    glow.addColorStop(1, 'transparent')
    g.fillStyle = glow
    g.fillRect(0, 0, cv.width, headerH + 140)

    // Header bar
    let hx = 28
    if (iconImg) {
      g.imageSmoothingEnabled = false
      g.drawImage(iconImg, hx, 19, 60, 60)
      g.imageSmoothingEnabled = true
      hx += 74
    }
    g.textBaseline = 'middle'
    g.textAlign = 'left'
    g.font = '700 40px "Yadon Sans","Microsoft YaHei",sans-serif'
    g.fillStyle = '#fcf6ef'
    g.fillText(hero.name[en], hx, 50)
    const nameW = g.measureText(hero.name[en]).width
    g.fillStyle = theme.gold
    g.fillText('  ' + tr('从夯到拉', 'Tier List'), hx + nameW, 50)

    const badges = []
    if (showMulti) badges.push(tr('含联机牌', 'Co-op'))
    if (showUp) badges.push(tr('升级+', 'Upgraded+'))
    const rightText = tr(`已排 ${totalRanked} / ${visList.length}`, `Ranked ${totalRanked} / ${visList.length}`) +
      (badges.length ? '  ·  ' + badges.join(' · ') : '')
    g.textAlign = 'right'
    g.font = '700 24px "Yadon Sans","Microsoft YaHei",sans-serif'
    g.fillStyle = '#d5ccd6'
    g.fillText(rightText, cv.width - 28, 52)

    // Tiers
    let y = headerH
    for (let i = 0; i < 5; i++) {
      const rh = rowHeights[i]
      g.fillStyle = i % 2 ? '#202028' : '#282833'
      g.fillRect(0, y, cv.width, rh)
      g.fillStyle = TIER_COLORS[i]
      g.fillRect(0, y, tagW, rh)

      g.fillStyle = '#221a22'
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.font = '700 42px "Yadon Sans","Microsoft YaHei",sans-serif'
      g.fillText(tierLabels[i], tagW / 2, y + rh / 2 - 12)
      g.font = '700 18px "Yadon Sans","Microsoft YaHei",sans-serif'
      g.fillStyle = '#221a22b0'
      g.fillText(String(state[i].length), tagW / 2, y + rh / 2 + 28)

      state[i].forEach((id, j) => {
        const c = cardById.get(id)
        const cx = tagW + padX + (j % cols) * (w + gap)
        const cy = y + padY + Math.floor(j / cols) * (h + gap)
        drawCanvasCard(g, c, cx, cy, w, h, artById.get(id), orbImg, theme, showUp)
      })
      y += rh + 4
    }

    await new Promise((resolve, reject) => {
      try {
        cv.toBlob(blob => {
          if (!blob) { reject(new Error('toBlob returned null')); return }
          downloadBlob(blob, tr('从夯到拉.png', 'tier-list.png'))
          resolve()
        }, 'image/png')
      } catch (err) {
        reject(err)
      }
    })
  } catch (err) {
    if (location.protocol === 'file:') {
      alert(tr(
        '离线双击打开（file://）时浏览器会限制导出本地图片画布。\n请通过在线 Wiki 站点或本地 HTTP 服务打开以使用「导出图片」，排榜与 JSON 保存不受影响。',
        'Browser security blocks PNG export when opened directly via file://.\nUse the online Wiki or a local HTTP server to export PNGs (ranking and JSON save work offline).'
      ))
    } else {
      alert(tr('导出图片失败：', 'Export failed: ') + (err?.message || err))
    }
  } finally {
    btn.disabled = false
  }
}

render()
