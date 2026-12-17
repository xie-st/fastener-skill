const Kit=(()=>{
 const root=one('#component'),paper=one('#terrainMap'),beat=60000/(Number(model.bpm)>0?model.bpm:120)
 const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v))
 const mix=(a,b,p)=>a+(b-a)*p,ease=p=>{p=clamp(p);return p*p*(3-2*p)}
 const ramp=(t,a,b)=>ease((t-a)/(b-a))
 const swatches=['#89b4fa','#94e2d5','#cba6f7','#f5c2e7','#fab387','#f9e2af']
 const el=(host,tag,cls,content)=>{const n=element(host,tag,content);if(cls)n.className=cls;return n}
 const set=(n,s)=>Object.assign(n.style,s)
 const attrs=(n,a)=>{for(const [k,v] of Object.entries(a))n.setAttribute(k,v);return n}
 // 以成稿里的先后次序计次。并行分支算一次，不按观众点击或回看的次数扣减。
 const remaining=Object.create(null)
 const plan=examples.map(()=>Object.create(null))
 for(let i=examples.length-1;i>=0;i--){
  const d=examples[i]
  function keep(key,count=1){
   const after=remaining[key]||0
   plan[i][key]=Math.max(0,count+after-2)
   remaining[key]=after+count
  }
  if(!['title','tiles','outro','toc','handoff','effect','wall'].includes(d.type))keep('heading')
  keep('turnContent')
  if(d.type==='title'){
   keep('title')
   if(d.next?.length>1)keep('turn',d.next.length-1)
  }
  if(d.type==='outro')keep('outro')
  if(d.type==='effect')keep('effect:'+d.effect)
  if(d.type==='wall')keep('wall:'+d.mode)
  if(d.guide?.length&&!d.manual)keep('sweep:'+d.type)
  if(d.type==='scatter'&&d.cleanup&&!d.manual)keep('cleanScatter')
  if(d.type==='trend'&&d.cleanup&&!d.manual)keep('cleanTrend')
  if(d.zoom>1&&d.guide?.length&&!d.manual)keep('zoom')
  if((d.clicks?.length||(d.type==='table'&&d.cleanup))&&!d.manual)keep('pick')
  if(d.type==='handoff'&&!d.manual)keep('handoff')
  if(d.type==='tiles'&&!d.manual)keep('tiles')
  if(!d.manual&&(d.type==='cursorSplit'||(d.type==='sliders'&&d.ends)))keep('split')
 }
 function fullEffect(key,part=0){
  return part>=(plan[current]?.[key]||0)
 }
 const space=()=>one('main').getBoundingClientRect()
 let annotation=null
 function hideNote(){if(annotation)annotation.tip.style.opacity=0}
 let job=null,rate=1,raf=0,cleanups=[],last,layer,buttons=[]
 function stop(){
  cancelAnimationFrame(raf);job=null
  layer?.remove();layer=null;annotation=null
 }
 document.addEventListener('visibilitychange',()=>{last=performance.now()})
 function tick(now){
  if(!job)return
  const step=Math.max(0,now-last);last=now
  if(!document.hidden)job.t=Math.min(job.end,job.t+rate*step/beat)
  const task=job
  task.draw(task.t)
  if(job!==task)return
  if(job.t<job.end)raf=requestAnimationFrame(tick)
 }
 function run(end,draw){
  cancelAnimationFrame(raf);job={t:reduce.matches||examples[current].manual?end:0,draw,end}
  draw(job.t);last=performance.now()
  if(job.t<end)raf=requestAnimationFrame(tick)
 }
 function replay(){
  if(!job||reduce.matches||examples[current].manual)return
  if(layer)layer.hidden=false
  if(examples[current].cleanup){
   svg.style.removeProperty('transform');svg.style.removeProperty('transform-origin')
  }
  cancelAnimationFrame(raf);job.t=0;job.draw(0);last=performance.now();raf=requestAnimationFrame(tick)
 }
 function interrupt(){
  if(!job||job.t>=job.end)return
  cancelAnimationFrame(raf);job.t=job.end
  job.draw(job.end)
  if(layer)layer.hidden=true
  hideNote()
 }
 function listen(n,type,fn,opts){n.addEventListener(type,fn,opts);cleanups.push(()=>n.removeEventListener(type,fn,opts))}
 function takeOver(n,release=()=>{}){
  const cancel=e=>{
   if(!e.isTrusted||!layer||!job||job.t>=job.end)return
   if(e.type==='pointermove'&&!e.movementX&&!e.movementY)return
   if(examples[current].cleanup){interrupt();release();return}
   cancelAnimationFrame(raf);layer.hidden=true;hideNote();job.t=job.end
   release()
  }
  for(const type of ['pointermove','pointerdown','focusin','keydown','click'])listen(n,type,cancel,true)
 }
 function reset(){
  // 先清除上页入场位移，再量下一页的实际落点。
  for(const el of [root,svg,sheetHost,prose,toc])el.getAnimations().forEach(a=>a.cancel())
  stop();for(const fn of cleanups)fn();cleanups=[];root.replaceChildren()
  paper.style.opacity='';one('header').getAnimations().forEach(a=>a.cancel())
  svg.onfocus=svg.onpointermove=svg.onpointerdown=svg.onpointercancel=svg.onpointerleave=svg.onkeydown=svg.onblur=null
  svg.classList.remove('scatter','reading')
  delete svg._stops;delete svg._horizontal
 }
 // 高亮先到，文字沿同一方向跟进。所有数值均为拍或 em。
 const lead=1/16
 const entrySide=()=>Number(one('main').style.getPropertyValue('--f-side'))||1
 function entry(age){
  const a=clamp((age-lead)/(.5-lead)),touch=(.375-lead)/(.5-lead)
  const y=1-ease(a/touch)-.05*ramp(a,.40,touch)+.05*ramp(a,touch,1)
  const cap=age<.25?mix(1,-.24,ease(age/.25)):age<.375?mix(-.24,-.05,((age-.25)/.125)**2):y
  return {y,cap,alpha:ramp(a,0,.49),ink:ramp(age,0,.49*(.5-lead)),h:1-.09*Math.sin(Math.PI*clamp((age-.375)/.125))**2}
 }
 function title(d){
  const host=el(root,'div','wordstage'),words=[d.title,...(d.next||[])]
  if(!fullEffect('title'))host.dataset.quiet='true'
  const mark=node('svg',{class:'cap roll',viewBox:'0 0 100 45',preserveAspectRatio:'none','aria-hidden':true},host)
  const stripe=node('path',{fill:'currentColor'},mark)
  const nodes=words.map(v=>el(host,'span','',v))
  const dx=Math.max(1.25,Number(d.hold)||2.5)
  const safe=()=>Math.min(6.5,78/Math.max(...words.map(w=>Array.from(w).length+(words.length>1?3:0)),1))
  host.style.fontSize=safe()+'cqw'
  run((words.length-1)*dx+1.25,t=>{
   const em=parseFloat(getComputedStyle(host).fontSize),k=Math.min(words.length-1,Math.max(1,Math.floor((t+lead)/dx)))
   const full=fullEffect('title'),turn=k>1&&fullEffect('turn',k-2)
   const a=entry(full?t:1),p=k?ramp(t,dx,dx+.55):0
   const arc=turn?clamp((t-k*dx+lead)/(.78+lead)):0
   const advance=k>1?ramp(t,k*dx,k*dx+.78):0
   const activeX=words.length===1?0:1.35
   function width(i){return nodes[i].offsetWidth/em}
   const firstW=width(0),start=-firstW/2
   const at=i=>activeX-width(i)/2
   const reduced=Math.min(.42,2.35/firstW)
   const left=words.length>1?activeX-Math.max(...words.slice(1).map((_,i)=>width(i+1)))/2-.48-reduced*firstW/2:0
   nodes.forEach((n,i)=>{
    const first=i===0
    let x=0,scale=1,o=1
    if(first){x=left*p+entrySide()*a.y;scale=mix(1,reduced,p);o=a.alpha}
    else if(i===1&&k===1){x=activeX+(full?3.4:0)*(1-p);o=p}
    else if(i===k-1&&k>1){x=activeX-(turn?1.04*advance:0);o=1-advance}
    else if(i===k){x=activeX+(turn?1.04*(1-advance):0);o=advance}
    else o=0
    set(n,{opacity:o,transform:'translate(-50%,-50%) translateX('+x+'em) scale('+scale+')',color:first&&p===1?'#4c4f69':'inherit'})
   })
   const j=k>1?advance:p
   const x=k>1?mix(at(k-1),at(k),j):mix(start,k?at(1):start,p)
   const bend=k>1?Math.sin(arc*Math.PI)**2:0
   const press=full&&words.length>1?Math.sin(Math.PI*clamp((t-dx+.25)/.25))**2:0
   const shade=swatches[(k>0&&j<.82?k-1:k)%swatches.length]
   const pull=27*bend
   stripe.setAttribute('d','M0 0 C22 0 29 '+(-pull)+' 50 '+(-pull)+' S78 0 100 0 V45 C78 45 71 '+(45-pull)+' 50 '+(45-pull)+' S22 45 0 45 Z')
   set(mark,{left:'50%',top:'50%',color:shade,opacity:.60*a.ink,
    transform:'translate('+(x+entrySide()*a.cap)+'em,-.57em) scaleX('+(a.h-.12*press+.14*bend)+')',
    borderRadius:bend>.002?(bend*65)+'% '+(bend*65)+'% 0 0':'0'})
  })
 }
 function outro(d){
  const words=d.words
  const host=el(root,'div','wordstage'),line=el(host,'div','ending')
  line.style.fontSize=Math.min(5.69,81/(Array.from(words.join('')).length*1.06+1))+'cqw'
  const m=el(line,'i','cap'),body=el(line,'span','')
  const first=el(body,'span','',words[0]),comma=el(body,'span','','，'),second=el(body,'span','',words[1]),third=el(body,'span','',words[2])
  const loc=el(host,'span','location',d.location||'')
  run(11.5,t=>{
   const age=t-1.25,a=entry(age),b=ramp(t,3.25,4),c=ramp(t,5.5,6.25)
   const wall=8.75,f=t-wall,s=clamp((t-6.25)/(wall-6.25))
   const settle=ramp(f,.38,.9),lift=.30*ramp(f,.14,.75)+.03*ramp(f,.75,1.5)
   const gap=1.06-.35*settle
   comma.style.width=gap+'em';comma.style.opacity=b*(1-settle)
   const em=parseFloat(getComputedStyle(line).fontSize)
   const w=[first,second,third].map(n=>n.offsetWidth/em)
   const x1=w[0]+gap,dx=((w[1]+gap)*(1-b)+w[2]*(1-c))/2
   const travel=Math.max(.12,w[2]-1.31),q=clamp(1+(t-6.25)/(.75+lead))
   const easeIn=ease(q)-.62*travel*(.75+lead)/((wall-6.25)*w[1])*q*q*(1-q)
   const x=x1*ramp(t,3.25-lead,4)+w[1]*easeIn+travel*s*(.62+.18*s+.20*s**17)
   const hit=ramp(f,0,.11)-ramp(f,.11,.28),jump=clamp((f-.11)/.665)
   const y=-1.79*jump*(1.54-.54*jump)-lift
   set(line,{transform:'translate(-50%,-50%) translateX('+dx+'em)'})
   set(body,{opacity:a.alpha,transform:'translate('+(entrySide()*a.y)+'em,'+(-lift)+'em)'})
   for(const [n,p] of [[second,b],[third,c]])set(n,{opacity:ramp(p,.07,.93),transform:'translateX('+(1.03*(1-p))+'em)'})
   set(m,{background:b<.6?swatches[0]:swatches[3],opacity:.6*a.ink*(1-ramp(f,.39,.76)),transform:'translate('+(x+entrySide()*a.cap)+'em,'+y+'em) scale('+(1-.52*hit-.16*jump)+','+(a.h+.99*hit-.57*jump)+')'})
   loc.style.opacity=ramp(age,.125,.875)*(1-settle)
   paper.style.opacity=ramp(age,.125,.875)
  })
 }

// 标记贴齐字头。正文、列表和已选项只用这一层颜色表示重点。
 const {highlight}=Fastener
 const list=(host,settings,change)=>Fastener.list(host,{...settings,onDismiss:()=>{skipClick=true}},change)
 function useList(host,settings,change){
  const control=list(host,settings,change)
  cleanups.push(()=>control.destroy())
  return control
 }
 function options(d){
  const box=el(root,'div','dash options')
  const result=el(root,'div','dash result'),meta=el(result,'div','')
  const name=el(meta,'small',''),value=attrs(el(meta,'div','metric'),{'aria-live':'polite'})
  const chart=node('svg',{viewBox:'0 0 760 204','aria-hidden':'true'},result)
  const n=d.ticks.length
  let ix=d.focus??0,group=0
  const tabs=useList(box,{items:d.rows.map(r=>r[0]),field:'日期类型'},i=>{group=i;update()})
  useList(box,{items:d.ticks,layout:'dropdown',field:d.field||'选项',prefix:true,focus:ix},i=>{ix=i;update()})
  const bars=d.ticks.map((_,i)=>node('rect',{x:60+i*660/n,width:Math.min(50,470/n),rx:0},chart))
  const high=Math.max(1,...d.rows.flatMap(r=>r[1]))
  function update(){
   const [title,vs]=d.rows[group]
   name.textContent=title+'　'+d.ticks[ix]
   value.textContent=(vs[ix]+' '+(d.unit||'')).trim()
   tabs.select(group)
   bars.forEach((b,i)=>{
    const height=vs[i]*181/high
    attrs(b,{height,y:196-height,fill:i===ix?'#ff9cab':swatches[group%4]})
   })
  }
  update()
  if(d.clicks?.length)clickSequence(d,box,tabs.nodes,d.clicks,j=>{group=j;update()},0)
 }
 const layouts={row:'横向列表',column:'纵向列表',grouped:'分组列表',dropdown:'下拉列表'}
 function showList(d){
  const host=el(root,'div','listStage '+d.layout)
  const nav=el(host,'div','listSlot')
  const reading=attrs(el(host,'div','listReading'),{'aria-live':'polite','aria-atomic':'true'})
  const name=el(reading,'small',''),number=el(reading,'div',''),description=el(reading,'p','')
  function show(i){
   const item=d.items[i]
   name.textContent=item.label
   number.textContent=item.value
   description.textContent=item.detail||''
   d.focus=i
  }
  useList(nav,{...d,prefix:!!d.field},show)
  show(d.focus??0)
 }
 function showHighlight(d){
  const line=el(root,'div','markLine')
  const word=d.mark||d.title,at=d.title.indexOf(word)
  el(line,'span','glyphs',d.title.slice(0,at))
  const mark=highlight(el(line,'span',''),{tone:d.tone,expand:d.expand===true})
  el(mark,'span','glyphs',word)
  el(line,'span','glyphs',d.title.slice(at+word.length))
  if(d.expand===true){
   mark.tabIndex=0
   mark.setAttribute('role','button');mark.setAttribute('aria-pressed','false')
   mark.onclick=()=>mark.setAttribute('aria-pressed',String(mark.getAttribute('aria-pressed')!=='true'))
   mark.onkeydown=e=>{
    if(e.key===' '||e.key==='Enter'){e.preventDefault();e.stopPropagation();mark.click()}
    if(e.key==='Escape'){mark.setAttribute('aria-pressed','false');mark.blur()}
   }
  }
  const animateMark=t=>{
   const a=entry(t)
   line.style.setProperty('--mark-x',entrySide()*a.cap*.27+'em')
   line.style.setProperty('--mark-alpha',String(.62*a.ink))
   line.style.setProperty('--mark-h',a.h)
   line.style.setProperty('--text-alpha',a.alpha)
   line.style.setProperty('--text-x',entrySide()*a.y*.27+'em')
  }
  if(d.manual||!fullEffect('heading'))animateMark(.5)
  else run(.5,animateMark)
 }


 // 用同一组刻度裁切反色标签，指针和键盘都更新同一个数据索引。
 function slider(host,ticks,label,select,initial=0){
  const track=attrs(el(host,'div','stepper'),{role:'slider','aria-label':label,'aria-valuemin':0,'aria-valuemax':ticks.length-1})
  track.tabIndex=0
  const n=ticks.length,axis=snapAxis(),stops=ticks.map((_,i)=>100*i+50)
  ticks.forEach(v=>el(track,'span','',v))
  const inverse=attrs(el(track,'div','invert'),{'aria-hidden':true})
  ticks.forEach(v=>Fastener.pinkLabel(el(inverse,'span','',v)))
  let index=-1
  function draw(i,pull=0){
   const x=(i+.055+pull*.045)/n*100
   inverse.style.clipPath='inset(0 '+(100-x-89/n)+'% 0 '+x+'%)'
   if(index===i)return
   index=i
   attrs(track,{'aria-valuenow':i,'aria-valuetext':ticks[i]});select(i)
  }
  function set(i){draw(...axis.reset(clamp(i,0,n-1)))}
  function position(u){draw(...axis.at(u*100*n,stops))}
  track.onpointermove=track.onpointerdown=e=>{
   const r=track.getBoundingClientRect()
   position((e.clientX-r.left)/r.width)
  }
  track.onpointerleave=()=>set(index)
  track.onkeydown=e=>{
   const dir={ArrowDown:-1,ArrowLeft:-1,ArrowUp:1,ArrowRight:1,Home:-n,End:n}[e.key]
   if(!dir)return
   e.preventDefault();e.stopPropagation();set(index+dir)
  }
  set(initial);return {track,set,position}
 }
 // 使用画布坐标定位，鼠标尖端落在真实目标上。轨迹只保留最近一小段。
 function cursors(count){
  layer=el(root,'div','cursorLayer')
  layer.setAttribute('aria-hidden','true')
  const overlay=node('svg',{viewBox:'0 0 1600 900'},layer)
  annotation=makeNote(examples[current])
  const hands=Array.from({length:count},(_,i)=>{
   const color=['#1e1e2e','#209b91','#8854c6','#3073a7','#e36a43'][i%5]
   const trail=node('path',{fill:'none',stroke:color,'stroke-width':3,'stroke-linecap':'round'},overlay)
   const ring=node('circle',{r:18,fill:'none',stroke:color,'stroke-width':3},overlay)
   const arrow=node('path',{d:Fastener.arrowShape,fill:color,stroke:'white','stroke-width':2,'stroke-linejoin':'round'},overlay)
   return (p,tail=null,opacity=1,tap=-1,size=1)=>{
    if(i===0&&annotation)annotation.point=p
    const hit=tap>=0&&tap<.25
    const k=size*(hit?1-.13*Math.sin(4*Math.PI*tap):1)
    const tr='translate('+p[0]+' '+p[1]+')'
    attrs(arrow,{opacity,transform:tr+' scale('+k+')'})
    attrs(ring,{opacity:hit?opacity*(1-tap*4):0,transform:tr+' scale('+(hit?.45+tap*4:1)+')'})
    attrs(trail,{opacity:tail?opacity:0,d:tail?'M'+tail.join(' ')+'L'+p.join(' '):'M0 0'})
   }
  })
  return {hands}
 }
 function center(n,rect=space()){
  const b=n.getBoundingClientRect()
  return [(b.left+b.width/2-rect.left)*1600/rect.width,(b.top+b.height/2-rect.top)*900/rect.height]
 }
 function line(a,b,u){return [mix(a[0],b[0],u),mix(a[1],b[1],u)-Math.sin(u*Math.PI)*Math.min(38,Math.abs(b[0]-a[0])*.045)]}
 // 指针共用 1600 × 900 坐标。按同一条曲线回采短尾迹，暂停、重播和折返时不留旧帧。
 function arc(from,to,u,side=1){
  const dx=to[0]-from[0],dy=to[1]-from[1]
  const k=side*Math.min(.18,76/Math.max(1,Math.hypot(dx,dy)))*4*u*(1-u)
  return [from[0]+dx*u-dy*k,from[1]+dy*u+dx*k]
 }
 function shortTrail(p,prev){
  const dist=Math.hypot(p[0]-prev[0],p[1]-prev[1])
  if(dist<2)return null
  const q=Math.min(1,88/dist)
  return p.map((v,i)=>mix(v,prev[i],q))
 }
 // 先由标题高亮发力，再从同一个点分开。每条分支绑定真实按钮，按下时才更新内容。
 function splitPointers(d,branches){
  const origin=d.origin||[800,300],length=d.beats||6
  const {hands}=cursors(branches.length)
  const header=one('h1'),cap=one('header')
  const relinquish=()=>{
   cap.removeAttribute('data-throw');cap.style.removeProperty('--throw')
   if(layer)layer.hidden=true
   for(const b of branches)b.rest()
  }
  cleanups.push(relinquish)
  function cancel(){
   if(!job||job.t>=job.end)return
   cancelAnimationFrame(raf);job.t=job.end;relinquish();hideNote()
  }
  for(const b of branches){
   for(const type of ['pointerdown','pointermove','focusin','keydown','click'])listen(b.group,type,e=>{
    if(type!=='pointermove'||e.movementX||e.movementY)cancel()
   },true)
  }
  travel(d,length,beatTime=>{
   const t=6*beatTime/length
   layer.hidden=t>=5.15
   const r=space(),h=header.getBoundingClientRect()
   const start=[(h.right-r.left)*1600/r.width,(h.top+.32*h.height-r.top)*900/r.height]
   const positions=branches.map(b=>{
    const [x,y]=center(b.button,r),box=b.button.getBoundingClientRect()
    return [x+.37*box.width*1600/r.width,y+.22*box.height*900/r.height]
   })
   const reach=ramp(t,.52,1.32)*(1-ramp(t,1.32,1.85))
   cap.toggleAttribute('data-throw',reach>0);cap.style.setProperty('--throw',String(reach))
   const launch=1.32,split=2.4
   const leadAt=s=>arc(start,origin,ramp(s,launch,split),-1)
   branches.forEach((b,i)=>{
    const to=positions[i],distance=Math.hypot(to[0]-origin[0],to[1]-origin[1])
    const arrival=split+1.24+Math.min(.65,distance/1050)
    const tap=arrival+.07
    const at=s=>s<=split?leadAt(s):arc(origin,to,ramp(s,split,arrival),to[0]<origin[0]?1:-1)
    const p=at(t),vis=(i?ramp(t,split,split+.14):ramp(t,1.2,1.37))*(1-ramp(t,tap+.34,tap+.78))
    const age=t-tap
    const k=age>=0&&age<.26?1-.14*Math.sin(Math.PI*age/.26):1
    hands[i](p,shortTrail(p,at(t-.097)),vis,-1,k)
    b.paint(ramp(t,tap,tap+.36))
   })
   if(beatTime>=length)relinquish()
  },1,1.25*length/6)
 }
 function cursorSplit(d){
  const host=el(root,'div','splitView'),count=d.targets.length
  const states=d.states||['之前','之后']
  host.classList.toggle('compact',count>3)
  const branches=d.targets.map((item,i)=>{
   const cols=count<=3?count:Math.ceil(count/2),row=Math.floor(i/cols)
   const n=row?count-cols:cols
   const group=attrs(el(host,'section','splitSeries'),{role:'group','aria-label':item.label})
   const x=800+((i%cols)-(n-1)/2)*(n===3?412.8:550.4)
   set(group,{left:x/16+'%',top:(count<=3?58.6:row?75.8:42.9)+'%'})
   el(group,'h2','',item.label)
   const value=attrs(el(group,'div','splitValue'),{'aria-live':'polite'})
   const labels=[item.before,item.after].map(v=>el(value,'span','',String(v)+(d.unit?' '+d.unit:'')))
   const rail=el(group,'div','splitOptions'),mark=el(rail,'i','')
   mark.setAttribute('aria-hidden','true')
   const buttons=states.map((s,j)=>{
    const b=el(rail,'button','',s)
    b.type='button'
    b.onclick=()=>choose(j)
    b.onkeydown=e=>{
     if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return
     e.preventDefault();e.stopPropagation()
     const k=Number(e.key==='ArrowRight');buttons[k].focus();choose(k)
    }
    return b
   })
   let progress=-1,frame=0
   function paint(q){
    if(q===progress)return
    progress=q
    mark.style.transform='translateX('+q*100+'%)'
    labels.forEach((v,j)=>{
     const on=j===Number(q>=.5)
     v.style.opacity=j?ramp(q,.37,1):1-ramp(q,0,.63)
     v.setAttribute('aria-hidden',String(!on))
     buttons[j].setAttribute('aria-pressed',String(on))
    })
   }
   function rest(){cancelAnimationFrame(frame);paint(Math.round(progress))}
   function choose(j){
    cancelAnimationFrame(frame)
    if(reduce.matches||progress===j){paint(j);return}
    const from=progress,begin=performance.now()
    function step(time){
     const u=clamp((time-begin)/135)
     paint(mix(from,j,ease(u)))
     if(u<1)frame=requestAnimationFrame(step)
    }
    frame=requestAnimationFrame(step)
   }
   paint(0)
   cleanups.push(()=>cancelAnimationFrame(frame))
   return {group,button:buttons[1],rest,paint:q=>{cancelAnimationFrame(frame);paint(q)}}
  })
  if(d.manual)return
  if(!fullEffect('split')){branches.forEach(b=>b.paint(1));return}
  splitPointers(d,branches)
 }
 // 编排只修改当前选中的组件配置，预览、复制、组装与单页下载共用该记录。
 function sliders(d){
  const area=el(root,'div','dash'),n=d.ticks.length
  const rows=d.rows.map(([name,values],k)=>{
   const row=el(area,'div','slideRow');el(row,'span','',name)
   const slot=el(row,'div',''),out=el(row,'output','')
   return slider(slot,d.ticks,name,i=>out.textContent=values[i]+' '+(d.unit||''),d.starts?.[k]??0)
  })
  if(!d.ends)return
  if(!fullEffect('split')){rows.forEach((r,i)=>r.set(d.ends[i]));return}
  const {hands}=cursors(rows.length);takeOver(area)
  travel(d,6,t=>{
   layer.hidden=false
   const rect=space(),bounds=rows.map(r=>r.track.getBoundingClientRect())
   const point=(i,j)=>[(bounds[i].left-rect.left+bounds[i].width*(j+.5)/n)*1600/rect.width,(bounds[i].top-rect.top+bounds[i].height/2)*900/rect.height]
   const start=i=>d.starts?.[i]??0,at=(i,s)=>{
    if(s<2.25)return line(point(0,start(0)),point(0,Math.min(n-1,start(0)+1)),ramp(s,.8,1.5))
    const src=point(0,Math.min(n-1,start(0)+1))
    const v=s-2.25-i*.14
    const from=i===0?Math.min(n-1,start(0)+1):start(i)
    if(v<.72)return arc(src,point(i,from),ease(v/.72),i%2?1:-1)
    return point(i,mix(from,d.ends[i],ramp(v,.72,2.6-.13*(i%3))))
   }
   rows.forEach((r,i)=>{
    const v=t-2.25-i*.14,p=at(i,t)
    const j=((p[0]/1600*rect.width+rect.left)-bounds[i].left)/bounds[i].width
    if(!i||v>=.72)r.position(j);else r.set(start(i))
    const show=(i?ramp(v,0,.12):ramp(t,0,.25))*(1-ramp(t,5.43,5.9))
    hands[i](p,v>0?shortTrail(p,at(i,t-.097)):null,show,i?-1:t<1?t-.42:t-1.5)
   })
  },1.44)
 }

 // 运动速度、轨迹和提示分别计算。全局倍率只在播放时钟上乘一次。
 const paceTable={normal:1,windows:1.20,intent:1.32,slider:1.44,scatter:1.452,table:1.76}
 const defaults={table:'table',trend:'intent',scatter:'scatter',sliders:'slider',scrub:'slider',tiles:'windows',options:'normal',cursorSplit:'normal'}
 const noteColors={blue:'#b5d0fc',lilac:'#ddd1fb',pink:'#f9d9ef',yellow:'#fae9be',mint:'#bdebdc'}
 function paceKey(d){return Object.hasOwn(paceTable,d.pace)?d.pace:(defaults[d.type]||'normal')}
 function caption(d){
  const raw=typeof d.hint==='string'?{text:d.hint}:d.hint||{}
  const text=String(raw.text||'').trim()
  const chars=(text.match(/[\p{L}\p{N}]/gu)||[]).length,pauses=(text.match(/[，、,。！？!?]/g)||[]).length
  return {text,seconds:Math.max(1.28,.2+.22*chars+.12*pauses,Number(raw.seconds)||0),
   side:raw.side||'auto',size:clamp(+raw.size||43,36,60),tone:raw.tone||({trend:'blue',table:'lilac',scatter:'yellow',scrub:'blue'}[d.type]||'pink')}
 }
 // 以经过的距离查点。相邻段共用切向，单调方向不越过拐点。
 function pathOf(points){
  const items=[{p:points[0],s:0}]
  const slope=(a,b)=>a*b>0?2*a*b/(a+b):0
  for(let i=1;i<points.length;i++){
   const a=points[i-1],b=points[i],l=points[i-2],r=points[i+1]
   const m=a.map((v,j)=>l?slope(v-l[j],b[j]-v):b[j]-v)
   const n=b.map((v,j)=>r?slope(v-a[j],r[j]-v):v-a[j])
   for(let k=1;k<=36;k++){
    const u=k/36,v=1-u
    const p=a.map((x,j)=>mix(x,b[j],u*u*(3-2*u))+u*v*(v*m[j]-u*n[j]))
    const last=items.at(-1),ds=Math.hypot(p[0]-last.p[0],p[1]-last.p[1])
    if(ds>1e-6)items.push({p,s:last.s+ds})
   }
  }
  const length=items.at(-1).s
  function at(u){
   if(u<=0||!length)return items[0].p
   if(u>=1)return items.at(-1).p
   const s=length*u
   let lo=0,hi=items.length-1
   while(hi-lo>1){const j=(hi+lo)>>1;if(items[j].s<s)lo=j;else hi=j}
   const a=items[lo],b=items[hi]
   return a.p.map((v,j)=>mix(v,b.p[j],(s-a.s)/(b.s-a.s)))
  }
  return {length,at}
 }
 function glide(u){
  // 只在全程两端加减速，中间连续通过每个读数。
  u=clamp(u)
  const k=.17
  return (u<k?u*u/(2*k):u>1-k?1-k-(1-u)**2/(2*k):u-k/2)/(1-k)
 }
 // 固定本次跟随方向。横向扫读靠近边界时只收紧偏移，不把文字来回翻到另一侧。
 function makeNote(d){
  const cfg=caption(d)
  if(!cfg.text||reduce.matches||d.manual)return null
  const tip=el(root,'div','motionNote',cfg.text)
  if(!noteColors[cfg.tone]||cfg.tone==='pink')Fastener.pinkLabel(tip)
  tip.setAttribute('aria-hidden','true')
  set(tip,{fontSize:cfg.size/16+'cqw',background:noteColors[cfg.tone]||noteColors.pink,opacity:0})
  let side='',w=0,h=0,measure=0
  function refresh(){
   const r=space(),b=tip.getBoundingClientRect()
   w=1600*b.width/r.width;h=900*b.height/r.height;measure=r.width
  }
  const api={tip,point:null,seconds:cfg.seconds,
   paint(alpha){
    if(!api.point||alpha<=0){tip.style.opacity='0';return}
    if(!measure||Math.abs(space().width-measure)>.5)refresh()
    const [x,y]=api.point
    if(!side)side=cfg.side==='auto'?(y>475?'above':'below'):cfg.side
    const left=side==='left',right=side==='right',up=side==='above'
    let l=x+(left?-w-72:right?78:-w*.42)
    let top=y+(up?-h-76:side==='below'?78:32)
    l=clamp(l,28,1572-w)
    if(left||right){
     const room=left?x-l-w:l-x
     const alt=y>465?-h-74:78
     top=mix(y+alt,top,ramp(room,14,65))
    }
    if(d.cleanup&&['left','auto'].includes(cfg.side)){
     l=clamp(x-w-115,26,1572-w)
     top=clamp(y-h*.5,142,250-h)
    }else if(d.type==='table'&&cfg.side==='auto'){
     const r=space(),b=sheetHost.querySelector('table').getBoundingClientRect()
     top=clamp((b.bottom-r.top)*900/r.height+25+.10*(y-440),25,850-h)
     l=clamp(x-w*.65,30,1570-w)
    }else if(d.type==='scrub'&&side==='above'){
     top=y-h-54
    }
    const outside=top<25||top+h>875
    if(outside){
     const free=x>800?x-w-80:x+78
     const k=clamp(Math.max(25-top,top+h-875)/55)
     l=clamp(mix(l,free,ease(k)),28,1572-w)
    }
    top=clamp(top,24,876-h)
    set(tip,{left:l/16+'%',top:top/9+'%',opacity:alpha})
   }
  }
  return api
 }
 // 只有路径时长读取动作档位。旁注可以提前出现或在终点停留，绝不改变路径或点击时刻。
 function travel(d,nominal,draw,base=1,delay=.18){
  const a=annotation,ratio=paceTable[paceKey(d)]/base
  const action=nominal/ratio,fade=.25
  const from=delay/ratio
  const stop=a?Math.max(action,from+2*fade+a.seconds*1000/beat):action
  let prev=-1
  run(stop,t=>{
   const tau=t>=action?nominal:t*ratio
   if(tau!==prev||t===0){draw(tau);prev=tau}
   if(a)a.paint(ramp(t,from,from+fade)*(1-ramp(t,stop-fade,stop)))
  })
 }
 // 连续扫读的端点取自渲染好的控件。传入的回调与手动读数共用。
 function scan(d,pad,locate,visit,release=()=>{}){
  const {hands}=cursors(1)
  let route=pathOf(locate()),width=space().width
  const duration=d.beats||Math.max(2.1,.94+route.length/240)
  takeOver(pad,release)
  travel(d,duration,t=>{
   layer.hidden=false
   const r=space()
   if(Math.abs(r.width-width)>.5){
    release();route=pathOf(locate());width=r.width
   }
   const u=glide((t-.42)/Math.max(.1,duration-.94))
   const here=route.at(u)
   const visible=ramp(t,0,.22)*(1-ramp(t,duration-.37,duration))
   const p=t>=duration?(release(),here):visit(here,t/duration,r)||here
   hands[0](p,null,visible)
  })
 }
 function guide(d){
  if(!d.guide?.length||d.manual||!fullEffect('sweep:'+d.type))return
  const route=d.guide.slice(-3)
  let pad,marks
  if(d.type==='table'){
   pad=sheetHost.querySelector('table')
   marks=route.map(([r,c])=>pad.tBodies[0].rows[r]?.cells[c])
  }else if(d.type==='trend'){
   pad=svg;marks=route.map(i=>svg.querySelectorAll('.data')[i]?.querySelector('text'))
  }else if(d.type==='scatter'){
   pad=svg;marks=route.map(i=>svg.querySelectorAll('g.sample')[i]?.querySelector('circle'))
  }else if(['rank','share','change'].includes(d.type)){
   pad=svg;marks=route.map(i=>svg.querySelectorAll('g.data')[i]?.querySelector('circle, text'))
  }else if(['pairs','linked'].includes(d.type)){
   pad=root.querySelector('.fView svg')
   marks=route.map(i=>pad?.querySelectorAll('.fInverse text')[i])
  }else return
  if(!pad||marks.length<2||marks.some(x=>!x))return
  const zoom=d.zoom&&fullEffect('zoom')?clamp(+d.zoom,1,1.32):1
  const origin=()=>{const r=space();return marks.map(m=>center(m,r))}
  const reset=()=>{pad.style.removeProperty('transform');pad.style.removeProperty('transform-origin')}
  cleanups.push(reset)
  function release(){reset();pad.onpointerleave?.()}
  scan(d,pad,origin,(point,v,r)=>{
   let [x,y]=point
   if(zoom>1){
    const limit=d.type==='trend'?1.32:1.12
    const k=1+(Math.min(limit,zoom)-1)*ramp(v,.03,.30)*(1-ramp(v,.73,.98))
    const b=pad.getBoundingClientRect()
    const [cx,cy]=[(b.left+b.width/2-r.left)*1600/r.width,(b.top+b.height/2-r.top)*900/r.height]
    pad.style.transformOrigin='center'
    pad.style.transform=(pad===svg?'translateX(-50%) ':'')+'scale('+k+')'
    x=cx+(x-cx)*k;y=cy+(y-cy)*k
   }
   pad.onpointermove?.({clientX:r.left+x*r.width/1600,clientY:r.top+y*r.height/900,pointerType:'mouse'})
   return [x,y]
  },release)
 }
 // 一次点击对应一次真实状态更新。路径长度只决定飞行时间，文字另行计时。
 function clickSequence(d,host,buttons,indices,apply,initial){
  const steps=indices.slice(-2)
  if(d.manual||!steps.length)return
  if(!fullEffect('pick')){apply(steps.at(-1));return}
  const {hands}=cursors(1)
  const targets=steps.map(i=>buttons[i])
  const aim=(b,r)=>{
   const [x,y]=center(b,r),box=b.getBoundingClientRect()
   return [x+box.width*490/r.width,y+box.height*180/r.height]
  }
  const start=()=>d.origin||[375,212]
  const r=space(),points=[start(),...targets.map(b=>aim(b,r))]
  let clock=.54
  const frames=targets.map((b,k)=>{
   const flight=Math.min(.24,.12+.00022*Math.hypot(points[k+1][0]-points[k][0],points[k+1][1]-points[k][1]))*1000/beat
   const begin=clock,arrive=begin+flight,tap=arrive+.023*1000/beat
   clock=tap+1.25
   return {begin,arrive,tap}
  })
  const length=clock+.25
  let last=-1
  takeOver(host)
  travel(d,length,t=>{
   layer.hidden=false
   if(t===0){last=-1;apply(initial)}
   const r=space(),points=[start(),...targets.map(b=>aim(b,r))]
   let p=points[0],age=-1
   for(let k=0;k<frames.length;k++){
    const f=frames[k]
    if(t<f.begin)break
    p=arc(points[k],points[k+1],ramp(t,f.begin,f.arrive),k%2?1:-1)
    if(t>=f.tap&&last<k){apply(steps[k]);last=k}
    age=t-f.tap
   }
   hands[0](p,null,ramp(t,0,.35)*(1-ramp(t,length-.4,length)),age)
  })
 }
 // 一个时间控件更新整组读数，用户接手时保留当前刻度。
 function scrub(d){
  const host=el(root,'div','scrub'),axis=el(host,'div','scrubAxis')
  const list=el(host,'div','scrubBars')
  const max=d.max||Math.max(1,...d.rows.flatMap(r=>r[1]))
  const items=d.rows.map(([name,vs],i)=>{
   const row=el(list,'div','scrubRow')
   el(row,'span','',name)
   const bar=el(el(row,'div','scrubRail'),'i','')
   bar.style.background=swatches[i%swatches.length]
   const out=el(row,'output','')
   return j=>{
    bar.style.transform='scaleX('+vs[j]/max+')'
    out.textContent=(vs[j]+' '+(d.unit||'')).trim()
   }
  })
  const n=d.ticks.length
  const control=slider(axis,d.ticks,d.field||'时间',i=>items.forEach(show=>show(i)),d.focus??0)
  if(d.manual||!d.guide?.length)return
  const route=d.guide.slice(-3)
  if(!fullEffect('sweep:'+d.type)){control.set(route.at(-1));return}
  const at=()=>{
   const r=space(),b=control.track.getBoundingClientRect()
   return route.map(i=>[(b.left+(i+.54)*b.width/n-r.left)*1600/r.width,(b.top+.72*b.height-r.top)*900/r.height])
  }
  scan(d,control.track,at,(point,t,r)=>{
   const b=control.track.getBoundingClientRect()
   control.position((point[0]*r.width/1600+r.left-b.left)/b.width)
  })
 }
 // 在同一张表上依次撤掉底纹与边线，数据、列宽、位置保持不变。
 // 由指针收掉折线的多余标注和网格，再把同一张图交给读数演示。
 function cleanTrend(d){
  if(d.manual||reduce.matches||!fullEffect('cleanTrend'))return
  const after=job,first=svg.querySelector('g.data')
  if(!first)return
  const grid=node('g',{class:'cleanupGrid','pointer-events':'none','aria-hidden':true},svg)
  svg.prepend(grid)
  const labels=node('g',{class:'cleanupLabels','pointer-events':'none','aria-hidden':true},svg)
  for(let i=0;i<=4;i++){
   const y=354-326*i/4
   node('path',{d:'M73 '+y+'H881',stroke:'#cfdee8','stroke-width':1.4,pathLength:1,'stroke-dasharray':'1 1'},grid)
  }
  const values=[]
  for(const [i,g] of [...svg.querySelectorAll('g.data')].entries()){
   if(i%Math.max(1,Math.ceil(d.ticks.length/7)))continue
   const dot=[...g.querySelectorAll('circle.dot')].sort((a,b)=>a.cy.baseVal.value-b.cy.baseVal.value)[0]
   const x=dot.cx.baseVal.value,y=dot.cy.baseVal.value-19
   const label=node('text',{x,y,class:'small','text-anchor':'middle',stroke:'white','stroke-width':5,'paint-order':'stroke'},labels)
   label.textContent=d.rows[[...g.querySelectorAll('circle.dot')].indexOf(dot)][1][i]
   values.push([label,x,y])
  }
  const hand=node('path',{d:Fastener.arrowShape,fill:'#1e1e2e',stroke:'white','stroke-width':2,'stroke-linejoin':'round'},labels)
  const dot=first.querySelector('.dot')
  const corner=[values[0][1]+6,values[0][2]-4],end=[881,354]
  const start=[dot.cx.baseVal.value+128,Math.max(15,corner[1]-109)]
  const duration=5
  if(!after)for(const e of ['pointerdown','pointermove','keydown'])listen(svg,e,interrupt,true)
  run(duration+(after?.end||0),t=>{
   if(t>=duration){
    grid.style.display=labels.style.display='none'
    after?.draw(t-duration)
    return
   }
   if(layer)layer.hidden=true
   if(!t){svg.onpointerleave?.();hideNote()}
   labels.style.display=grid.style.display=''
   const p=t<1.25?arc(start,corner,ramp(t,.25,1.25)):arc(corner,end,ramp(t,1.56,3.6),-1)
   for(const [label,x] of values){
    const off=1.25+.62*(x-73)/808,f=ramp(t,off,off+.4)
    attrs(label,{opacity:1-f,transform:'translate('+(12*f)+' 0)'})
   }
   for(const path of grid.children)path.style.strokeDashoffset=ramp(t,3.6,4.7)
   const press=Math.sin(Math.PI*ramp(t,1.25,1.56))+Math.sin(Math.PI*ramp(t,3.6,3.91))
   attrs(hand,{opacity:ramp(t,0,.2)*(1-ramp(t,4.35,4.8)),transform:'translate('+p.join(' ')+') scale('+(1-.14*press)+')'})
  })
 }

 // 散点精简。只叠加可撤下的标注，位置、底色和读数仍由原图持有。
 function cleanScatter(d){
  if(d.manual||reduce.matches||!fullEffect('cleanScatter'))return
  const scanJob=job,zero=svg.querySelector(':scope>text')
  const guides=node('g',{class:'cleanupGrid','aria-hidden':true,'pointer-events':'none'},svg)
  svg.prepend(guides)
  const lines=[]
  for(let j=0;j<=4;j++){
   const x=100+284*j,y=460-101*j
   for(const path of ['M100 '+y+' H1236','M'+x+' 460 V56']){
    lines.push(node('path',{d:path,pathLength:1,fill:'none',stroke:'#ccdbe4','stroke-width':1.5,'stroke-dasharray':'1 1'},guides))
   }
  }
  const group=node('g',{class:'cleanupLabels','aria-hidden':true,'pointer-events':'none'},svg)
  const zeros=[[100,497],[66,460]].map(([x,y])=>{
   const n=zero.cloneNode(true)
   group.append(n)
   return {n,x:x-66,y:y-497}
  })
  const labels=[]
  let right=-Infinity
  for(const [i,[a,b]] of d.points.entries()){
   const x=100+1136*a/d.xMax,y=460-404*b/d.yMax
   if(x<right||y<92||d.featured?.includes(i))continue
   const n=node('text',{x,y:y-24,class:'small','text-anchor':'middle','paint-order':'stroke',stroke:'white','stroke-width':6},group)
   n.textContent=b+' '+d.yUnit
   labels.push({n,x,y});right=x+136
  }
  const readout=svg.querySelectorAll('g.sample')[d.points.length]
  const hand=node('path',{d:Fastener.arrowShape,fill:'#1e1e2e',stroke:'white','stroke-width':2,'stroke-linejoin':'round'},group)
  const duration=8
  const hide=()=>{
   guides.style.display=group.style.display='none'
   zero.style.opacity=''
   if(readout)readout.style.opacity=''
  }
  if(!scanJob)for(const event of ['pointerdown','pointermove','keydown'])listen(svg,event,e=>{
   if(e.isTrusted&&(event!=='pointermove'||e.movementX||e.movementY))interrupt()
  },true)
  const sweep=pathOf([[100,439],...[...labels].map(({x,y})=>[x+8,y-15]),[1236,56]])
  run(duration+(scanJob?.end||0),t=>{
   if(t>=duration){
    hide()
    scanJob?.draw(t-duration)
    return
   }
   if(layer)layer.hidden=true
   if(!t){svg.onpointerleave?.();hideNote()}
   guides.style.display=group.style.display=''
   const pos=sweep.at(glide((t-.25)/3.1))
   for(const {n,x} of labels){
    const f=ramp(pos[0],x-12,x+62)
    attrs(n,{opacity:1-f,transform:'translate('+(-f*12)+' 0)'})
   }
   const wipe=ramp(t,3.35,5.6),merge=ramp(t,5.92,7.07)
   for(const n of lines)n.style.strokeDashoffset=wipe
   for(const {n,x,y} of zeros)attrs(n,{transform:'translate('+x*(1-merge)+' '+y*(1-merge)+')',opacity:1-ramp(merge,.72,1)})
   zero.style.opacity=ramp(merge,.72,1)
   if(readout)readout.style.opacity=ramp(t,7.1,7.84)
   const p=t<3.35?pos:t<5.6?line([1236,56],[100,460],wipe):line([100,460],[66,497],merge)
   const press=Math.sin(Math.PI*ramp(t,5.6,5.92))
   attrs(hand,{opacity:ramp(t,0,.24)*(1-ramp(t,7,7.52)),transform:'translate('+p.join(' ')+') scale('+(1-.14*press)+')'})
  })
 }

 function simplify(d){
  const table=sheetHost.querySelector('table')
  const tools=el(root,'div','stripTools')
  const keys=['wash','rules']
  const toggle=(i,on)=>{
   table.classList.toggle(keys[i],on)
   buttons[i].setAttribute('aria-pressed',String(on))
   buttons[i].textContent=(on?'去掉':'恢复')+(i?'边线':'底色')
  }
  const buttons=keys.map((k,i)=>{
   const b=el(tools,'button','')
   b.onclick=()=>toggle(i,!table.classList.contains(k))
   return b
  })
  const apply=step=>keys.forEach((k,i)=>toggle(i,step<i))
  apply(-1)
  clickSequence(d,tools,buttons,[0,1],apply,-1)
  for(const kind of ['pointermove','pointerdown','keydown'])listen(table,kind,e=>{if(kind==='pointermove'&&!e.movementX&&!e.movementY)return;if(!d.manual&&job?.t<job?.end){cancelAnimationFrame(raf);job.t=job.end;layer.hidden=true;hideNote()}},true)
 }
 // 同一个色块先给第一句施力，再沿入场方向交给下一句。
 function handoff(d){
  const host=el(root,'div','passStage')
  const mark=el(host,'i','passCap')
  const nodes=[d.title,d.next].map(s=>el(host,'span','',s))
  const vertical=d.axis==='y'
  const delay=d.hold||2.5
  const end=delay+2.25
  function draw(t){
   const a=entry(t),p=ramp(t,delay,delay+.75),q=ramp(t,delay-lead,delay+.68)
   const arc=Math.sin(Math.PI*q),em=parseFloat(getComputedStyle(host).fontSize)
   const first=nodes[0].offsetWidth/em,second=nodes[1].offsetWidth/em
   const x=mix(-first/2,-second/2,q)+(vertical?0:a.cap),y=-.56+(vertical?a.cap-1.1*arc:0)
   const pre=Math.sin(Math.PI*clamp((t-delay+.25)/.25))**2
   set(mark,{opacity:.67*a.ink,background:q<.72?swatches[0]:swatches[1],
    transform:'translate('+x+'em,'+y+'em) scale('+(1+arc*.2)+','+(a.h-.22*pre+.2*arc)+')'})
   const move=(x,y,k=1)=>'translate(-50%,-50%) translate('+x+'em,'+y+'em) scale('+k+')'
   set(nodes[0],{opacity:a.alpha*(1-p),transform:vertical?move(0,a.y-1.35*p):move(a.y-1.35*p,0)})
   set(nodes[1],{opacity:p,transform:move(vertical?0:2.7*(1-p),vertical?1.1*(1-p):0)})
  }
  if(!fullEffect('handoff')||d.manual)draw(end)
  else run(end,draw)
 }
 function tiles(d){
  const box=el(root,'div','tiles'),k=Math.sqrt(d.rows.length),n=d.ticks.length
  if(k===4)box.classList.add('dense')
  const plots=d.rows.map(([name,vs],i)=>{
   const cell=attrs(el(box,'div','tile'),{tabindex:0,role:'slider','aria-label':name,'aria-valuemin':0,'aria-valuemax':n-1})
   const title=el(cell,'div','');el(title,'b','',name)
   const meta=el(title,'small','')
   const plot=node('svg',{viewBox:'0 0 600 220',preserveAspectRatio:'none','aria-hidden':true},cell)
   const color=['#3073a7','#208471','#7656a3','#e19747'][i%4]
   const high=Math.max(...vs),low=Math.min(0,...vs),axis=snapAxis()
   const points=vs.map((v,j)=>[15+j*570/(n-1),198-175*(v-low)/(high-low||1)])
   node('polyline',{points:points.map(p=>p.join(',')).join(' '),stroke:color,fill:'none','stroke-width':3.2,'stroke-linejoin':'round'},plot)
   const bases=points.map(([x,y])=>circle(x,y,linePointRadius,color,0,plot,color))
   const pointAt=lineGlider(plot,plot,bases,pink)
   const slider=node('rect',{class:'marker',x:-14,y:213,width:28,height:5,rx:2.5,fill:pink,'pointer-events':'none'},plot)
   const stops=points.map(p=>p[0])
   let active=-1
   function setAt(j){
    if(active===j)return
    pointAt(j)
    meta.style.fontWeight='600'
    slider.style.transform='translateX('+points[j][0]+'px)'
    active=j;meta.textContent=d.ticks[j]+'　'+vs[j]+(d.unit||'')
    attrs(cell,{'aria-valuenow':j,'aria-valuetext':meta.textContent})
   }
   function follow(x){
    const j=axis.at(x,stops)[0]
    setAt(j)
    if(d.sync)for(const target of plots)if(target.cell!==cell)target.sync(j)
   }
   cell.onpointermove=cell.onpointerdown=e=>{const b=plot.getBoundingClientRect();follow((e.clientX-b.left)*600/b.width)}
   cell.onkeydown=e=>{
    if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key))return
    e.preventDefault();e.stopPropagation()
    const j=clamp(active+(['ArrowUp','ArrowRight'].includes(e.key)?1:-1),0,n-1)
    if(d.sync)for(const target of plots)target.sync(j)
    else setAt(axis.reset(j)[0])
   }
   setAt(0);return {cell,plot,points,follow,sync:j=>setAt(axis.reset(j)[0])}
  })
  // 将 600 × 220 小图的非等比缩放抵消，保持底点和读数点同心、正圆。
  function sizeDots(plot,b,r){
   if(!b.width||!b.height)return
   const sx=600*r.width/(1600*b.width)
   plot.style.setProperty('--sx',sx)
   plot.style.setProperty('--sy',sx*b.width*220/(600*b.height))
  }
  const {hands}=cursors(d.sync?1:plots.length)
  function layout(progress){
   plots.forEach(({cell},i)=>{
    const z=i?1/k:mix(1,1/k,progress)
    set(cell,{left:(i%k)*100/k+'%',top:Math.floor(i/k)*100/k+'%',width:z*100+'%',height:z*100+'%',opacity:i?ramp(progress,.58,1):1,visibility:i&&!progress?'hidden':'visible',pointerEvents:i&&progress<1?'none':'auto'})
   })
  }
  if(fullEffect('tiles')&&!d.manual)travel(d,d.beats||6,age=>{
   const t=age*6/(d.beats||6)
   layer.hidden=false
   const progress=ramp(t,1.5,2.25)
   layout(progress)
   const r=space(),bounds=plots.map(a=>a.plot.getBoundingClientRect())
   plots.forEach(({points,follow},i)=>{
    const b=bounds[i],delay=(i*7%16)/31
    sizeDots(plots[i].plot,b,r)
    if(i&&d.sync)return
    const m=t<2.25&&!i?.48*ramp(t,0,1.4):mix(i%2?1:i?0:.48,i%2?0:1,ramp(t,2.25+delay,5.28+delay/2))
    const index=m*(n-1),j=Math.min(n-2,Math.floor(index)),p=points[j],q=points[j+1]
    const x=mix(p[0],q[0],index-j),y=mix(p[1],q[1],index-j)
    follow(x)
    const show=ramp(t,i?2.25+delay:.1,i?2.5+delay:.3)*(1-ramp(t,5.62,6))
    hands[i]([(b.left-r.left+x*b.width/600)*1600/r.width,(b.top-r.top+y*b.height/220)*900/r.height],null,show,-1,mix(1,k===4?.49:.75,progress))
   })
  },1.20)
  if(!fullEffect('tiles')||d.manual){
   cancelAnimationFrame(raf);layout(1);layer.hidden=true;job=null
   const r=space()
   plots.forEach(({plot})=>sizeDots(plot,plot.getBoundingClientRect(),r))
  }
  function finish(){
   if(!job||job.t>=job.end)return
   cancelAnimationFrame(raf);layout(1);layer.hidden=true;hideNote();job.t=job.end
   const r=space()
   plots.forEach(({plot})=>sizeDots(plot,plot.getBoundingClientRect(),r))
  }
  for(const key of ['pointerdown','pointermove','keydown'])listen(box,key,e=>{if(key!=='pointermove'||e.movementX||e.movementY)finish()},true)
 }
 // 四个或十六个窗口用真实图表绘制。首屏缩入左上角，或由一支指针分开完成四组换装。
 function wall(d){
  const box=el(root,'div','fxWall'),k=Math.sqrt(d.panels.length),remodel=d.mode==='remodel'
  const panes=d.panels.map((p,i)=>{
   const pane=el(box,'section','fxPane'),block=el(pane,'div','fxBlock')
   const head=el(block,'h2','',p.title)
   const tone=['blue','mint','lilac','yellow'][i%4]
   Fastener.highlight(head,{tone})
   const [w,h]=p.type==='pairs'?[580,406]:p.type==='scatter'?[1376,534]:plots[p.type].slice(1)
   const g=Fastener.svgNode(block,'svg',{viewBox:'0 0 '+w+' '+h,'aria-label':p.title,role:'img'})
   g.dataset.type=p.type;g.dataset.title=p.title
   if(p.type==='pairs')Fastener.pairs(g,p)
   else if(p.type==='scatter')cleanups.push(Fastener.scatter(g,p))
   else Fastener.charts(g,{colors,pink,ink})[p.type](p)
   g.removeAttribute('tabindex')
   const shape=remodel?el(block,'div','fxRules'):null
   let stroke=null
   if(remodel)stroke=el(block,'i','fxRule')
   const n=p.points?.length||g._stops?.length||1
   const points=p.points?.map(([x,y])=>[100+1136*x/p.xMax,460-404*y/p.yMax])
   const path=points?pathOf([points[0],points[Math.floor(n/2)],points.at(-1)]):null
   const move=u=>{
    const a=i%2?1-u:u
    const stops=g._stops
    const v=stops?mix(stops[0],stops[n-1],a):0
    const [x,y]=path?path.at(a):g._horizontal===false?[w*.26,v]:[v,h*.82]
    const pos=new DOMPoint(x,y).matrixTransform(g.getScreenCTM())
    g.onpointermove?.({pointerType:'mouse',clientX:pos.x,clientY:pos.y})
    const r=space()
    return [(pos.x-r.x)*1600/r.width,(pos.y-r.y)*900/r.height]
   }
   return {pane,block,head,g,shape,stroke,move}
  })
  const {hands}=cursors(panes.length)
  const length=d.beats||(remodel?10:6),full=fullEffect('wall:'+d.mode)&&!d.manual
  function paint(age){
   const q=clamp(age/length),u=full?q:1
   const shrink=remodel||k===4?1:ramp(u,0,.19)
   layer.hidden=u===1
   panes.forEach(({pane,block,shape,stroke},i)=>{
    const z=i?1/k:mix(1,1/k,shrink)
    const appear=i&&!remodel&&k===2?ramp(u,.07,.19):1
    set(pane,{width:z*100+'%',height:z*100+'%',left:i%k*100/k+'%',top:Math.floor(i/k)*100/k+'%',opacity:appear})
    if(remodel){
     const st=.27+.042*(i%3),a=ramp(u,st,st+.064),b=ramp(u,st+.126,st+.194)
     shape.style.opacity=1-a;stroke.style.opacity=1-b
     block.style.transform='translateX('+(-3*(1-b))+'%) scale('+(.93+.07*b)+')'
    }
   })
   for(const [i,pane] of panes.entries()){
    const at=remodel?.27+.042*(i%3):0,ready=remodel?.59:k===2?.19:0
    const delay=(i*11%16)*.0028
    const local=clamp((u-ready-delay)/(1-ready-delay))
    const a=local+[.74,.62,.82,.68][i%4]*local*(1-local)*(2*local-1)
    if(remodel&&u<ready){
     const origin=d.origin||[800,450],target=center(pane.shape),finish=center(pane.stroke)
     const atTime=v=>v<at?arc(origin,target,ramp(v,.105,at),i%2?-1:1):arc(target,finish,ramp(v,at+.045,at+.126))
     const pos=atTime(u),tap=(u-(u>=at+.126?at+.126:at))*length
     hands[i](pos,shortTrail(pos,atTime(u-.01)),ramp(u,i?.105:0,i?.13:.066)*(1-ramp(u,.53,.59)),tap,.76)
    }else{
     const pos=pane.move(a)
     const opacity=ramp(local,0,.082)*(1-ramp(local,.90,.995))
     hands[i](pos,null,opacity,-1,k===4?.49:.76)
    }
   }
  }
  if(full)travel(d,length,paint,1.20)
  else paint(length)
 }


 function dataView(d){
  const frame=el(root,'div','fView '+d.type)
  const chart=(w,h,title=d.title,parent=frame)=>Fastener.svgNode(parent,'svg',{viewBox:'0 0 '+w+' '+h,'aria-label':title,role:'group'})
  if(d.type==='pairs')Fastener.pairs(chart(580,406),d)
  if(d.type==='pie'){
   const pie=Fastener.pie(chart(1376,534),d)
   cleanups.push(pie.destroy)
  }
  if(d.type==='units')Fastener.units(chart(1376,544),d)
  if(d.type==='calendar'){
   const result=el(frame,'div','fTotal')
   result.setAttribute('aria-live','polite')
   const total=d.counts.reduce((v,n)=>v+n,0)
   const show=i=>{
    const unit=d.unit??'篇'
    const label=i<0?'全部':i===12?'往年':(i+1)+' 月'
    result.textContent=label+'　'+(i<0?total:d.counts[i])+' '+unit+(i<0?'':'　占 '+(total?100*d.counts[i]/total:0).toFixed(1)+'%')
   }
   Fastener.calendar(el(frame,'div',''),d,show)
   show(d.focus??-1)
  }
  if(d.type==='linked'){
   const palette=['#3073a7','#7656a3']
   const legend=el(frame,'div','fKeys')
   d.labels.forEach((s,i)=>el(legend,'span','',s).style.setProperty('--key',palette[i]))
   const parts=d.panels.map(p=>{
    const box=el(frame,'div','panel')
    el(box,'div','',p.title)
    const g=chart(654,340,p.title,box)
    g.tabIndex=0
    return Fastener.linePlot(g,{values:p.values,ticks:d.ticks,ys:p.ys,colors:palette,options:{below:[1],format:v=>v.toFixed(d.digits??0)}})
   })
   Fastener.synchronize(...parts)
  }
 }
 function draw(d){
  const header=one('header')
  header.classList.remove('enter','cue')
  header.style.setProperty('--kit-in',(.5*beat/rate)+'ms')
  void header.offsetWidth
  if(fullEffect('heading'))header.classList.add('enter')
  else if(((d.clicks||d.cleanup)&&fullEffect('pick'))||(d.guide&&fullEffect('sweep:'+d.type))||(d.type==='sliders'&&d.ends&&fullEffect('split')))header.classList.add('cue')
  if(d.type==='effect'){
   const view=FastenerMotion.create(root,d)
   cleanups.push(view.destroy)
   if(d.manual||!fullEffect('effect:'+d.effect))view.paint(view.beats)
   else run(view.beats,view.paint)
  }
  if(d.type==='wall')wall(d)
  if(d.type==='title')title(d)
  if(d.type==='outro'){
   outro(d)
   if(d.manual||!fullEffect('outro')){cancelAnimationFrame(raf);job.draw(job.end);job=null}
  }
  if(d.type==='highlight')showHighlight(d)
  if(d.type==='list')showList(d)
  if(d.type==='handoff')handoff(d)
  if(d.type==='scrub')scrub(d)
  if(d.type==='table'&&d.cleanup)simplify(d)
  if(d.type==='options')options(d)
  if(d.type==='cursorSplit')cursorSplit(d)
  if(d.type==='sliders')sliders(d)
  if(d.type==='tiles')tiles(d)
  if(['pairs','pie','units','calendar','linked'].includes(d.type))dataView(d)
  guide(d)
  if(d.type==='scatter'&&d.cleanup)cleanScatter(d)
  if(d.type==='trend'&&d.cleanup)cleanTrend(d)
 }
 return {reset,draw,replay,fullEffect,beatMs:()=>beat}
})()
