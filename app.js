const $=s=>document.querySelector(s), q=$('#q'), modal=$('dialog')
let en=Number(localStorage.getItem('yadon-lang')==='1'),h='',tab='cards',up=false,filters={},limit=40
const tr=(zh,eng)=>en?eng:zh, esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const common={id:'common',name:['原版','Base game']},hero=id=>id==='common'?common:heroes.find(x=>x.id===id),label=x=>hero(x.h).name[en],data=x=>x.d[en]
const tabs={cards:'卡牌图鉴',relics:'遗物',potions:'药水',terms:'关键词',powers:'能力与状态',qa:'常见问题',all:'全部结果'}
const english={cards:'Cards',relics:'Relics',potions:'Potions',terms:'Keywords',powers:'Powers',qa:'Q&A',all:'All results'}
const types={Attack:'攻击',Skill:'技能',Power:'能力',Status:'状态',Curse:'诅咒',Basic:'基础',Common:'普通',Uncommon:'罕见',Rare:'稀有',Ancient:'先古',Token:'衍生',Starter:'初始',Shop:'商店',Event:'事件'}
const translate=t=>tr(types[t]||t,t)
qa.forEach(([h,z,a,e,b],i)=>entries.push({h,id:h+'-qa-'+i,k:'qa',d:[[z,a,''],[e,b,'']],c:[]}))
entries.sort((a,b)=>[...heroes,common].indexOf(hero(a.h))-[...heroes,common].indexOf(hero(b.h)))
for(const x of entries){
 x.group=({card_keywords:'terms',static_hover_tips:'terms',orbs:'powers'})[x.k]||x.k
 x.search=[...x.d.flat(),...hero(x.h).name,x.id].join(' ').toLowerCase()
}
const terms=entries.filter(x=>x.group==='terms'||x.group==='powers')
const termMap={}
function definitions(){
 for(const y of [...heroes,common]){
  const list=terms.filter(x=>(x.h===y.id||x.h==='common')&&!data(x)[0].includes('◇')&&data(x)[0].length>1).sort((a,b)=>data(b)[0].length-data(a)[0].length)
  const map=new Map()
  for(const x of list)if(!map.has(data(x)[0])&&(x.id!=='common-channel'||y.id==='layla'||y.id==='common'))map.set(data(x)[0],x)
  termMap[y.id]=map
 }
 for(const x of entries){
  const map=new Map(termMap[x.h])
  for(const word of x.gold?.[en]||[]){
   if(map.has(word))continue
   const match=entries.find(t=>t.h===x.h&&t.k==='cards'&&data(t)[0]===word)||terms.find(t=>data(t)[0]===word)
   map.set(word,match)
  }
  if(x.h!=='common')map.set('⚡',termMap.common.get(en?'Energy':'能量'))
  // 放入轨道 and 进入轨道 refer to 轨道, not the 入轨 trigger.
  const pattern=Array.from(map.keys()).sort((a,b)=>b.length-a.length).map(s=>s==='入轨'?'入轨(?!道)':s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|')
  x.map=map
  x.re=new RegExp(en?'(?<![a-zA-Z])('+pattern+')(?![a-zA-Z])':'('+pattern+')','g')
 }
}
function fmt(x,str,interactive=true){
 return str.split(x.re).map((s,i)=>{
  if(!(i%2))return !interactive?esc(s):esc(s).replace(/\d+(?:\.\d+)?%?/g,'<b class="number">$&</b>')
  const t=x.map.get(s)
  return interactive&&t&&t!==x?`<mark tabindex="0" role="link" data-def="${t.id}">${esc(s)}</mark>`:`<span class="gold">${esc(s)}</span>`
 }).join('')
}
function effect(x,u){
 if(!u||!x.diff)return fmt(x,data(x)[1])
 const [pieces,deleted]=x.diff[en]
 const changes=pieces.map(([green,value])=>green?`<span class="gain">${fmt(x,value)}</span>`:fmt(x,value)).join('')
 return changes+deleted.map(t=>`<span class="removed gain">${tr('已移除','Removed')}　<del>${esc(t.replace(/^[。.\s]+/,''))}</del></span>`).join('')
}
function badges(x){
 if(!['cards','relics','potions'].includes(x.k))return ''
 const paths={Attack:'M4 20 18 6M13 5l7-2-2 7L9 18l-4-4 8-9ZM3 12l9 9',Skill:'M12 2 21 6v5q0 6-9 11-9-5-9-11V6Z M12 7v10',Power:'M13 2 4 14h7l-1 8 10-13h-8Z',Status:'M4 12h16M12 4v16',Curse:'M5 5l14 14M5 19 19 5'}
 return `<div class="badges">${x.t&&x.k==='cards'?`<span class="type ${x.t}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[x.t]}"/></svg>${translate(x.t)}</span>`:''}<span class="rarity ${x.r}">${translate(x.r)}</span></div>`
}
function cost(x,u){
 return `<b class="${u&&x.c[0]!==x.c[1]?'gain':''}">${esc(x.c[u])}</b>`
}
function drawHeader(){
 document.documentElement.lang=en?'en':'zh-CN'
 $('#lang').textContent=en?'中文':'EN'
 const tl=$('#tiers-link')
 if(tl){tl.href=h&&h!=='common'?`./tiers.html?hero=${h}`:'./tiers.html';tl.querySelector('span').textContent=tr('从夯到拉','Tier List')}
 q.placeholder=tr('搜索卡牌、遗物、药水、效果或问答','Search cards, relics, potions, effects or Q&A')
 q.setAttribute('aria-label',q.placeholder)
 if(compact.matches)q.placeholder=tr('搜索图鉴和问答','Search the Wiki')
 $('#headline').innerHTML=`<div><small>SLAY THE SPIRE II &nbsp; / &nbsp; MOD ARCHIVE</small><h1>${tr('角色模组图鉴','Character Compendium')}</h1></div><button id="all" aria-pressed="${!h}">✧ &nbsp;${tr('全部角色','All characters')}</button>`
 $('#heroes').innerHTML=heroes.map(y=>`<button class="hero ${y.id}" data-h="${y.id}" aria-pressed="${y.id===h}"><img alt="" src="${y.pic}"><span><small>${y.name[1]}</small><strong>${y.name[0]}</strong><em>${entries.filter(x=>x.h===y.id&&x.k==='cards').length} ${tr('张卡牌','cards')}</em></span></button>`).join('')
 $('#bio').innerHTML=h&&h!=='common'?'<strong>♥ '+hero(h).hp+'　·　v'+hero(h).version+'</strong>　'+esc(hero(h).bio[en])+'<div>'+tr('起始牌组　','Starting deck　')+entries.filter(x=>x.h===h&&x.start).map(x=>'<button data-open="'+x.id+'">'+esc(data(x)[0])+' × '+x.start+'</button>').join('')+'</div>':''
 $('footer').textContent=tr('◇ 表示随局面变化或暂未解析的数值。图鉴展示基础效果，实际结算以游戏为准。','◇ marks variable or unresolved values. Effects are shown before combat modifiers. Check the game for final results.')
}
function select(key,name,values){
 if(compact.matches)name=({t:tr('类型','Type'),c:tr('费用','Cost'),r:tr('稀有度','Rarity')})[key]
 return `<select aria-label="${name}" data-field="${key}"><option value="">${name}</option>${values.map(v=>`<option value="${v}" ${filters[key]===v?'selected':''}>${esc(translate(v))}</option>`).join('')}</select>`
}
function render(){
 const searching=q.value.trim().toLowerCase(),words=searching.split(/\s+/)
 let list=entries.filter(x=>(!h||x.h===h||x.h==="common")&&words.every(w=>x.search.includes(w)))
 $('nav').innerHTML=Object.keys(tabs).filter(k=>k!=='all'||searching).sort((a,b)=>Number(b==='all')-Number(a==='all')).map(k=>`<button data-tab="${k}" aria-pressed="${k===tab}">${(en?english:tabs)[k]} <i>${k==='all'?list.length:list.filter(x=>x.group===k).length}</i></button>`).join('')
 if(tab!=='all')list=list.filter(x=>x.group===tab)
 const cards=tab==='cards',relic=tab==='relics',potion=tab==='potions'
 const options=cards?select('t',tr('全部类型','All types'),['Attack','Skill','Power','Status','Curse'])+select('c',tr('全部费用','All costs'),['0','1','2','3+','X','—']):''
 const rarity=cards||relic||potion?select('r',tr('全部稀有度','All rarities'),cards?['Basic','Common','Uncommon','Rare','Ancient','Token','Curse']:relic?['Starter','Common','Uncommon','Rare','Ancient','Shop','Event']:['Common','Uncommon','Rare']):''
 for(const [k,v] of Object.entries(filters))if(v)list=list.filter(x=>k==='c'?(v==='3+'?Number(x.c[+up])>=3:x.c[+up]===v):x[k]===v)
 const widget=$('#upgrade')
 widget.hidden=!cards
 widget.setAttribute('aria-pressed',String(up))
 widget.querySelector('span').textContent=tr('显示升级','Upgraded')
 $('#filters').innerHTML=options+rarity+`<span>${list.length} ${tr('条结果','results')}</span>`
 $('#grid').className=cards?'cards':'rows'
 $('#grid').innerHTML=list.slice(0,limit).map(x=>{
 const card=x.k==='cards',u=+(card&&up&&cards),d=data(x),changed=d[1]!==d[2]||x.c[0]!==x.c[1]
 const meta=[label(x),tab==='all'?(en?english:tabs)[x.group]:''].filter(Boolean).join(' · ')
 return `<article class="${x.h} ${x.k} ${x.r||''}" data-id="${x.id}">
 ${x.a?`<div class="art"><img loading="lazy" src="${x.a}" alt="">${card?cost(x,u):''}</div>`:''}
 <div class="copy">${badges(x)}<small>${meta}</small>
 <h2><button class="${u&&changed?'gain':''}" data-open="${x.id}">${esc(d[0])}${u&&changed?' +':''}</button></h2>
 <p>${effect(x,u)}</p></div></article>`
 }).join('')+(list.length>limit?`<button id="more">${tr('加载更多','Show more')} ↓</button>`:list.length?'':`<div id="empty">${tr('没有匹配的条目','No matches')}　<button id="reset">${tr('清空筛选','Reset')}</button></div>`)
}
function detail(){
 const x=entries.find(x=>x.id===location.hash.slice(1))
 $('#tip').hidden=true
 if(!x){modal.close();return}
 const d=data(x),card=x.k==='cards',changed=card&&(d[1]!==d[2]||x.c[0]!==x.c[1])
 const linked=[...new Set((d.slice(1).join(' ').match(x.re)||[]).map(s=>x.map.get(s)).filter(y=>y&&y!==x))]
 const ref=['terms','powers'].includes(x.group)
 $('#detail').innerHTML=`<button id="close" aria-label="${tr('关闭','Close')}">×</button><div class="intro ${x.k}">${x.a?`<img src="${x.a}" alt="">`:''}<div><small>${label(x)}</small><h2>${esc(d[0])}</h2>${badges(x)}</div></div><div class="compare">${(changed?[0,1]:[0]).map(u=>`<div>${card?`<strong>${u?tr('升级后','Upgraded'):tr('基础','Base')}　${cost(x,u)} ⚡</strong>`:''}<p>${effect(x,u)}</p></div>`).join('')}</div>
 ${card&&!changed?`<p>${tr('未检出费用或文本变化。部分衍生牌无法升级。','No text or cost change detected. Some generated cards cannot be upgraded.')}</p>`:''}
 ${d.join('').includes('◇')?`<p>${esc($('footer').textContent)}</p>`:''}
 ${linked.length?'<hr>'+linked.map(y=>`<p><button data-open="${y.id}">${esc(data(y)[0])} ↗</button>　${fmt(y,data(y)[1])}</p>`).join(''):''}
 <hr>${ref?`<button data-related="${x.id}">${tr('查找关联条目','Find related entries')}</button>`:''} <button id="share">${tr('复制链接','Copy link')}</button>`
 if(!modal.open)modal.showModal()
 modal.scrollTop=0
}
function toggleUpgrade(){
 // Keep the visible row stable even when earlier cards change height.
 const anchors=[...document.querySelectorAll('#grid article')].map(el=>({
  id:el.dataset.id,rect:el.getBoundingClientRect()
 })).filter(({rect})=>rect.bottom>0&&rect.top<innerHeight)
 const center=(innerHeight+$('#toolbar').offsetHeight)/2
 const distance=({rect})=>Math.abs(rect.top+rect.height/2-center)
 anchors.sort((a,b)=>distance(a)-distance(b))
 up=!up
 if(filters.c){
  render()
 }else{
  $('#upgrade').setAttribute('aria-pressed',String(up))
  for(const el of document.querySelectorAll('#grid article')){
   const x=entries.find(t=>t.id===el.dataset.id),d=data(x)
   const changed=d[1]!==d[2]||x.c[0]!==x.c[1]
   const title=el.querySelector('h2 button')
   title.classList.toggle('gain',up&&changed)
   title.textContent=d[0]+(up&&changed?' +':'')
   el.querySelector('.art b').outerHTML=cost(x,+up)
   el.querySelector('p').innerHTML=effect(x,+up)
  }
 }
 for(const {id,rect} of anchors){
  const card=document.querySelector('#grid [data-id="'+id+'"]')
  if(card){
   window.scrollBy(0,card.getBoundingClientRect().top-rect.top)
   break
  }
 }
}
function reset(k){tab=k;filters={};limit=40;render()}
function closeModal(){history.replaceState(null,'',location.href.split('#')[0]);detail()}
document.addEventListener('click',async e=>{
 const b=e.target.closest('button,article,mark')
 if(e.target===modal){if(!e.target.closest('#detail'))closeModal();return}
 if(!b)return
 let a=b.dataset
 if(a.open||a.id||a.def){location.hash=a.open||a.id||a.def;return}
 if(a.related){const x=entries.find(t=>t.id===a.related);closeModal();if(x.h!=='common')h=x.h;q.value=data(x)[0].replaceAll('◇','');drawHeader();reset('all');return}
 if(a.h||b.id==='all'){h=a.h===h?'':a.h||'';drawHeader();limit=40;render()}
 if(a.tab)reset(a.tab)
 if(b.id==='upgrade')toggleUpgrade()
 if(b.id==='more'){limit+=40;render()}
 if(b.id==='close')closeModal()
 if(b.id==='lang'){en=1-en;localStorage.setItem('yadon-lang',en);definitions();drawHeader();render()}
 if(b.id==='reset'){q.value='';h='';drawHeader();reset('cards')}
 if(b.id==='share'){try{await navigator.clipboard.writeText(location.href);b.textContent=tr('已复制','Copied')}catch{prompt(tr('复制链接','Copy link'),location.href)}}
})
document.addEventListener('change',e=>{if(e.target.dataset.field){filters[e.target.dataset.field]=e.target.value;limit=40;render()}})
q.oninput=()=>reset(q.value.trim()?'all':'cards')
document.onkeydown=e=>{if(e.key==="Enter"&&e.target.matches("mark"))e.target.click();if(e.key==='/'&&!modal.open&&document.activeElement!==q){e.preventDefault();q.focus()}}
modal.onscroll=()=>$('#tip').hidden=true
modal.oncancel=e=>{e.preventDefault();closeModal()}
window.onhashchange=detail
function hint(e){
 const m=e.target.closest('mark'),tip=$('#tip')
 if(!m){tip.hidden=true;return}
 ;(modal.open?modal:document.body).append(tip)
 const entry=entries.find(x=>x.id===m.dataset.def),r=m.getBoundingClientRect()
 const [title,description]=data(entry)
 tip.innerHTML=esc(title)+'\n'+fmt(entry,description,false)
 tip.hidden=false
 tip.style.left=Math.max(8,Math.min(innerWidth-tip.offsetWidth-10,r.left))+'px'
 tip.style.top=(r.bottom+tip.offsetHeight+12<innerHeight?r.bottom+7:r.top-tip.offsetHeight-7)+'px'
}
document.onmouseover=hint;document.addEventListener('focusin',hint);document.onscroll=()=>$('#tip').hidden=true
const compact=matchMedia('(max-width:560px)')
compact.addEventListener('change',()=>{drawHeader();render()})
definitions();drawHeader();render();detail()







