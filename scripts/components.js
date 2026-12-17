// fastener · 共用交互组件。修改后运行 python scripts/sync.py。
window.Fastener=(()=>{
'use strict'
const reduce=matchMedia('(prefers-reduced-motion:reduce)'),reducedMotion=reduce
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v))
const el=(host,tag,cls,content)=>{const n=element(host,tag,content);if(cls)n.className=cls;return n}
const attrs=(n,a)=>{for(const [k,v] of Object.entries(a))n.setAttribute(k,v);return n}
const colors=['#89c9ff','#80dfb5','#c3a1ff','#ffbc76']

function element(host,tag,value){
 const el=document.createElement(tag);el.textContent=value??'';host.append(el);return el;
}
function pointerAxis(value,anchors,mouse,cap=8){
 if(!mouse)return value;
 const i=anchors.findIndex(t=>t>=value);
 if(i<=0)return value;
 const gap=anchors[i]-anchors[i-1],d=value-anchors[i-1];
 const bias=Math.min(cap,.07*gap);
 return anchors[i-1]+Math.max(0,d-bias)*gap/(gap-bias);
}
function snapAxis(){
 let home=-1,selected=-1,back=null;
 const reset=(i=-1)=>{home=selected=i;back=null;return [i,0]};
 function at(x,stops){
  if(!stops.length)return reset();
  if(x<=stops[0])return reset(0);
  if(x>=stops.at(-1))return reset(stops.length-1);
  const r=stops.findIndex(t=>t>=x),l=r-1,w=stops[r]-stops[l];
  const {lockRadius:a,switchRadius:b}=pullBand(w);
  if(x-stops[l]<=a)return reset(l);
  if(stops[r]-x<=a)return reset(r);
  if(home!==l&&home!==r){
   if(home<0)return reset(x-stops[l]<=stops[r]-x?l:r);
   reset(home<l?l:r);
  }
  const delta=x-stops[home],d=Math.abs(delta);
  if(d>b){back=null;selected=home===l?r:l;return [selected,0]}
  if(selected!==home){selected=home;back=d;return [home,0]}
  if(back!==null&&d<=back){back=d;return [home,0]}
  back=null;
  const u=(d-a)/(b-a);
  return [home,Math.sign(delta)*u*(2-u)];
 }
 return {at,reset};
}
function pullBand(width){
 // Scale both absolute limits for small marks and tightly spaced rows.
 const scale=Math.min(1,width/198);
 // Distances from the year center, in SVG units.
 const bounded=(value,min,max)=>Math.max(min,Math.min(max,value));
 return {
  lockRadius:bounded(width*.14,28*scale,40*scale),
  switchRadius:bounded(width*.30,60*scale,94*scale)
 };
}
function gridMotion(){
 const horizontal=snapAxis(),vertical=snapAxis();
 return {horizontal,vertical,reset(){horizontal.reset();vertical.reset()}};
}

const svgNode=(parent,tag,attrs={},content)=>{
 const n=document.createElementNS('http://www.w3.org/2000/svg',tag);
 for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);
 if(content!=null)n.textContent=content;
 parent.append(n);return n;
};
const textAt=(p,x,y,s,cls='',anchor='start')=>svgNode(p,'text',{x,y,class:cls,'text-anchor':anchor},s);
const svgPosition=(svg,e)=>new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());
const ring=(p,x,y,r,color,w=5)=>svgNode(p,'circle',{cx:x,cy:y,r,fill:'white',stroke:color,'stroke-width':w});
const stops=(n,step,start=0)=>Array.from({length:n},(_,i)=>start+i*step);

const markColors={blue:'#89c9ff',mint:'#80dfb5',lilac:'#c3a1ff',yellow:'#f9e2af',pink:'#f5b4de'}
 function highlight(target,{tone='blue',active=true,expand=false}={}){
  target.classList.add('inkMark')
  target.style.setProperty('--mark-color',markColors[tone]||markColors.blue)
  target.toggleAttribute('data-lit',active)
  target.toggleAttribute('data-grow',expand)
  return target
 }
 // 横排、纵排、分组与下拉共用数据和选择状态。列表内的事件不传给翻页器。
 let serial=0
 function list(host,{items,layout='row',focus=0,tone='mint',field='选项',prefix=false,onDismiss},change=()=>{}){
  const labels=items.map(t=>typeof t==='string'?t:t.label)
  const id='choices-'+(++serial),drop=layout==='dropdown',signal=new AbortController()
  const box=attrs(el(host,'div',drop?'picker fList':'fList '+layout),{role:'group','aria-label':field})
  const opener=drop?el(box,'button',''):null
  const panel=drop?attrs(el(box,'ul',''),{id,role:'listbox','aria-label':field}):box
  let selected=focus,pre=focus
  const groups=new Map()
  if(drop){
   panel.tabIndex=-1;panel.hidden=true
   attrs(opener,{'aria-haspopup':'listbox','aria-expanded':'false','aria-controls':id})
  }
  const nodes=labels.map((name,i)=>{
   let parent=panel
   if(layout==='grouped'){
    const group=items[i].group||'其他'
    if(!groups.has(group)){
     const col=attrs(el(panel,'div','cluster'),{role:'group','aria-label':group})
     el(col,'small','',group);groups.set(group,col)
    }
    parent=groups.get(group)
   }
   const item=el(parent,drop?'li':'button','')
   if(drop){
    attrs(item,{id:id+'-'+i,role:'option'})
    item.onpointerenter=e=>{if(e.pointerType!=='touch')preview(i,false)}
   }
   el(item,'span','',name)
   item.onclick=()=>{
    setIndex(i)
    if(drop)close(true)
    change(i,items[i])
   }
   return item
  })
  function setIndex(i){
   if(!nodes[i])return
   selected=pre=i
   nodes.forEach((b,k)=>{
    b.setAttribute(drop?'aria-selected':'aria-pressed',String(k===i))
    if(!drop){b.tabIndex=k===i?0:-1;highlight(b.firstElementChild,{active:k===i,tone})}
   })
   if(drop){
    opener.textContent=(prefix?field+'　':'')+labels[i]
    opener.setAttribute('aria-label',field+'，'+labels[i])
    if(!panel.hidden)preview(i)
   }
  }
  function preview(i,scroll=true){
   pre=clamp(i,0,nodes.length-1)
   nodes.forEach((x,j)=>x.classList.toggle('preview',j===pre&&pre!==selected))
   panel.setAttribute('aria-activedescendant',nodes[pre].id)
   if(scroll){
    const a=nodes[pre]
    if(a.offsetTop<panel.scrollTop||a.offsetTop+a.offsetHeight>panel.scrollTop+panel.clientHeight)panel.scrollTop=a.offsetTop-(panel.clientHeight-a.offsetHeight)/2
   }
  }
  function open(){
   panel.hidden=false;opener.setAttribute('aria-expanded','true')
   const b=box.getBoundingClientRect(),r=box.closest('main')?box.closest('main').getBoundingClientRect():{top:0,bottom:innerHeight,height:innerHeight}
   const result=box.closest('.options')?.parentElement.querySelector('.result')
   const up=!result&&b.top-r.top>r.bottom-b.bottom
   panel.style.top=up?'auto':'100%';panel.style.bottom=up?'100%':'auto'
   const limit=result?Math.max(45,result.getBoundingClientRect().top-b.bottom-4):up?b.top-r.top:r.bottom-b.bottom
   const line=nodes[0].getBoundingClientRect().height
   const pad=parseFloat(getComputedStyle(panel).paddingTop)*2
   const room=Math.min(r.height/3,limit)
   panel.style.maxHeight=Math.min(room,Math.min(6,Math.max(1,Math.floor((room-pad+.1)/line)))*line+pad+.1)+'px'
   panel.style.left=b.left<innerWidth/2?'0':'auto'
   panel.style.right=b.left<innerWidth/2?'auto':'0'
   panel.focus({preventScroll:true});preview(selected)
  }
  function close(restore=false){
   if(!drop)return
   panel.hidden=true;opener.setAttribute('aria-expanded','false')
   if(restore)opener.focus({preventScroll:true})
  }
  if(drop){
   opener.onclick=()=>panel.hidden?open():close()
   panel.onwheel=e=>e.stopPropagation()
   document.addEventListener('pointerdown',e=>{
    if(!panel.hidden&&!box.contains(e.target)){
     close()
     if(!e.target.closest('button,a,nav,.fList,input,textarea,select')){e.preventDefault();onDismiss?.()}
    }
   },{capture:true,signal:signal.signal})
   document.addEventListener('focusin',e=>{if(!panel.hidden&&!box.contains(e.target))close()},{signal:signal.signal})
   window.addEventListener('resize',()=>close(),{signal:signal.signal})
  }
  box.onkeydown=e=>{
   if(e.altKey||e.metaKey||e.ctrlKey||e.isComposing)return
   if(e.key==='Tab'){if(drop&&!panel.hidden)close(true);return}
   if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Escape','Home','End','Enter',' '].includes(e.key))return
   e.stopPropagation();e.preventDefault()
   if(e.key==='Escape'){if(drop)close(true);else nodes[selected].focus({preventScroll:true});return}
   if(drop&&panel.hidden){open();return}
   if(['Enter',' '].includes(e.key)){(drop?nodes[pre]:e.target.closest('button'))?.click();return}
   const order=drop?nodes:[...box.querySelectorAll('button')]
   const idx=drop?pre:order.indexOf(e.target.closest('button'))
   const next=e.key==='Home'?0:e.key==='End'?order.length-1:clamp(idx+(['ArrowUp','ArrowLeft'].includes(e.key)?-1:1),0,order.length-1)
   if(drop)preview(next)
   else order[next].focus()
  }
  setIndex(focus)
  return {box,nodes,opener,select:setIndex,close,destroy(){signal.abort();box.remove()}}
 }

// 第 00 页只呈现章节入口，条目的 start 直接对应正文的页码。
function contents(host,chapters,label='目录'){
 host.replaceChildren()
 host.classList.add('fContents')
 host.setAttribute('role','navigation');host.setAttribute('aria-label',label)
 for(const {title,start,color} of chapters){
  if(!Number.isInteger(start)||start<1)continue
  const a=element(host,'a','');a.href='#'+start
  const mark=highlight(element(a,'span',title))
  if(color)mark.style.setProperty('--mark-color',color)
  element(a,'small',String(start).padStart(2,'0'))
 }
}
// 图表、表格在焦点内先处理读数。翻页只消费未被控件接收的键和滚动手势。
function navigation(pager,current,select,{replay,language,escape}={}){
 const ignore=e=>e.defaultPrevented||e.isComposing||e.ctrlKey||e.metaKey||e.altKey||
  e.target.closest?.('input,textarea,select,[contenteditable]:not([contenteditable=false])')||document.querySelector('dialog[open]')
 const stage=()=>document.querySelector('main.active')||document.querySelector('main')
 let grid
 function guides(){
  if(document.body.classList.contains('clean'))return
  if(!grid){
   grid=svgNode(stage(),'svg',{id:'layoutGrid',viewBox:'0 0 20 20',preserveAspectRatio:'none',
     'aria-hidden':true,focusable:false,fill:'none',stroke:'#1e66f5','stroke-width':1})
   for(const start of [1,2]){
    let d=''
    for(let i=start;i<20;i+=2)d+='M'+i+' 0V20M0 '+i+'H20'
    svgNode(grid,'path',{d,opacity:start===1 ? .145 : .34,'vector-effect':'non-scaling-stroke'})
   }
   svgNode(grid,'rect',{width:20,height:20,opacity:.65,'vector-effect':'non-scaling-stroke'})
   window.addEventListener('slidechange',()=>stage().append(grid))
  }
  grid.classList.toggle('visible')
 }
 function go(i){
  pager.collapse()
  select(i)
 }
 window.addEventListener('keydown',e=>{
  if(ignore(e))return
  const k=e.key.toLowerCase()
  if(k==='escape'){
   if(escape?.())return
   pager.collapse();document.activeElement?.blur?.()
   return
  }
  const action=k==='g'?guides:k==='l'?language:k==='r'?replay:null
  if(action){e.preventDefault();if(!e.repeat)action();return}
  if(getSelection()?.isCollapsed===false)return
  let dest
  if(/^[0-9]$/.test(k)){
   dest=pager.pageIndex(+k)
   if(dest<0)return
  }else if(k==='home')dest=0
  else if(k==='end')dest=pager.last
  else if(k===' '||k==='enter'){
   if(e.target.closest?.('button,a,summary,[role=button],[role=slider],[role=combobox]'))return
   dest=current()+(e.shiftKey?-1:1)
  }else if(['arrowright','arrowdown','pagedown','d','s'].includes(k))dest=current()+1
  else if(['arrowleft','arrowup','pageup','a','w'].includes(k))dest=current()-1
  else return
  e.preventDefault()
  if(!e.repeat)go(dest)
 })
 // 横纵轴取主方向。长目录和下拉框保留自己的滚动，普通图表和表格允许翻页。
 let last=-Infinity,sum=0,turned=false
 window.addEventListener('wheel',e=>{
  if(ignore(e)||e.buttons||getSelection()?.isCollapsed===false)return
  const delta=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY
  if(!delta)return
  for(const n of e.composedPath()){
   if(n===document.body)break
   if(!(n instanceof HTMLElement))continue
   if(n.scrollHeight>n.clientHeight+1&&/auto|scroll/.test(getComputedStyle(n).overflowY))return
   if(n.scrollWidth>n.clientWidth+1&&/auto|scroll/.test(getComputedStyle(n).overflowX))return
  }
  if(e.cancelable)e.preventDefault()
  const now=performance.now()
  if(now-last>165||sum*delta<0){sum=0;turned=false}
  last=now
  sum+=delta*(e.deltaMode===1?24:e.deltaMode===2?400:1)
  if(!turned&&Math.abs(sum)>=18){turned=true;go(current()+Math.sign(sum))}
 },{passive:false})
}

// 只在粉底的反白副本中分开排字，原刻度的内容、定位和命中区保持不变。
function pinkLabel(node){
 const svg=node.namespaceURI==='http://www.w3.org/2000/svg'
 const parts=node.textContent.split(/(\p{Nd}+)/u)
 node.style.fontWeight='400'
 node.replaceChildren(...parts.map((text,i)=>{
  if(i%2===0)return text
  const digits=document.createElementNS(node.namespaceURI,svg?'tspan':'span')
  digits.style.fontWeight='600';digits.textContent=text
  return digits
 }))
 return node
}
function pager(paging,examples,select){
 // 目录独占 00，正文从 01 起。未设目录的文稿仍从 01 起。
 const first=examples[0]?.type==='toc'?0:1
 const pageNo=i=>String(i+first).padStart(2,'0')
 const pageIndex=n=>Number.isInteger(n)&&n>=first&&n<examples.length+first?n-first:-1
 const address={pageNo,pageIndex,hash:i=>i+first===0?'#00':'#'+(i+first),
  fromHash:()=>Math.max(0,pageIndex(Number(location.hash.slice(1))))}
 // 仅在目录本页隐藏导航，正文展开时仍可选择 00 返回。
 function setPage(i){
  const wasHidden=paging.hidden
  paging.hidden=i+first===0||examples.length===1
  return wasHidden||paging.hidden
 }
 const bar=paging.querySelector('.pager'),thumb=bar.querySelector('span')
 let current=0
// 菜单随章节和页数自动重建。
const numbers=examples.map((t,i)=>{
 const b=document.createElement('button');
 b.textContent=pageNo(i);
 b.setAttribute('aria-label','第 '+pageNo(i)+' 页 '+t.title);
 b.onfocus=()=>{if(b.matches(':focus-visible'))expand(i)};
 bar.append(b);return b;
});
// 位置用一个页码的宽度作单位。临界阻尼保留折返时的速度，不越过终点反复弹跳。
const last=numbers.length-1;
// 先用参考线内的可用宽度收紧间距。短文稿仍用默认的 4cqw。
if(numbers.length>21){
 const step=86/numbers.length
 paging.style.right='calc(var(--side) - 1.5cqw - '+(step/2)+'cqw + 1ch)'
 for(const item of [thumb,...numbers])item.style.width=step+'cqw'
}
if(numbers.length>32){
 // 长文稿沿用下拉列表，保持可点击的字号和间距。
 bar.hidden=true;bar.style.display='none'
 paging.classList.add('longDeck')
 const menu=list(paging,{layout:'dropdown',field:'跳转到页面',items:numbers.map(n=>n.textContent)},i=>select(i))
 for(const [i,node] of menu.nodes.entries())node.firstElementChild.textContent=numbers[i].getAttribute('aria-label')
 return {...address,numbers,last,update(i){
  current=i
  if(setPage(i))menu.close()
  menu.select(i)
  numbers.forEach((n,k)=>n.setAttribute('aria-current',i===k?'page':'false'))
 },collapse:()=>menu.close(),get expanded(){return false},get choice(){return current}}
}
const spring=x=>({x,v:0,to:x});
const digits=numbers.map((el,i)=>({el,i,pos:spring(last),alpha:spring(0)}));
const cursor={el:thumb,i:0,pos:spring(last),alpha:spring(0)};
const parts=[...digits,cursor];
const spread=spring(0);
let expanded=false,choice=-1,frame=0,stamp=0;
function advance(s,dt,k){
 const delta=s.x-s.to,c=s.v+k*delta,f=Math.exp(-k*dt);
 s.x=s.to+(delta+c*dt)*f;
 s.v=(s.v-k*c*dt)*f;
 if(Math.abs(s.x-s.to)<.001&&Math.abs(s.v)<.04){s.x=s.to;s.v=0}
 return s.x!==s.to||s.v!==0;
}
function paint(now){
 const dt=reduce.matches?1:Math.max(0,(now-stamp)/1000);
 stamp=now;
 let moving=advance(spread,dt,38);
 // 展开时先拉开字距，收回时在字形相碰前淡出。
 const t=Math.min(1,Math.max(0,(spread.x-.34)/.43));
 const visibility=t*t*(3-2*t);
 for(const part of parts){
  const {el,pos,alpha,i}=part;
  moving=advance(pos,dt,part===cursor?48:38)||moving;
  moving=advance(alpha,dt,expanded?35:46)||moving;
  el.style.transform='translateX('+((pos.x-i)*100)+'%)';
  el.style.opacity=Math.min(1,Math.max(0,alpha.x))*(part===cursor||i===current||part.passing?1:visibility);
 }
 frame=moving?requestAnimationFrame(paint):0;
}
function preview(i,direction=0,initial=false){
 choice=i;
 spread.to=expanded?1:0;
 for(const digit of digits){
  const {el,i:j,pos,alpha}=digit;
  digit.passing=!expanded&&direction!==0;
  const visible=expanded||j===current;
  // 翻页时只让新旧两个数字交接，跨页和首尾循环也不闪过中间页。
  if(alpha.x<.001&&alpha.v===0){
   pos.x=last+(!expanded&&j===current?direction*.72:0);
   pos.v=0;
  }
  pos.to=expanded?j:last+(j===current?0:-direction*.72);
  alpha.to=visible?1:0;
  el.classList.toggle('chosen',i===j);
 }
 cursor.pos.to=expanded?i:last;
 cursor.alpha.to=expanded?1:0;
 if(initial||reduce.matches){
  cancelAnimationFrame(frame);
  const now=performance.now();stamp=now-1000;paint(now);
 }else if(!frame){
  stamp=performance.now();frame=requestAnimationFrame(paint);
 }
}
function expand(i){
 if(expanded&&choice===i)return;
 expanded=true;paging.classList.add('open');preview(i);
}
function collapse(){
 if(!expanded)return;
 expanded=false;paging.classList.remove('open');preview(current);
}
function pageAt(e){
 const r=bar.getBoundingClientRect();
 return Math.max(0,Math.min(last,Math.floor((e.clientX-r.left)/r.width*numbers.length)));
}
paging.onpointerenter=paging.onpointermove=e=>{
 if(e.pointerType!=='touch')expand(pageAt(e));
};
paging.onpointerleave=e=>{if(e.pointerType!=='touch')collapse()};
paging.onpointercancel=collapse;
paging.onfocusout=e=>{if(!paging.contains(e.relatedTarget))collapse()};
paging.onclick=e=>{
 if(!expanded&&e.detail){expand(current);return}
 const i=e.detail?pageAt(e):numbers.indexOf(e.target);
 if(i>=0)select(i);
 if(e.pointerType==='touch')collapse();
};
 function update(i,direction,initial){
  current=i
  const reset=setPage(i)
  if(paging.hidden){expanded=false;paging.classList.remove('open')}
  preview(i,direction,initial||reset)
  numbers.forEach((b,j)=>b.setAttribute('aria-current',i===j?'page':'false'))
 }
 return {...address,numbers,last,update,collapse,expand,get expanded(){return expanded},get choice(){return choice}}
}

// 按表头和数据所需的宽度排短表，长列可继续使用完整的版心。
function sizeTable(table){
 const head=table.tHead
 if(!head||head.rows.length!==1)return
 const n=head.rows[0].cells.length
 const sheet=table.closest('.sheet')
 if(n>7||sheet.matches('.dense,.wide,.pair,.slim'))return
 const full=sheet.closest('main[data-kind="table"]')||sheet.parentElement?.style.width==='86cqw'
 if(!full)return
 const span=Math.min(10,Math.max(3,Math.round(n*1.25)))
 table.classList.add('fMeasure')
 table.style.setProperty('--table-measure',(span*8.6)+'cqw')
}
function fillRows(table,page){
 const body=table.tBodies[0]||table.createTBody()
 body.replaceChildren()
 page.rows.forEach((values,r)=>{
  const tr=body.insertRow();
  values.forEach((value,c)=>{
   const td=element(tr,'td',value);
   if(page.highlights?.some(([i,j])=>i===r&&j===c))td.className='focus';
  });
 });
}
function renderTable(page,sheetHost,canvas){
 const table=element(sheetHost,'table'),head=table.createTHead().insertRow();
 for(const h of page.columns)element(head,'th',h).scope='col';
 fillRows(table,page)
 sizeTable(table)
 return tableReader(table,page.caption,canvas)
}
function tableReader(table,caption,canvas){
 const rows=[...table.tBodies[0].rows],heads=[...table.tHead.rows],grid=[];
 for(const tr of heads){
  const r=tr.sectionRowIndex;grid[r]??=[];let c=0;
  for(const th of tr.cells){
   while(grid[r][c])c++;
   for(let j=r;j<r+th.rowSpan;j++){grid[j]??=[];for(let i=c;i<c+th.colSpan;i++)grid[j][i]=th}
   c+=th.colSpan;
  }
 }
 for(const tr of rows)for(const td of tr.cells){
  if(!td.firstElementChild){const s=document.createElement('span');s.textContent=td.textContent;td.replaceChildren(s)}
 }
 const motion=gridMotion(),sheet=table.closest('.sheet');
 const reader=document.createElement('i');
 reader.className='reader';reader.hidden=true;reader.setAttribute('aria-hidden','true');sheet.append(reader);
 let active=null;
 function place(cell){
  const span=cell?.querySelector('span');
  if(!span||cell.tagName!=='TD'){reader.hidden=true;return}
  const box=span.getBoundingClientRect(),base=sheet.getBoundingClientRect();
  const x=box.left-base.left-box.height*.14;
  const y=box.top-base.top+box.height*.04;
  Object.assign(reader.style,{width:(box.width*.5+box.height*.14)+'px',height:box.height*.5+'px',transform:'translate('+x+'px,'+y+'px)',translate:'0px 0px'});
  reader.hidden=false;
 }
 function read(cell){
  if(active===cell)return;
  active=cell;place(cell);
  table.classList.toggle('reading',!!cell);
  const columns=cell?.tagName==='TH'?grid.flatMap(row=>row.flatMap((th,i)=>th===cell?[i]:[])):[cell?.cellIndex];
  const lit=new Set(grid.flatMap(row=>columns.map(i=>row[i])));
  for(const tr of rows)for(const td of tr.cells){
   if(cell&&(tr===cell.parentNode||columns.includes(td.cellIndex)||td.cellIndex===0))lit.add(td);
  }
  for(const el of table.querySelectorAll('td,th')){
   el.classList.toggle('lit',lit.has(el));el.classList.toggle('target',el===cell);
  }
 }
 table.tabIndex=0;
 table.setAttribute('aria-label',caption||sheet.querySelector('h2')?.textContent||document.querySelector('h1')?.textContent||'');
 function follow(e){
  if(e.pointerType==='touch'&&!e.isPrimary)return;
  const hit=document.elementFromPoint(e.clientX,e.clientY)?.closest('td,th');
  if(!hit||!table.contains(hit)){clear();return}
  const base=table.getBoundingClientRect(),scale=canvas?1600/canvas.getBoundingClientRect().width:1376/base.width;
  // Collapse the printed value and the space for the pointer tip into one
  // stable target. Apply both thresholds in the gap between adjacent targets.
  const em=parseFloat(getComputedStyle(table).fontSize);
  function track(axis,els,h){
   const p=h?e.clientX:e.clientY;
   const bands=Array.from(els,el=>{
    const box=el.getBoundingClientRect();
    const text=el.querySelector('td span')??(el.tagName==='TD'?el.firstElementChild:null);
    if(!text||e.pointerType!=='mouse'){
     const mid=h?box.left+box.width/2:box.top+box.height/2;
     return [mid,mid];
    }
    const b=text.getBoundingClientRect();
    return h?[b.left,Math.min(box.right,b.right+.28*em)]
            :[b.top,Math.min(box.bottom,b.bottom+.18*em)];
   });
   const anchors=bands.map(([,end])=>end*scale);
   const i=bands.findIndex(([,end])=>p<=end);
   if(i<0)return axis.reset(bands.length-1);
   if(!i||p>=bands[i][0])return axis.reset(i);
   const prev=bands[i-1][1],u=(p-prev)/(bands[i][0]-prev);
   return axis.at(anchors[i-1]+u*(anchors[i]-anchors[i-1]),anchors);
  }
  const [r,dy]=track(motion.vertical,table.rows,false);
  const row=table.rows[r];
  const cells=r<heads.length?[...new Set(grid[r])]:[...row.cells];
  const [c,dx]=track(motion.horizontal,cells,true);
  read(cells[c]);
  reader.style.translate=(dx*5/scale)+'px '+(dy*3/scale)+'px';
 }
 function clear(){motion.reset();read(null)}
 table.onpointermove=table.onpointerdown=follow;
 table.onpointerleave=e=>{if(e?.pointerType!=='touch')clear()};table.onpointercancel=table.onblur=clear;

 table.onfocus=e=>{if(table.matches(':focus-visible')&&!active)read(rows[0].cells[1]||rows[0].cells[0])};
 table.onkeydown=e=>{
  motion.reset();if(e.key==='Escape'){e.preventDefault();e.stopPropagation();clear();table.blur();return}
  if(!e.key.startsWith('Arrow'))return;
  e.preventDefault();e.stopPropagation();
  let r=Math.max(0,rows.indexOf(active?.parentNode)),c=active?.cellIndex??1;
  r+=Number(e.key==='ArrowDown')-Number(e.key==='ArrowUp');
  c+=Number(e.key==='ArrowRight')-Number(e.key==='ArrowLeft');
  read(rows[Math.max(0,Math.min(rows.length-1,r))].cells[Math.max(0,Math.min(rows[0].cells.length-1,c))]);
 };
 return clear;
}

const linePointRadius=6,lineReadRadius=8.05;
function lineGlider(svg,layer,bases,color,peaks=null){
 const dot=document.createElementNS('http://www.w3.org/2000/svg','circle');
 for(const [k,v] of Object.entries({class:'read-dot',fill:color,stroke:'none','stroke-width':0,'aria-hidden':true,'pointer-events':'none',visibility:'hidden'}))dot.setAttribute(k,v);
 layer.append(dot);
 const pts=bases.map(e=>({x:+e.getAttribute('cx'),y:+e.getAttribute('cy'),r:+e.getAttribute('r')+Number(e.getAttribute('stroke-width')||0)/2,clip:e.getAttribute('clip-path'),tr:e.getAttribute('transform')}));
 const reduce=matchMedia('(prefers-reduced-motion: reduce)');
 let now=-1,goal=-1,frame=0,from=-1,born=0;
 function ease(t){
  // 和滑块一致的 cubic-bezier(.2,.85,.3,1)。
  let lo=0,hi=1;
  for(let n=0;n<13;n++){
   const u=(lo+hi)/2,v=1-u;
   if(u*(.6*v*v+.9*u*v+u*u)<t)lo=u;else hi=u;
  }
  const u=(lo+hi)/2,v=1-u;
  return u*(2.55*v*v+3*u*v+u*u)
 }
 // 精确重合时暂停绘制被覆盖的底点，避免缩放后两层抗锯齿边缘叠色。
 let covered=null;
 function coverBase(next){
  if(covered===next)return;
  if(covered)covered.removeAttribute('visibility');
  covered=next;
  if(covered)covered.setAttribute('visibility','hidden')
 }
 function place(v){
  if(v<0){
   coverBase(null);now=-1;dot.setAttribute('visibility','hidden');
   if(peaks)for(const ring of peaks)if(ring)ring.setAttribute('visibility','visible');
   return
  }
  v=Math.min(v,pts.length-1);
  if(Math.abs(v-Math.round(v))<.000001)v=Math.round(v);
  now=v;
  const i=Math.floor(v),k=Math.ceil(v),a=pts[i],b=pts[k],t=v-i;
  const at=key=>a[key]+(b[key]-a[key])*t;
  dot.setAttribute('cx',at('x'));dot.setAttribute('cy',at('y'));dot.setAttribute('r',at('r')*lineReadRadius/linePointRadius);
  coverBase(i===k?bases[i]:null);
  const near=t<.5?a:b;
  const clip=Math.min(t,1-t)<.012?near.clip:null;
  if(clip)dot.setAttribute('clip-path',clip);else dot.removeAttribute('clip-path');
  if(near.tr)dot.setAttribute('transform',near.tr);else dot.removeAttribute('transform');
  if(peaks)peaks.forEach((ring,j)=>{if(ring)ring.setAttribute('visibility',Math.abs(v-j)<.105?'hidden':'visible')});
  dot.setAttribute('visibility','visible')
 }
 function tick(stamp){
  const t=Math.min(1,Math.max(0,(stamp-born)/135));
  place(t>=1?goal:from+(goal-from)*ease(t));
  frame=t>=1?0:requestAnimationFrame(tick)
 }
 if(window.filmDrivesPoints)(svg.readPositions??=[]).push(position=>{
  if(goal>=0&&!reduce.matches)place(position)
 });
 return i=>{
  if(i===goal)return;
  if(frame){cancelAnimationFrame(frame);frame=0}
  goal=i;
  if(i<0||now<0||reduce.matches||window.filmDrivesPoints){place(i);return}
  from=now;born=performance.now();frame=requestAnimationFrame(tick)
 }
}
function sharePointSpace(svg,pairs,make){
 let id=0;
 const serial=++clipIndex;
 const defs=make(svg,'defs',{});
 for(const pair of pairs){
  if(pair.length!==2)continue;
  const [a,b]=pair.slice().sort((u,v)=>u.y-v.y);
  if(b.y-a.y>=25)continue;
  const mid=(a.y+b.y)/2;
  for(const [i,q] of [a,b].entries()){
   const name='point-clip-'+serial+'-'+(++id);
   const clip=make(defs,'clipPath',{id:name,clipPathUnits:'userSpaceOnUse'});
   make(clip,'rect',{x:q.x-18,y:mid+(i?0:-40),width:36,height:40});
   for(const item of q.marks)if(item)item.setAttribute('clip-path','url(#'+name+')')
  }
 }
}

// 把横轴下方的留白交给同一张图。命中区在图形后面，随 SVG 缩放，永远不画出来。
function columnZone(svg,xs,padding=62){
 if(xs.length<2)return
 const {width,height}=svg.viewBox.baseVal
 const left=Math.max(0,xs[0]-Math.max(46,(xs[1]-xs[0])/2))
 const right=Math.min(width,xs.at(-1)+Math.max(52,(xs.at(-1)-xs.at(-2))/2))
 const target=svgNode(svg,'rect',{class:'fColumnZone',x:left,y:0,width:right-left,height:height+padding,
  fill:'transparent',stroke:'none','pointer-events':'all','aria-hidden':'true'})
 svg.prepend(target)
 svg.style.overflow='visible'
 return target
}
function bindAxis(g,stops,home,draw,clear,keep=false){
 const lower=g.classList.contains('fPairs')?66:Math.min(62,g._axisRoom??62)
 columnZone(g,stops,lower)
 g._stops=stops
 const move=snapAxis();let index=home;
 function set(i,d=0){index=i;draw(i,d)}
 function reset(){move.reset();if(keep)draw(index,0);else{index=home;clear()}}
 function follow(e){
  if(e.pointerType==='touch'&&!e.isPrimary)return;
  const {x}=svgPosition(g,e);
  set(...move.at(pointerAxis(x,stops,e.pointerType==='mouse'),stops))
 }
 g.onpointerdown=g.onpointermove=follow;
 g.onpointerleave=e=>{if(e?.pointerType!=='touch')reset()};g.onpointercancel=g.onblur=reset;
 g.onfocus=()=>{if(g.matches(':focus-visible'))set(index)};
 g.onkeydown=e=>{
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();reset();g.blur();return}
  if(!/^Arrow/.test(e.key))return;
  e.preventDefault();e.stopPropagation();move.reset();
  set(Math.max(0,Math.min(stops.length-1,index+(['ArrowDown','ArrowLeft'].includes(e.key)?-1:1))))
 };
}
function synchronize(...views){
 for(const {g,xs} of views)bindAxis(g,xs,xs.length-1,(i,d)=>views.forEach(v=>v.paint(i,d)),()=>views.forEach(v=>v.paint(-1)))
}

function interact(svg,count,render,locate){
 let index=-1;
 const motion=gridMotion();
 const set=(i,x=0,y=0,position)=>{
  if(i<0){motion.reset();motion.base=null}
  if(index!==i){index=i;render(i)}
  position?.();
  for(const mark of svg.querySelectorAll('.elastic'))mark.style.translate=x+'px '+y+'px';
 };
 svg.tabIndex=0;
 svg.onpointermove=svg.onpointerdown=e=>{
  if(e.pointerType==='touch'&&!e.isPrimary)return;
  const p=svgPosition(svg,e);
  p.mouse=e.pointerType==='mouse';
  set(...locate(p,motion));
 };
 svg.onpointerleave=e=>{if(e?.pointerType!=='touch')set(-1)};
 svg.onpointercancel=svg.onblur=()=>set(-1);
 svg.onfocus=()=>{if(svg.matches(':focus-visible'))set(0)};
 svg.onkeydown=e=>{
  motion.reset();if(e.key==='Escape'){e.preventDefault();e.stopPropagation();set(-1);svg.blur();return}
  if(!['ArrowLeft','ArrowRight','ArrowDown','ArrowUp'].includes(e.key))return;
  e.stopPropagation();e.preventDefault();set(Math.max(0,Math.min(count-1,index+(['ArrowLeft','ArrowDown'].includes(e.key)?-1:1))));
 };
 render(-1);
 return ()=>set(-1);
}

const pointRamps = {
 blue:   ['#3073a7','#89c9ff','#d4ebff','#ffffff'],
 mint:   ['#208471','#80dfb5','#cff4e3','#ffffff'],
 violet: ['#7656a3','#c3a1ff','#e9dcff','#ffffff'],
 apricot:['#e19747','#ffbc76','#ffe3c4','#ffffff']
};
function pointCore(color){
 const hex=String(color).toLowerCase();
 const key=({'#16283b':'#3073a7','#3979b5':'#3073a7','#369b82':'#208471'})[hex]||hex;
 for(const ramp of Object.values(pointRamps)){
  const i=ramp.indexOf(key);
  if(i>=0)return ramp[Math.min(i+1,ramp.length-1)]
 }
 return color
}
function scatter(svg,d,{palette=['#3073a7','#e19747'],plain=false}={}){
 const textAt=(p,x,y,v,cls,anchor='start')=>{
  const n=svgNode(p,'text',{x,y:plain?y:y-5,class:plain?cls||'':cls==='caption'?'small':'readLabel','text-anchor':anchor},v)
  if(!plain)n.setAttribute('dominant-baseline','central')
  return n
 }
 const ring=(p,cx,cy,r,color,w)=>svgNode(p,'circle',{cx,cy,r,stroke:color,'stroke-width':w,fill:plain?'white':pointCore(pointCore(color))})
 const X=v=>100+v/d.xMax*1136,Y=v=>460-v/d.yMax*404;
 textAt(svg,66,502,'0','caption','end');
 for(let j=1;j<=4;j++){
  textAt(svg,X(d.xMax*j/4),502,d.xMax*j/4,'caption','middle');
  textAt(svg,66,Y(d.yMax*j/4)+6,d.yMax*j/4,'caption','end');
 }
 textAt(svg,30,19,d.yLabel+'（'+d.yUnit+'）','caption');
 textAt(svg,1370,502,d.xLabel+'（'+d.xUnit+'）','caption','end');
 const points=d.points.map(([a,b],i)=>{
  const x=X(a),y=Y(b),g=svgNode(svg,'g',{class:'sample'});
  const featured=(d.featured||[]).includes(i);
  const dot=ring(g,x,y,10,featured?palette[1]:palette[0],5);
  g.setAttribute('aria-label',a+d.xUnit+'，'+b+d.yUnit);
  return {x,y,g,dot,a,b,featured};
 });
 const halo={'paint-order':'stroke',stroke:'white','stroke-width':9,'stroke-linejoin':'round','pointer-events':'none'};
 const defaults=svgNode(svg,'g',{...halo,class:'sample'});
 for(const j of (d.featured||[])){
  const {x,y,b}=points[j],left=x>1030;
  textAt(defaults,x+(left?-24:24),y+7,b+' '+d.yUnit,'',left?'end':'start');
 }
 svg.classList.add('scatter');
 const cursor=svgNode(svg,'g',{'pointer-events':'none'});
 const local=svgNode(cursor,'g');
 svgNode(local,'circle',{class:'read-dot',r:12.5,cx:0,cy:0,fill:'var(--coral,var(--pink))',stroke:'none','aria-hidden':true});
 const label=textAt(svgNode(local,'g',halo),0,7,'');label.style.fontWeight='400';
 const centers=points.map(q=>{
  const gap=Math.min(...points.filter(t=>t!==q).map(t=>Math.hypot(q.x-t.x,q.y-t.y)));
  const pad=Math.min(7,.105*gap);
  return {x:q.x+pad,y:q.y+pad*.75};
 });
 // Let the initial commit(-1) hide the cursor and paint the featured points.
 // 切换目的地时从屏幕上的当前位置继续。圆点的半径和底色都保持不变。
 let active=null,frame=0,x=0,y=0,shown=false;
 function travel(q){
  if(frame){cancelAnimationFrame(frame);frame=0}
  const put=(px,py,amount,ink)=>{
   x=px;y=py;
   cursor.setAttribute('transform','translate('+px+' '+py+')');
   local.style.opacity=amount;label.style.opacity=ink
  };
  if(!q){cursor.style.display='none';shown=false;return}
  cursor.style.display='';
  const first=!shown,sx=first?q.x:x,sy=first?q.y:y,start=performance.now();
  shown=true;
  if(reducedMotion.matches){put(q.x,q.y,1,1);return}
  function fly(time){
   const t=Math.max(0,Math.min(1,(time-start)/(first?115:135)));
   const u=1-(1-t)**3;
   const ink=first?1:1-(1-Math.max(0,(t-.22)/.78))**2;
   put(sx+(q.x-sx)*u,sy+(q.y-sy)*u,first?u:1,ink);
   if(t<1)frame=requestAnimationFrame(fly);
   else{frame=0;put(q.x,q.y,1,1)}
  }
  fly(start)
 }
 function commit(i){
  if(active===i)return;
  active=i;
  const q=points[i];
  travel(q);
  if(!q)return;
  const left=q.featured?q.x<=1030:q.x>1030||(d.featured||[]).some(j=>{
   const other=points[j];
   return Math.abs(other.y-q.y)<30&&other.x>q.x&&other.x-q.x<225;
  });
  label.setAttribute('x',left?-24:24);
  label.setAttribute('text-anchor',left?'end':'start');
  label.textContent=q.featured?q.a+' '+d.xUnit:q.a+' '+d.xUnit+'　'+q.b+' '+d.yUnit;
 }
 // Project onto the pair of stops along the pointer direction.
 return interact(svg,points.length,commit,(p,m)=>{
  const sites=p.mouse?centers:points;
  const distance=q=>Math.hypot(p.x-q.x,p.y-q.y);
  const nearest=sites.reduce((k,q,j)=>distance(q)<distance(sites[k])?j:k,0);
  function lock(i){
   m.base=i;m.horizontal.reset(0);
   return [i];
  }
  if(distance(sites[nearest])>76)return [-1];
  if(m.base==null||distance(sites[m.base])>150)return lock(nearest);
  const a=sites[m.base],r=distance(a);
  if(r<1)return lock(m.base);
  const ux=(p.x-a.x)/r,uy=(p.y-a.y)/r;
  let next=-1,best=Infinity;
  sites.forEach((q,j)=>{
   if(j===m.base)return;
   const dx=q.x-a.x,dy=q.y-a.y,w=Math.hypot(dx,dy);
   if(!w)return;const alignment=(dx*ux+dy*uy)/w;
   if(alignment>.88&&w/alignment<150&&w/alignment<best){
    best=w/alignment;next=j;
   }
  });
  if(nearest!==m.base&&nearest!==next)return lock(nearest);
  if(next<0)return lock(m.base);
  if(distance(sites[next])<=pullBand(best).lockRadius)return lock(next);
  const [k,t]=m.horizontal.at(r,[0,best]);
  const selected=k===1?next:m.base;
  return [selected];
 });

}

function units(svg,d){
 svg.classList.add('units');
 function symbol(g,x,y,color){
  ring(g,x,y,13,color,7).setAttribute('color',color);
 }
 const total=d.rows.reduce((n,r)=>n+r[1],0);
 const count=10,gap=Math.min(50,450/(Math.ceil(total/count)-1)),left=105;
 let k=0;
 const indices=[];
 const groups=d.rows.map(([name,n],i)=>{
  const g=svgNode(svg,'g',{class:'sample'});
  const y=93+i*112;
  for(let j=0;j<n;j++,k++){
   indices.push(i);
   symbol(g,left+(k%count)*gap,48+Math.floor(k/count)*gap,colors[i]);
  }
  symbol(g,793,y-9,colors[i]);
  textAt(g,840,y,name,'label');
  textAt(g,1230,y,n+' '+(d.unit||''),'number','end');

  return g;
 });
 const cursor=svgNode(svg,'circle',{r:16.5,fill:'var(--coral)',class:'elastic','pointer-events':'none'});
 const xs=stops(count,gap,left),ys=stops(Math.ceil(total/count),gap,48),legend=stops(groups.length,112,84);
 return interact(svg,groups.length,i=>{
  groups.forEach((g,j)=>g.classList.toggle('selected',i===j));
  cursor.style.display=i<0?'none':'';
  if(i>=0)cursor.style.transform='translate(793px,'+legend[i]+'px)';
 },(p,m)=>{
  const key=p.x>740&&p.x<1350&&p.y>29&&p.y<484;
  if(!key&&(p.x<left-gap/2||p.x>xs.at(-1)+gap/2||p.y<23||p.y>ys.at(-1)+gap/2))return [-1];
  if(m.key!==key){m.reset();m.key=key}
  const vertical=key?legend:ys;
  const [r,dy]=m.vertical.at(pointerAxis(p.y,vertical,p.mouse,6),vertical);
  const [c,dx]=key?[0,0]:m.horizontal.at(pointerAxis(p.x,xs,p.mouse),xs);
  const index=key?r:indices[r*count+c]??-1;
  return [index,dx*3,dy*3,()=>{
   if(index>=0)cursor.style.transform='translate('+(key?793:xs[c])+'px,'+(key?legend[r]:ys[r])+'px)';
  }];
 });
}

function pie(svg,{ticks,rows,total,rest='其余',focus=0,palette=colors}){
 const regions=rows.map(([name],i)=>[name,palette[i]])
 regions.push([rest,'#c7cfd6'])
 const data=ticks.map((year,j)=>{
  const values=rows.map(r=>r[1][j])
  return {year,shares:[...values,Math.max(0,total-values.reduce((a,b)=>a+b,0))].map(v=>v/total)}
 })
 svg.classList.add('fPie')
 svg.setAttribute('text-anchor','middle')
 const pie=svgNode(svg,'g',{transform:'translate(570 249)'});
 const parts=regions.map(([name,color])=>{
  const g=svgNode(pie,'g',{class:'piece'});
  const path=svgNode(g,'path',{stroke:color,'stroke-width':6,fill:'none','stroke-linejoin':'bevel'});
  const label=svgNode(g,'g',{});
  svgNode(label,'text',{y:-7,'font-size':18},name);
  const value=svgNode(label,'text',{y:26,class:'percent'});
  return {path,label,value};
 });
 function smooth(t){
  t=Math.max(0,Math.min(1,t));
  return t*t*(3-2*t);
 }
 function draw(values){
  const radius=220;
  const xy=(a,r)=>[r*Math.cos(a),r*Math.sin(a)];
  let start=-Math.PI/2-Math.PI*values[0];
  parts.forEach(({path,label,value},i)=>{
   const end=start+2*Math.PI*values[i],mid=(start+end)/2;
   const half=(end-start)/2;
   // Thin the closing wedge before its inset can push the tip up the arc.
   const fraction=values[i],closing=i===regions.length-1;
   const weight=smooth(fraction/(closing ? .075 : .04));
   const inset=6*weight,angle=Math.asin(inset/radius);
   path.style.opacity=String(weight);
   path.setAttribute('stroke-width',6*weight);
   label.style.opacity=String(closing?smooth((fraction-.063)/.04):smooth((fraction-.035)/.03));
   if(fraction<=1e-7){path.removeAttribute('d');start=end;return}
   if(fraction>=1-1e-7){
    path.setAttribute('d','M-220 0a220 220 0 1 1 440 0a220 220 0 1 1 -440 0')
    label.setAttribute('transform','translate(0 0)')
    start=end;return
   }
   const tip=xy(mid,Math.min(200,inset/Math.sin(half)));
   path.setAttribute('d','M'+tip+' L'+xy(start+angle,radius)+' A220 220 0 '+Number(end-start-2*angle>Math.PI)+' 1 '+xy(end-angle,radius)+' Z');
   const r=closing?Math.max(134,Math.min(176,134+(.18-values[i])*545)):Math.max(134,Math.min(182,134+(.16-values[i])*530));
   const narrow=i===0?1-smooth((fraction-.07)/.04):0;
   value.style.fontSize=(24-3*narrow)+'px';
   value.setAttribute('y',26-8*narrow);
   label.setAttribute('transform','translate('+xy(mid,r)+')');
   start=end;
  });
 }
 const last=data.length-1,step=330/last,stops=data.map((_,i)=>84+i*step),axis=snapAxis();
 const track=svgNode(svg,'g',{class:'years',role:'slider',tabindex:0,'aria-label':'年份','aria-orientation':'vertical','aria-valuemin':0,'aria-valuemax':last,transform:'translate(1011 0)'});
 svgNode(track,'rect',{x:-88,y:29,width:176,height:440,fill:'transparent'});
 const labels=data.map(({year},i)=>svgNode(track,'text',{class:'year',y:stops[i]+8},year));
 const inverse=svgNode(svg,'g',{transform:track.getAttribute('transform'),'pointer-events':'none'})
 const windowAt=inverseWindow(svg,inverse,labels,{x:-46,y:-23,width:92,height:46},'var(--coral)',true)
 let selected=-1,frame=0,visible=data[focus].shares;
 function select(i,pull=0){
  windowAt(stops[i]+pull*4);
  if(i===selected)return;
  const initial=selected<0;
  selected=i;
  track.setAttribute('aria-valuenow',i);
  track.setAttribute('aria-valuetext',data[i].year+' 年');
  const from=visible,to=data[i].shares;
  // Keep the outgoing label while the remaining area fades away.
  parts.forEach(({value},k)=>{
   if(to[k]>0)value.textContent=(100*to[k]).toFixed(1)+'%';
  });
  cancelAnimationFrame(frame);
  if(initial||reducedMotion.matches||document.hidden){visible=to;draw(to);return}
  const start=performance.now();
  const duration=from.at(-1)===0||to.at(-1)===0?235:185;
  function tick(now){
   const u=Math.min(1,Math.max(0,(now-start)/duration)),e=smooth(u);
   visible=u===1?to:from.map((v,k)=>v+(to[k]-v)*e);
   draw(visible);
   if(u<1)frame=requestAnimationFrame(tick);
  }
  frame=requestAnimationFrame(tick);
 }
 track.onpointermove=e=>{
  const p=svgPosition(svg,e);
  select(...axis.at(pointerAxis(p.y,stops,e.pointerType==='mouse'),stops));
 };
 track.onpointerdown=e=>{
  const p=svgPosition(svg,e);
  select(...axis.reset(Math.max(0,Math.min(last,Math.round((p.y-stops[0])/step)))));
 };
 track.onpointercancel=track.onpointerleave=()=>{axis.reset();select(selected)};
 track.onkeydown=e=>{
  const i={ArrowUp:selected-1,ArrowDown:selected+1,Home:0,End:last}[e.key];
  if(i===undefined)return;
  e.preventDefault();e.stopPropagation();select(...axis.reset(Math.max(0,Math.min(last,i))));
 };
 select(focus);
 return {select,destroy:()=>cancelAnimationFrame(frame)}
}

function calendar(cal,{year,counts,unit='篇',focus=-1},onChange=()=>{}){
 const el=(tag,cls,text)=>{const n=document.createElement(tag);n.className=cls;n.textContent=text??'';return n}
 let month=focus,values=counts,hover=-1,sliding=false,fills=[]
 const axis=snapAxis()
 cal.classList.add('fCalendar')
 const slider=cal.querySelector('#slider')||cal.appendChild(el('div',''))
 slider.setAttribute('aria-hidden','true');slider.classList.add('fWindow')
const periods=Array.from({length:13},(_,i)=>{
 const label=i===12?'往年':(i+1)+'月';
 const b=document.createElement('button');b.type='button';b.className=('period'+(i===12?' last':''));
 b.append(el('span','quantity'),el('span','bar'),el('span','month',label));cal.append(b);
 b.onclick=()=>{update(values,month===i?-1:i);onChange(month)};
 return b
});
// 白字固定在原刻度上，仅移动可见范围。
slider.replaceChildren(...periods.map(b=>pinkLabel(el('span','',b.lastChild.textContent))));
function update(counts,selected=month,paints=fills){
 fills=paints;
 values=counts;month=selected;
 const max=Math.max(1,...counts);
 periods.forEach((b,i)=>{
  const n=counts[i],sel=month===i;
  b.firstChild.textContent=n;
  b.style.setProperty('--h',n/max);b.disabled=!n&&!sel;
  b.children[1].style.setProperty('--period-fill',paints[i]||'');
  const description=(i<12?year+' 年 ':'')+b.lastChild.textContent+' '+n+' '+unit;
  b.setAttribute('aria-label',description);b.title=description+(sel?'，点击取消筛选':'');
  b.classList.toggle('active',sel);b.setAttribute('aria-pressed',sel)
 })
}
function clearSlider(){
 if(hover>=0)periods[hover].classList.remove('under');
 slider.style.opacity=0;axis.reset();hover=-1;sliding=false
}
cal.onpointermove=e=>{
 if(e.pointerType!=='mouse'||getComputedStyle(slider).display==='none')return;
 const base=cal.getBoundingClientRect(),scale=1376/base.width;
 const centers=periods.map(b=>b.offsetLeft+b.offsetWidth/2);
 const pos=e.clientX-base.left;
 const [i,u]=axis.at((pos-3)*scale,centers.map(c=>c*scale));
 if(i!==hover){
  if(hover>=0)periods[hover].classList.remove('under');
  hover=i;periods[i].classList.add('under');
 }
 const w=Math.min(periods[i].offsetWidth-3,periods[i].lastChild.offsetWidth+8);
 const mid=centers[i]+u*3;
 if(!sliding)slider.style.transition='none';
 slider.style.clipPath='inset(0 '+(base.width-mid-w/2)+'px 0 '+(mid-w/2)+'px)';
 if(!sliding){slider.offsetWidth;slider.style.transition='';sliding=true}
 slider.style.opacity=1
};
cal.onpointerleave=cal.onpointercancel=clearSlider;
 if(counts)update(counts)
 return {periods,clear:clearSlider,update}
}

function inverseWindow(svg,host,labels,rect,ink,vertical=false){
 const id='fastener-window-'+(++clipIndex)
 const clip=svgNode(svgNode(svg,'defs'),'clipPath',{id,clipPathUnits:'userSpaceOnUse'})
 const window=svgNode(clip,'rect',{...rect,class:'fWindowClip'})
 const layer=svgNode(host,'g',{'aria-hidden':true,'clip-path':'url(#'+id+')',class:'fInverse',opacity:0,'pointer-events':'none'})
 const {width,height}=svg.viewBox.baseVal
 const strip=vertical?{x:rect.x,y:0,width:rect.width,height}:{x:0,y:rect.y,width,height:rect.height}
 svgNode(layer,'rect',{...strip,fill:ink})
 for(const text of labels){
  const copy=text.cloneNode(true)
  copy.style.fill='white'
  pinkLabel(copy)
  layer.append(copy)
 }
 let active=false
 return position=>{
  if(position==null){active=false;layer.style.opacity=0;return}
  if(!active)window.style.transition='none'
  window.style.transform=vertical?'translateY('+position+'px)':'translateX('+position+'px)'
  if(!active){getComputedStyle(window).transform;window.style.transition=''}
  active=true
  layer.style.opacity=1
 }
}

function pairs(v,{labels,rows,max,unit='',digits=2},theme={}){
 const {blue='#3979a8',pale='#cdddea',axis='#a3b8c9',ink='#16283b',pink='#ff9cab',L=x=>x}=theme
 const rect=(g,x,y,width,height,fill,opacity=1)=>svgNode(g,'rect',{x,y,width,height,fill,opacity})
 const label=(g,x,y,s,cls,anchor='middle')=>svgNode(g,'text',{x,y,class:cls,'dominant-baseline':'central','text-anchor':anchor},L(s))
 const peak=Math.max(1,...rows.flatMap(r=>r.slice(1,3)))
 const scale=theme.scale??Math.min(max?300/max:280/peak,(rows.some(r=>r[3]!=null)?248:292)/peak)
 const steps=rows.map((_,i)=>rows.length===2?161+i*258:107+i*366/(rows.length-1)),sets=[]
 const y=n=>354-n*scale
 v.classList.add('fPairs')
 v.tabIndex=0
 labels.forEach((s,i)=>{const x=i?294:74;rect(v,x,6,20,17,i?blue:pale);label(v,x+31,14,s,'hint','start')})
 svgNode(v,'path',{d:'M18 354H570',stroke:axis,'stroke-width':1.35,'stroke-linecap':'round'})
 for(const [i,[name,a,b,gain]] of rows.entries()){
  const group=svgNode(v,'g',{});sets.push(group)
  for(const [j,u] of [a,b].entries()){
   const x=steps[i]+(j?34:-34);rect(group,x-29,y(u),58,354-y(u),j?blue:pale)
   label(group,x,y(u)-18,Number(u).toFixed(digits)+unit,'num')
  }
  if(gain!=null)label(group,steps[i],y(Math.max(a,b))-55,(gain>0?'+':'')+gain.toFixed(1)+'%','gain')
  label(group,steps[i],385,name,'label')
 }
 const track=inverseWindow(v,v,sets.map(g=>g.lastChild),{x:-83,y:368,width:166,height:35},pink)
 function show(i,d=0){
  track(i<0?null:steps[i]+d*6)
 }
 bindAxis(v,steps,0,show,()=>show(-1))
 return {show}
}

let clipIndex=0
function linePlot(g,{values,ticks,ys,colors:colorset,options:opts={}},theme={}){
 const {width:w,height:h}=g.viewBox.baseVal
 const {grid='#e2eaf0',axis='#a9bdcc',baseline='#899eac',pink='#ff9cab',orange='#e19747',L=x=>x,zh=true}=theme
 const title=g.getAttribute('aria-label')
 const n2=n=>Number(n).toFixed(2)
 const shape=svgNode
 const label=(p,x,y,s,cls='label',a='middle',color)=>{
  const n=shape(p,'text',{x,y,class:cls,'dominant-baseline':'central','text-anchor':a},L(s))
  if(color)n.style.fill=color
  return n
 }
function rect(g,x,y,width,height,fill,opacity=1){return shape(g,'rect',{x,y,width,height,fill,opacity})}
function dot(g,cx,cy,r,stroke,fill='white',sw=2.8){return shape(g,'circle',{cx,cy,r,stroke,fill,'stroke-width':sw})}
function path(g,d,stroke='#16283b',sw=2,dash=''){return shape(g,'path',{d,stroke,fill:'none','stroke-width':sw,'stroke-linejoin':'round','stroke-linecap':'round','stroke-dasharray':dash||'none'})}
 if(opts.room!=null)g._axisRoom=opts.room
 const xl=opts.narrow?83:93,xr=w-(opts.narrow?54:69),top=opts.narrow?24:36,low=h-60;
 const yy=v=>low-(v-ys[0])/(ys.at(-1)-ys[0])*(low-top);
 const xs=ticks.map((_,i)=>xl+i*(xr-xl)/(ticks.length-1));
 ys.forEach((t,i)=>{
  path(g,'M'+(xl-20)+' '+yy(t)+'H'+(xr+22),i?grid:axis,i?1.05:1.45,i?'3 6':'');
  label(g,xl-51,yy(t),t,'axis','end')
 });
 if(opts.baseline!=null)path(g,'M'+(xl-17)+' '+yy(opts.baseline)+'H'+(xr+20),baseline,1.8,'5 6');
 const labels=ticks.map((t,i)=>label(g,xs[i],h-22,t,'tick'));
 const windowAt=inverseWindow(g,g,labels,{x:-52,y:h-39,width:104,height:34},pink)
 const marks=[];
 values.forEach((series,k)=>{const c=colorset[k];  path(g,series.map((v,i)=>(i?'L':'M')+xs[i]+' '+yy(v)).join(''),c,opts.narrow?3.1:3.8);});
 values.forEach((series,k)=>{
  const c=colorset[k],peak=series.indexOf(Math.max(...series));

  const grp=series.map((v,i)=>{
   const best=i===peak&&opts.peaks?.includes(k);
   const x=xs[i],y=yy(v);
   const peakRing=best?dot(g,x,y,linePointRadius+2.5,orange,'white',2):null;
   const a=dot(g,x,y,linePointRadius,c,c,0);a.setAttribute('class','dotpoint');
   const off=opts.below?.includes(k)?(opts.narrow?24:28):(opts.narrow?-25:-30);
   const text=label(g,x,y+off,opts.format?opts.format(v):n2(v),opts.narrow?'num':'focusNum','middle',c);
   a.setAttribute('paint-order','stroke fill');return {best,a,text,x,y,peakRing}
  });
  marks.push(grp)
 });
 const cover=shape(g,'g',{class:'read-dots','pointer-events':'none','aria-hidden':true});
 sharePointSpace(g,xs.map((_,i)=>marks.map(row=>({x:row[i].x,y:row[i].y,marks:[row[i].a,row[i].peakRing]}))),shape);
 const tracks=marks.map(row=>lineGlider(g,cover,row.map(m=>m.a),pink,row.map(m=>m.peakRing)));
 function paint(i,d=0){
  windowAt(i<0?null:xs[i]+d*6)
  tracks.forEach(move=>move(i));
  const name=L(opts.name||title);
  g.setAttribute('aria-label',i<0?name:[name,L(ticks[i]),...marks.map(row=>row[i].text.textContent)].join(zh?'，':', '));
  marks.forEach(group=>group.forEach(({text},j)=>text.classList.toggle('readout',i===j)))
 }
 return {g,xs,paint}
}

// 一张画布一组绘图函数，刻度、图例与读数共用画布坐标。
function charts(svg,{colors,pink,ink}){
function node(type,attrs={},parent=svg){
 const n=document.createElementNS(svg.namespaceURI,type);
 for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);
 parent.append(n);return n;
}
function text(x,y,value,cls='name',anchor='start',parent=svg){
 const n=node('text',{x,y,class:cls,'text-anchor':anchor,'dominant-baseline':'central'},parent);
 n.textContent=value;return n;
}
function circle(x,y,r,color,w=5,parent=svg,fill='white'){
 return node('circle',{cx:x,cy:y,r,stroke:color,'stroke-width':w,fill},parent);
}
function focusRows(stops,groups,labels,update=null,home=-1){
 const horizontal=home>=0,axis=snapAxis();
 if(horizontal)columnZone(svg,stops,77);
 svg._stops=stops;
 svg._horizontal=horizontal;
 groups.forEach(g=>g.classList.add('data'));
 // 滑块只移动裁切窗口，白字和底下的标签同位，折返时也不会提前变色。
 const id='sliderClip'+(++clipIndex);
 const clip=node('clipPath',{id},node('defs'));
 const mark=node('rect',{class:'marker'},clip);
 const layer=node('g',{class:'inverse','aria-hidden':true,'clip-path':'url(#'+id+')',opacity:0});
 node('rect',{x:-20,y:-20,width:'110%',height:'115%',fill:pink},layer);
 const copies=labels.map(n=>layer.appendChild(pinkLabel(n.cloneNode(true))));
 const width=Math.ceil(Math.max(...copies.map(n=>n.getComputedTextLength())))+30;
 const height=horizontal?34:42;
 mark.setAttribute('width',width);mark.setAttribute('height',height);
 let active=-1;
 function read(i,pull=0){
  if(i>=0){
   const x=horizontal?stops[i]-width/2:0;
   const y=(horizontal?Number(labels[i].getAttribute('y')):stops[i])-height/2;
   const shift=pull*4;
   if(active===-1)mark.style.transition='none';
   mark.style.transform='translate('+(x+(horizontal?shift:0))+'px,'+(y+(horizontal?0:shift))+'px)';
   if(active===-1){getComputedStyle(mark).transform;mark.style.transition=''}
  }
  if(i===active)return;
  groups[active]?.classList.remove('on');groups[i]?.classList.add('on');
  layer.setAttribute('opacity',i<0?0:1);active=i;update?.(i);
 }
 function clear(){svg.classList.remove('reading');axis.reset();read(home)}
 clear();
 svg.onpointermove=svg.onpointerdown=e=>{
  if(e.pointerType==='touch'&&!e.isPrimary)return;
  const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());
  const v=horizontal?p.x:p.y;
  const margin=horizontal?Math.max(46,(stops[1]-stops[0])/2):46;
  if(v<stops[0]-margin||v>stops.at(-1)+Math.max(margin,52))return clear();
  svg.classList.add('reading');
  read(...axis.at(pointerAxis(v,stops,e.pointerType==='mouse'),stops));
 };
 svg.onpointerleave=e=>{if(e?.pointerType!=='touch')clear()};
 svg.onpointercancel=svg.onblur=clear;
 svg.onfocus=()=>{if(svg.matches(':focus-visible')&&active<0)read(...axis.reset(0))};
 svg.onkeydown=e=>{
  if(e.altKey||e.ctrlKey||e.metaKey)return;
  if(e.key==='Escape'){clear();svg.blur();return}
  if(!['ArrowDown','ArrowUp','ArrowLeft','ArrowRight'].includes(e.key))return;
  svg.classList.add('reading');
  e.preventDefault();e.stopPropagation();const forward=e.key==='ArrowRight'||e.key===(horizontal?'ArrowUp':'ArrowDown');read(...axis.reset(Math.min(stops.length-1,Math.max(0,active+(forward?1:-1)))));
 };
}
function rank({rows,unit=""}){
 const y=rows.map((_,i)=>34+i*75),max=Math.max(...rows.map(r=>r[1])),step=818/Math.max(1,max-1);
 const groups=rows.map(([name,n],i)=>{
  const c=colors[0],g=node('g',{style:'--c:'+c});
  text(15,y[i],name,'name','start',g);
  for(let k=0;k<n;k++){
   const dot=circle(134+k*step,y[i],Math.min(9,step*.3),c,5,g);
   dot.setAttribute('class','dot track');
  }
  text(134+Math.max(0,n-1)*step+37,y[i],n+' '+unit,'value','start',g);
  return g;
 });
 focusRows(y,groups,groups.map(g=>g.querySelector('text')));
}
function trend({seriesColors,rows,ticks,max,unit="",focus=ticks.length-1}){
 const xs=ticks.map((_,i)=>73+i*808/(ticks.length-1)),y=v=>354-v*326/max;
 for(let i=0;i<=4;i++)text(33,y(i*max/4),+(i*max/4).toFixed(2),'small','end');
 const labels=ticks.map((t,i)=>text(xs[i],405,t,'small','middle'));
 const groups=xs.map(()=>node('g')),readings=[];
 rows.forEach(([name,values],k)=>{
  const c=seriesColors?.[k]||[ink,'#369b82','#7656a3'][k];
  // 折线图的底点和图例都用系列原色。选中时只叠加稍大的粉点。
  node('polyline',{class:'context',points:values.map((v,i)=>xs[i]+','+y(v)).join(' '),fill:'none',stroke:c,'stroke-width':k?5:3,'stroke-linejoin':'round'});
  values.forEach((v,i)=>{
   const dot=circle(xs[i],y(v),linePointRadius,c,0,groups[i],c);
   dot.style.setProperty('--c',c);dot.setAttribute('class','track dot');
  });
  circle(957,119+k*110,linePointRadius,c,0,svg,c);
  text(984,119+k*110,name);
  readings.push(text(984,163+k*110,'','value'));
 });
 const time=text(945,47,'','name');
 groups.forEach((g,i)=>{g.append(labels[i]);svg.append(g)});
 sharePointSpace(svg,groups.map(g=>Array.from(g.querySelectorAll('circle'),a=>({x:a.cx.baseVal.value,y:a.cy.baseVal.value,marks:[a]}))),(p,t,a)=>node(t,a,p));
 groups[focus].classList.add('peak');
 // 粉点沿折线跟随滑块，停稳时与底点使用相同的裁切范围。
 const cover=node('g',{class:'read-dots','pointer-events':'none','aria-hidden':true});
 const tracks=rows.map((_,n)=>lineGlider(svg,cover,groups.map(g=>g.querySelectorAll('.dot')[n]),pink));
 function show(i){
  const j=i<0?focus:i;
  tracks.forEach(move=>move(j));
  time.textContent=ticks[j];
  readings.forEach((n,k)=>{n.textContent=(rows[k][1][j]+' '+unit).trim()});
  svg.setAttribute('aria-label',[svg.dataset.title,ticks[j],...readings.map((n,k)=>rows[k][0]+' '+n.textContent)].join('，'));
 }
 focusRows(xs,groups,labels,show,focus);
}
function share({rows,categories}){
 const y=rows.map((_,i)=>95+i*94);
 categories.forEach((name,i)=>{const x=122+i*226;node('rect',{x,y:6,width:24,height:24,fill:colors[i]});text(x+37,18,name)});
 const groups=rows.map(([year,values],i)=>{
  const g=node('g');text(15,y[i],year,'name','start',g);
  let x=122;
  values.forEach((v,k)=>{
   const width=v*9;
   node('rect',{x,y:y[i]-28,width,height:56,fill:colors[k],class:'bar'},g);
   text(x+width/2,y[i],v+'%','value','middle',g);x+=width;
  });return g;
 });
 focusRows(y,groups,groups.map(g=>g.querySelector('text')));
}
function change({rows,labels,unit="",project}){
 const values=rows.flatMap(r=>r.slice(1)),lo=Math.min(...values),hi=Math.max(...values);
 const x=project||(v=>265+(v-lo)*580/Math.max(hi-lo,1)),y=rows.map((_,i)=>89+i*70);
 circle(209,17,10,colors[3]);text(236,17,labels[0],'small');
 circle(377,17,10,colors[3],5,svg,colors[3]);text(404,17,labels[1],'small');
 text(1076,17,labels[2],'small','end');
 const groups=rows.map(([name,a,b],i)=>{
  const c=colors[3],g=node('g',{style:'--c:'+c});
  text(15,y[i],name,'name','start',g);
  text(x(b)-29,y[i],b,'name','end',g);
  text(x(a)+29,y[i],a,'name','start',g);
  for(let j=0;j<a-b;j++)circle(x(b)+(x(a)-x(b))*(j+1)/(a-b+1),y[i],4,c,1,g,c);
  circle(x(a),y[i],10,c,5,g);
  circle(x(b),y[i],10,c,5,g,c);
  text(1076,y[i],(a-b)+' '+unit,'value','end',g);
  return g;
 });
 focusRows(y,groups,groups.map(g=>g.querySelector('text')));
}
 return {rank,trend,share,change,node,text,circle}
}

// 只移动当前画布里的内容。底纹、参考线、导航和命中区域不生成全屏快照。
let pendingTurn=null
function turn(direction, draw, {beat=500,full=true}={}){
 const sign=Math.sign(direction)
 const stage=()=>document.querySelector('main.active')||document.querySelector('main')
 const items=()=>[...stage().children].filter(n=>
  n.matches('header,.toc,.prose,.sheet,#chart,#component,#body,.fonts,footer,#trend')&&
  n.getClientRects().length&&(!n.matches('#component')||n.childElementCount))
 const previous=pendingTurn
 // 连续输入只提交最新目标，不让上一页的异步绘制在折返后补画。
 if(previous)previous.cancel()
 if(!sign||reduce.matches||window.filmDrivesPoints||document.hidden||!Element.prototype.animate){
  draw()
  return
 }
 const width=stage().getBoundingClientRect().width
 const distance=sign*width*(full ? .04 : .0155)
 const time=beat*.5
 let animations=[],committed=false
 const state={cancel,finish}
 pendingTurn=state
 function clear(){
  for(const a of animations)a.cancel()
  animations=[]
 }
 function cancel(){
  if(pendingTurn!==state)return
  pendingTurn=null
  clear()
  window.removeEventListener('pointerdown',finish,true)
  window.removeEventListener('resize',finish)
  window.removeEventListener('beforeprint',finish)
  document.removeEventListener('visibilitychange',finish)
 }
 function commit(){
  if(committed)return
  committed=true
  stage().style.setProperty('--f-side',sign)
  draw()
 }
 function finish(){
  if(pendingTurn!==state)return
  cancel()
  commit()
 }
 function move(nodes,frames,duration,easing,done){
  animations=nodes.map(n=>n.animate(frames,{duration,easing,fill:'both'}))
  Promise.allSettled(animations.map(a=>a.finished)).then(()=>{
   if(pendingTurn===state)done()
  })
 }
 function enter(){
  clear()
  commit()
  move(items(),[{translate:distance+'px 0',opacity:.2},{translate:'0px 0',opacity:1}],
    time*.66,'cubic-bezier(.2,.85,.3,1)',cancel)
 }
 window.addEventListener('pointerdown',finish,true)
 window.addEventListener('resize',finish)
 window.addEventListener('beforeprint',finish)
 document.addEventListener('visibilitychange',finish)
 if(previous){enter();return}
 move(items(),[{translate:'0px 0',opacity:1},{translate:-distance+'px 0',opacity:.2}],
   time*.34,'ease-in',enter)
}

const arrowShape='M0 0 L5 35 L13 26 L21 41 L28 37 L20 22 L33 21 Z'
function series(svg,d){
 const dx=570/(d.times.length-1);
 const panels=d.rows.map(([name,values],i)=>{
  const panel=svgNode(svg,'g',{transform:'translate('+(i%2?744:32)+' '+(i>1?282:12)+')'});
  const y=v=>195-v*1.46;
  textAt(panel,0,30,name,'label');
  const number=textAt(panel,570,30,'','label','end');
  svgNode(panel,'polyline',{points:values.map((v,j)=>[j*dx,y(v)].join(',')).join(' '),fill:'none',stroke:colors[i],'stroke-width':6});
  for(const [j,v] of values.entries())ring(panel,j*dx,y(v),linePointRadius,colors[i],0).setAttribute('fill',colors[i]);
  const pickAt=lineGlider(svg,panel,[...panel.querySelectorAll('circle')],'var(--coral)');
  const marker=svgNode(panel,'g',{class:'marker','pointer-events':'none'});
  svgNode(marker,'rect',{class:'elastic',x:-14,y:200,width:28,height:5,rx:2.5,fill:'var(--coral)'});
  for(const j of [0,Math.floor(d.times.length/2),d.times.length-1])textAt(panel,j*dx,228,d.times[j],'caption',j===0?'start':j===d.times.length-1?'end':'middle');
  return j=>{
   const k=j<0?values.indexOf(Math.max(...values)):j;
   pickAt(j);
   marker.style.visibility=j<0?'hidden':'visible';
   marker.style.transform='translateX('+k*dx+'px)';
   number.style.fontWeight=j<0?'400':'600';
   number.textContent=d.times[k]+'　'+values[k]+d.unit;
  };
 });
 const ticks=stops(d.times.length,dx);
 columnZone(svg,[32,602,744,1314],34);
 return interact(svg,d.times.length,i=>panels.forEach(f=>f(i)),(p,m)=>{
  if(p.x>630&&p.x<716)return [-1];
  const [i,t]=m.horizontal.at(pointerAxis(p.x-(p.x<688?32:744),ticks,p.mouse),ticks);
  return [i,t*4];
 });
}

return Object.freeze({
 fillRows,
 series,
 arrowShape,
 turn,
 element,
 pointerAxis,
 snapAxis,
 pullBand,
 gridMotion,
 svgNode,
 textAt,
 svgPosition,
 ring,
 stops,
 highlight,
 list,
 contents,
 pager,
 navigation,
 pinkLabel,
 renderTable,
 tableReader,
 linePointRadius,
 lineReadRadius,
 lineGlider,
 sharePointSpace,
 columnZone,
 bindAxis,
 synchronize,
 interact,
 scatter,
 units,
 pie,
 calendar,
 pairs,
 linePlot,
 inverseWindow,
 charts
})
})()
