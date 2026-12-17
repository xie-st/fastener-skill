// fastener 片内特效。无需框架或播放服务。一次挂载只绘制所在容器，不碰页面导航。
const FastenerMotion=(()=>{
'use strict'
const editions=['question','bounce','reel','relay','crowd','join','curtain','outro']
const tones={blue:'#89b4fa',mint:'#94e2d5',pink:'#f5b4de',lilac:'#cba6f7',yellow:'#f9e2af',peach:'#fab387'}
const clamp=x=>Math.max(0,Math.min(1,x)),mix=(a,b,u)=>a+(b-a)*u
const ease=t=>{t=clamp(t);return t*t*(3-2*t)}
const ramp=(t,a,b)=>ease((t-a)/(b-a))
const span={lead:1/16,peak:.25,contact:.375,titleIn:.5,transfer:.75,markOut:.25}
const cx=800,cy=450,gx=x=>112+x*137.6,gy=y=>63+y*77.4
const textEntry=age=>(age-span.lead)/(span.titleIn-span.lead)
const blend=(a,b,f)=>'rgb('+[1,3,5].map(n=>Math.round(mix(parseInt(a.slice(n,n+2),16),parseInt(b.slice(n,n+2),16),f))).join(',')+')'
// 从分镜提取。入场、蓄力、碰撞和落地都以拍计，换速度时不改变路径。
function spring(t,w=5.7,d=6.35){
 if(t<=0)return 0
 if(t>=1)return 1
 const f=x=>1-Math.exp(-d*x)*(Math.cos(w*x)+d/w*Math.sin(w*x))
 return f(t)/f(1)
}
const travel=(u,a,b)=>spring((u-a)/(b-a))
function glide(t){
 const x=clamp(t),p=6.35
 return (1-(1+p*x)*Math.exp(-p*x))/(1-(1+p)*Math.exp(-p))
}
function titlePose(progress,distance){
 const p=clamp(progress),contact=textEntry(span.contact)
 const lift=Math.min(5,distance*.05)
 const y=distance*(1-ease(p/contact))-lift*ramp(p,.4,contact)+lift*ramp(p,contact,1)
 return {y,alpha:ramp(p,0,.49)}
}
function inkEntry(age,distance){
 const top=-.24*distance,at=span.contact
 const alpha=ramp(age,0,.49*(span.titleIn-span.lead))
 if(age<span.peak)return {y:mix(distance,top,ease(age/span.peak)),alpha,h:1}
 if(age<at){
  const fall=(age-span.peak)/(at-span.peak)
  return {y:mix(top,titlePose(textEntry(at),distance).y,fall*fall),alpha,h:1}
 }
 const reset=clamp((age-at)/(span.titleIn-at))
 const h=1-.09*Math.sin(Math.PI*reset)**2
 return {y:titlePose(textEntry(age),distance).y,alpha,h}
}
function passMark(age,time=span.transfer){
 const p=clamp(age/time),u=clamp(1+age/span.markOut),v=clamp((age-time)/span.markOut)
 const press=Math.sin(Math.PI*u)**2,land=Math.sin(Math.PI*v)**2
 const squash=.14*press+.10*land
 return {p,x:ease(p),arc:4*p*(1-p),w:1+.45*squash,h:1-squash}
}
function impact(t,from,meet,finish,ratio){
 if(t<=0)return from
 if(t>=1)return finish
 if(t<ratio)return mix(from,meet,Math.pow(t/ratio,1.70))
 const age=(t-ratio)/(1-ratio)
 const v=1.70*(from-meet)/(meet-finish)*(1-ratio)/ratio
 const d=6.6,b=4.55
 return finish+(meet-finish)*Math.exp(-d*age)*(Math.cos(b*age)+(d-v)/b*Math.sin(b*age))
}
const style=':host{display:block;position:relative;width:100%;aspect-ratio:16/9;overflow:hidden;isolation:isolate;pointer-events:none}*{box-sizing:border-box}.board{width:1600px;height:900px;position:absolute;top:0;left:0;transform-origin:0 0;overflow:hidden;color:var(--ink,#16283b);font:400 104px/1.2 var(--song,STZhongsong,"华文中宋","Source Han Serif SC",SimSun,serif);letter-spacing:.018em}i,span,div,svg{display:block;position:absolute;left:0;top:0}span{width:max-content;white-space:pre}i{height:1px;width:1px;font-style:normal;transform-origin:50% 50%}svg{overflow:visible}'
const attach=(root,tag,cls='')=>{const n=document.createElement(tag);n.className=cls;root.append(n);return n}
const css=(n,s)=>Object.assign(n.style,s)
const place=(n,x,y,a=1,more='')=>css(n,{opacity:clamp(a),transform:'translate3d('+x+'px,'+y+'px,0) translate(-50%,-50%) '+more})
function scene(board,d){
 const label=(s,px,root=board,limit=1376)=>{
  const n=attach(root,'span')
  n.textContent=String(s??'')
  n.style.fontSize=px+'px'
  if(n.offsetWidth>limit)n.style.fontSize=(px*limit/n.offsetWidth)+'px'
  return n
 }
 const size=n=>parseFloat(n.style.fontSize)
 const tone=tones[d.tone]||tones.blue
 const target=tones[d.to]||tones.mint
 const hold=d.hold??2.5
 const cap=(root=board)=>attach(root,'i')
 const ink=(mark,x,y,px,c,o=1,sx=1,sy=1,angle=0,width=1.25)=>{
  const w=px*width,h=px*.48
  css(mark,{background:c,width:w+'px',height:h+'px',opacity:.62*clamp(o),
   transform:'translate3d('+x+'px,'+y+'px,0) rotate('+angle+'deg) scale('+sx+','+sy+')'})
 }
 function lead(n,m,t,x=cx,y=cy,alpha=1){
  const px=size(n),p=titlePose(textEntry(t),px),a=inkEntry(t,px)
  place(n,x,y+p.y,p.alpha*alpha)
  ink(m,x-n.offsetWidth/2,y-.58*px+a.y,px,tone,alpha*a.alpha,1,a.h,0,Math.min(1.25,n.offsetWidth/px))
 }
 if(d.effect==='question'){
  const a=cap(),b=cap(),q=label(d.title,106)
  const l=label(d.words[0],81,board,665),r=label(d.words[1],81,board,665)
  const px=Math.min(size(l),size(r))
  l.style.fontSize=r.style.fontSize=px+'px'
  const start=hold+.45,launch=start+1.42
  return [launch+1.36,t=>{
   const lift=ramp(t,hold,hold+.375)
   lead(q,a,t,cx,cy-54*lift,1-lift)
   const age=t-start,pose=titlePose(textEntry(age),px),enter=inkEntry(age,px)
   const jump=passMark(t-launch)
   const off=(l.offsetWidth+r.offsetWidth)/2,left=cx-off
   const answer=titlePose((t-launch-.25)/.5,px)
   place(l,left+l.offsetWidth/2,cy+pose.y,pose.alpha)
   place(r,cx+l.offsetWidth/2,cy+answer.y,answer.alpha)
   ink(b,left+l.offsetWidth*jump.x,cy-.58*px+enter.y-36*jump.arc,px,blend(tone,target,ramp(jump.p,.69,1)),enter.alpha,jump.w,enter.h*jump.h)
  }]
 }
 if(d.effect==='bounce'||d.effect==='join'){
  const m=cap(),n=label(d.title,d.effect==='join'?130:115)
  return [Math.max(2.1,hold),age=>{
   const px=size(n),p=titlePose(textEntry(age),px),enter=inkEntry(age,px)
   place(n,cx,cy+p.y,p.alpha)
   const t=age*.5
   let sx=1,sy=1,dy=0,angle=0
   if(d.effect==='bounce'){
    const lift=clamp((t-.377)/.325),arc=4*lift*(1-lift)
    angle=arc*(-2.1-5.7*Math.sin(2*Math.PI*lift))
    const push=ramp(t,.299,.362)-ramp(t,.362,.421),land=ramp(t,.668,.727)-ramp(t,.727,.842)
    const press=.115*push+.128*land
    dy=-.185*arc*px;sx=1+.43*press;sy=1-press+.055*arc
   }else{
    const joined=ramp(t,.164,.359),edge=21+29.12*joined
    m.style.maskImage=joined===1?'none':'linear-gradient(black,black),linear-gradient(black,black)'
    m.style.maskSize='100% '+edge+'%,100% '+edge+'%';m.style.maskPosition='center top,center bottom';m.style.maskRepeat='no-repeat'
    sy=1+.42*(1-joined)
   }
   ink(m,cx-n.offsetWidth/2,cy-.58*px+enter.y+dy,px,tone,enter.alpha,sx,enter.h*sy,angle,Math.min(1.25,n.offsetWidth/px))
  }]
 }
 if(d.effect==='reel'){
  const ns='http://www.w3.org/2000/svg'
  const stripe=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path')
  stripe.setAttribute('viewBox','0 0 100 45');stripe.setAttribute('preserveAspectRatio','none')
  stripe.append(path);board.append(stripe)
  const fixed=label(d.title,102,board,552),slot=attach(board,'div')
  const items=d.words.map(s=>label(s,102,slot,532))
  css(slot,{width:'578px',height:'190px',overflow:'hidden'})
  const dest=gx(6)+51,spinAt=2*hold
  return [spinAt+1.85,t=>{
   const a=inkEntry(t,size(fixed)),f=titlePose(textEntry(t),size(fixed))
   const jump=passMark(t-hold,.5),close=ramp(t,hold,hold+.5)
   const x=mix(cx,gx(3.4),close)
   place(fixed,x,cy+f.y,f.alpha,'scale('+mix(1,40/size(fixed),close)+')')
   fixed.style.color=blend('#16283b','#4c4f69',close)
   const push=dest+1050*(1-clamp((t-hold)/.5))**3
   const spin=ramp(t,spinAt+.25,spinAt+1.25)
   place(slot,push,cy)
   items.forEach((n,i)=>place(n,289,95+(i-spin)*191,1,'perspective(650px) rotateX('+(-50*(i-spin))+'deg)'))
   const arc=clamp((t-spinAt-.25+span.lead)/(1+span.lead))
   const pull=99*Math.sin(Math.PI*arc)**2,edge=61*Math.sin(Math.PI*clamp((arc-.125)/.875))**2
   const bend=pull-edge,top=-bend,bottom=45-bend-.18*Math.max(0,bend)
   path.setAttribute('d','M0 0 C22 0 31 '+top+' 50 '+top+' S78 0 100 0 V45 C78 45 69 '+bottom+' 50 '+bottom+' S22 45 0 45 Z')
   const press=Math.sin(Math.PI*clamp((t-spinAt-1.266)/.39))
   path.setAttribute('fill',t<spinAt?blend(tone,target,ramp(jump.p,.76,1)):blend(target,tones.lilac,ramp(t,spinAt+1.266,spinAt+1.542)))
   const px=mix(size(fixed),mix(size(items[0]),size(items[1]),spin),jump.x)
   const xx=mix(cx-fixed.offsetWidth/2,dest-mix(items[0].offsetWidth,items[1].offsetWidth,spin)/2,jump.x)
   const yy=cy-.58*px+a.y-41*jump.arc-edge
   css(stripe,{width:1.25*px+'px',height:.48*px+'px',opacity:.62*a.alpha,transform:'translate('+xx+'px,'+yy+'px) scale('+(jump.w+.12*press)+','+(a.h*jump.h-.15*press)+')'})
  }]
 }
 if(d.effect==='relay'){
  const m=cap(),main=label(d.title,85,board,504),side=label(d.words[0],85,board,504),last=label(d.words[1],85,board,850)
  return [2*hold+2,t=>{
   const h=clamp((t-hold)/.72),v=clamp((t-2*hold)/.956)
   const p=impact(h,1910,cx+gx(7)-gx(3),gx(7),.44),x=h<.44?cx:p-(gx(7)-gx(3))
   const pushed=impact(v,1030,cy+gy(6)-gy(4),gy(6),.592)
   const groupY=v<.592?cy:pushed-(gy(6)-gy(4))
   const catchUp=clamp(t-2*hold),compact=glide((t-2*hold-.5)/.75)
   const zoom=1-.5*compact,ty=pushed-(gy(6)-gy(5.5))*compact
   const shift=x=>cx+(x-cx)*zoom
   const f=titlePose(textEntry(t),100),a=inkEntry(t,100)
   for(const [n,q] of [[main,x],[side,p]]){
    place(n,shift(q),groupY+f.y,f.alpha,'scale('+mix(1,40/size(n),compact)+')')
    n.style.color=blend('#16283b','#4c4f69',compact)
   }
   place(last,cx,ty)
   const flight=clamp(t-hold),arc=4*flight*(1-flight),drop=4*catchUp*(1-catchUp)
   const pulse=(start)=>Math.sin(Math.PI*clamp((t-start)/.25))**2
   const stretch=pulse(hold-span.lead),press=pulse(2*hold-span.lead)
   const squash=.21*(pulse(hold+.96)+pulse(2*hold+.96))+.18*press
   const px=mix(mix(size(main),size(side),flight),size(last),catchUp)
   const xx=mix(mix(cx-main.offsetWidth/2,gx(7)-side.offsetWidth/2,flight),cx-last.offsetWidth/2,catchUp)-28*drop-5*stretch
   const yy=mix(groupY,ty,catchUp)-.58*px-76*arc-71*drop+a.y
   const tint=t<2*hold?blend(tone,tones.lilac,ramp(flight,.86,1)):blend(tones.lilac,target,ramp(catchUp,.86,1))
   ink(m,xx,yy,px,tint,a.alpha,1-.19*stretch+.1*arc+.54*squash,a.h*(1+.12*stretch-.07*arc-squash+.14*drop),(-8+7*flight)*arc+6.2*drop)
  }]
 }

 if(d.effect==='crowd'){
  // 分镜中的四次挤入。各组先让出半格，下一组接手时回弹。文字只填实际有的槽位。
  const slots=[
   [[1,3,54],[1,4.5,61],[1.5,6,66],[1.5,7,50]],
   [[9,3,55],[9,4.5,61],[8.5,6,64],[8.5,7,51]],
   [[1,.5,64],[3.5,.5,58],[6.5,.5,67],[9,.5,64],[3,2,53],[5,2,59],[7,2,51]],
   [[1,9.5,65],[3.5,9.5,63],[6.5,9.5,68],[9,9.5,60],[3.5,8,54],[6.5,8,60]]
  ]
  const order=[0,1,2,3,0,1,2,3,0,1,2,3,0,1,2,3,2,3,2,3,2]
  const count=[0,0,0,0],m=cap(),title=label(d.title,98,board,834)
  const body=d.words.map((s,i)=>{
   const g=order[i],j=count[g]++,slot=slots[g][j]
   const [x,y,px]=slot,mark=d.accents?.includes(i)?cap():null
   const n=label(s,px,board,g<2?296:284)
   return {g,j,x:gx(x),y:gy(y),n,mark}
  })
  return [hold+4.25,t=>{
   const u=clamp((t-hold)/3.2)
   const runs=[[.005,.297],[.198,.475],[.387,.633],[.552,.805]]
   const left=travel(u,.036,.331),right=travel(u,.213,.514),top=travel(u,.414,.684),bottom=travel(u,.572,.828)
   const dx=137.6*(left-right),dy=154.8*(top-bottom),z=1-.086*left-.08*right-.046*top-.021*bottom
   const px=size(title)*z
   const a=inkEntry(t,px),pose=titlePose(textEntry(t),px)
   place(title,cx+dx,cy+dy+pose.y,pose.alpha,'scale('+z+')')
   ink(m,cx+dx-title.offsetWidth*z/2,cy+dy-.58*px+a.y,px,tone,a.alpha,1,a.h)
   for(const {g,j,x,y,n,mark} of body){
    const f=travel(u-.006*((j*7+2)%6),...runs[g])
    const tx=x+dx+(g===0?-604:g===1?604:0)*(1-f),ty=y+dy+(g===2?-535:g===3?451:0)*(1-f)
    place(n,tx,ty)
    if(mark){
     const p=clamp((u-runs[g][0]-.09)/.18),s=4*p*(1-p)
     ink(mark,tx-n.offsetWidth/2,ty-.58*size(n),size(n),[tones.pink,tones.yellow,tones.peach,target][g],ramp(p,0,.54),1-.22*(1-p),1+.16*s,(g%2?-1:1)*3.2*s)
    }
   }
  }]
 }
 if(d.effect==='curtain'){
  const blocks=[d.title,d.words[0]].map(s=>{
   const b=attach(board,'div');css(b,{width:'100%',height:'100%'})
   return [b,cap(b),label(s,97,b)]
  })
  return [hold+1.65,t=>{
   const u=ramp(t,hold,hold+.375),pos=122-144*u
   const [[a,m,n],[b,k,l]]=blocks
   lead(n,m,t);lead(l,k,t-hold+.19)
   k.style.background=target
   const x=42*(1-spring(clamp((t-hold)/.75),5.16,6.05))
   css(a,{opacity:1-.35*u,transform:'translateX('+(-43*u)+'px)',maskImage:'linear-gradient(90deg,black '+(pos-18)+'%,transparent '+(pos+3)+'%)'})
   css(b,{opacity:.52+.48*u,transform:'translateX('+x+'px)',maskImage:'linear-gradient(90deg,transparent '+(pos-4)+'%,black '+(pos+17)+'%)'})
  }]
 }
 // 字宽取实际排版结果，避免把原片的 4、2、2 个字写成固定偏移。
 const m=cap(),parts=d.words.map(s=>label(s,91)),comma=label('，',91)
 const sizeAll=Math.min(91,1280*91/(91+parts.reduce((s,n)=>s+n.offsetWidth,0)),...parts.map(size))
 for(const n of [...parts,comma]){n.style.fontSize=sizeAll+'px';n.style.letterSpacing='.06em'}
 const loc=label(d.location||'',24);loc.style.color='#4c4f69'
 m.style.transformOrigin='100% 100%'
 const px=sizeAll,[w0,w1,w2]=parts.map(n=>n.offsetWidth)
 const third=6.75,wall=9.25,reach=.75+span.lead
 return [11.5,t=>{
  const age=t-1.75,a=inkEntry(age,px),p=titlePose(textEntry(age),px)
  const b=ramp(t,3.75,4.5),c=ramp(t,6,third),bInk=ramp(t,3.75-span.lead,4.5)
  const hit=(t-wall)*.75,calm=ramp(hit,.313,.677),gap=(1.06-.35*ramp(hit,.413,.677))*px
  const x=cx-(w0+(gap+w1)*b+w2*c)/2
  const lift=30*(.90*ramp(hit,.105,.562)+.10*glide((hit-.562)/.45)),y=cy-lift
  place(parts[0],x+w0/2,y+p.y,p.alpha)
  place(comma,x+w0+gap/2,y,b*(1-calm))
  place(parts[1],x+w0+gap+w1/2+px*1.03*(1-b),y,ramp(b,.07,.93))
  place(parts[2],x+w0+gap+w1+w2/2+px*1.03*(1-c),y,ramp(c,.07,.93))
  const width=Math.min(1.25,(w2/px)-.06),travel=Math.max(0,w2-(width+.06)*px)
  const slide=clamp((t-third)/(wall-third)),q=clamp(1+(t-third)/reach)
  const approach=ease(q)-.62*travel*reach/(w1*(wall-third))*q*q*(1-q)
  const run=(w0+gap)*bInk+w1*approach+travel*slide*(.62+.18*slide+.2*slide**17)
  const squeeze=ramp(hit,0,.082)-ramp(hit,.082,.212),flight=clamp((hit-.082)/.499)
  const stretch=ramp(hit,.082,.26)-ramp(hit,.26,.505),gone=ramp(hit,.29,.57)
  ink(m,x+run,y-.58*px+a.y-1.79*px*flight*(1.54-.54*flight),px,blend(tone,tones.pink,ramp(bInk,.45,1)),
   a.alpha*(1-gone),1-.52*squeeze-.095*stretch-.16*gone,a.h*(1+.99*squeeze+.21*stretch-.57*gone),0,width)
  place(loc,cx,566,ramp(age,.125,.875)*(1-calm))
 }]
}
// 时间由宿主提供。无翻页、键盘监听、循环或第二套计时器。
function create(host,data){
 if(!editions.includes(data.effect))throw Error('未知特效 '+data.effect)
 const shell=attach(host,'div','fxHost')
 shell.setAttribute('role','group')
 shell.setAttribute('aria-label',[data.title,...(data.words||[])].join(' '))
 const root=shell.attachShadow({mode:'open'})
 attach(root,'style').textContent=style
 const board=attach(root,'div','board')
 const scale=()=>{board.style.transform='scale('+shell.getBoundingClientRect().width/1600+')'}
 const observer=new ResizeObserver(scale);observer.observe(shell);scale()
 let [length,draw]=scene(board,data)
 const beats=data.beats||length
 let at=0
 function paint(t){at=t;draw(clamp(t/beats)*length)}
 if(document.fonts?.status==='loading')document.fonts.ready.then(()=>{
  if(shell.isConnected){board.replaceChildren();[length,draw]=scene(board,data);paint(at)}
 })
 return {beats,paint,destroy(){observer.disconnect();shell.remove()}}
}
return Object.freeze({create})
})()
