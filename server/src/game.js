export const TARGET=185;
const A={code:'VV',name:'Vizag Voltage'},B={code:'DF',name:'Deccan Falcons'};
const BATTERS=['K. Menon','R. Iyer','S. Paul','I. Ali','J. Thomas','D. Rao','A. Nair','P. Bose','H. Gill','M. Jose','T. Sen'];
const BOWLERS=['N. Shah','A. Khan','V. Das','M. Roy','P. Sen'];
export const bucket=r=>r<=5?0:r<=10?1:2;
export const isLegal=b=>b.type==='run'||b.type==='wicket';
const total=b=>b.runs+(b.type==='wide'||b.type==='noball'?1:0);
const ov=n=>`${Math.floor(n/6)}.${n%6}`;
// The whole scoreboard is rebuilt from stored balls, so it survives restarts.
export function build(balls){
  const s={runs:0,wkts:0,legal:0,extras:0,freeHit:false,overRuns:[],overBalls:[],bat:{},bowl:{},on:[0,1],next:2,log:[],moments:[],stands:[],stand:0};
  const bat=i=>s.bat[BATTERS[i]]??={runs:0,balls:0,out:false};
  bat(0);bat(1);
  for(const b of balls){
    const r=total(b),legal=isLegal(b),i=s.on[0],p=bat(i),w=s.bowl[b.bowler]??={balls:0,runs:0,wkts:0};
    s.runs+=r;s.stand+=r;w.runs+=r;s.extras+=r-(b.type==='wide'?0:b.runs);
    s.overRuns[b.over]=(s.overRuns[b.over]||0)+r;s.overBalls[b.over]=(s.overBalls[b.over]||0)+(legal?1:0);
    if(b.type!=='wide'){p.balls++;p.runs+=b.runs;}
    if(legal){s.legal++;w.balls++;}
    const at=ov(s.legal);
    const label=b.type==='wicket'?'W':b.type==='wide'?'Wd':b.type==='noball'?'Nb':String(b.runs);
    s.log.push({at,label,text:label==='W'?`${p===undefined?'':BATTERS[i]} is out. Bowler: ${b.bowler}.`:label==='Wd'?'Wide ball. One extra run.':label==='Nb'?`No ball. Next ball is a free hit. ${r} run(s).`:`${BATTERS[i]}: ${b.runs} run(s).`});
    if(b.type==='noball')s.freeHit=true;else if(legal)s.freeHit=false;
    if(b.type==='wicket'){s.wkts++;w.wkts++;p.out=true;s.stands.push([`Wicket ${s.wkts}`,s.stand]);s.stand=0;s.moments.push([at,`${BATTERS[i]} out, ${s.runs} for ${s.wkts}`,'wicket']);if(s.next<11){s.on[0]=s.next++;bat(s.on[0]);}}
    else if(b.runs%2)s.on.reverse();
    if(legal&&s.legal%6===0){s.on.reverse();if(s.legal===36)s.moments.push([at,`Powerplay ends at ${s.runs} for ${s.wkts}`,'phase']);}
  }
  s.done=s.runs>=TARGET||s.wkts>=10||s.legal>=120;
  return s;
}
export function nextBall(s,rand=Math.random){
  const over=Math.floor(s.legal/6),x=rand()*100;
  let type='run',runs=0;
  if(x<28)runs=0;else if(x<64)runs=1;else if(x<72)runs=2;else if(x<73)runs=3;else if(x<86)runs=4;else if(x<93)runs=6;
  else if(x<97)type=s.freeHit?'run':'wicket';else if(x<99)type='wide';else type='noball';
  return {over,type,runs,batter:BATTERS[s.on[0]],bowler:BOWLERS[over%5]};
}
export function chances(s){
  if(s.done){const a=s.runs>=TARGET?100:s.runs===TARGET-1?50:0;return {a,b:100-a,reasons:['The match is finished.']};}
  const need=TARGET-s.runs,left=120-s.legal,req=need*6/left;
  const a=Math.round(Math.min(97,Math.max(3,100/(1+Math.exp(.55*(req-9)+.35*(s.wkts-3))))));
  return {a,b:100-a,reasons:[`Voltage need ${req.toFixed(2)} runs per over.`,`Voltage have ${10-s.wkts} wickets left.`,`${need} runs are needed from ${left} balls.`]};
}
export function view(s,{round,running}){
  const started=s.overRuns.length,need=Math.max(0,TARGET-s.runs),left=120-s.legal;
  const status=s.done?'COMPLETED':s.legal||running?'LIVE':'UPCOMING';
  const result=!s.done?null:s.runs>=TARGET?`${A.name} won by ${10-s.wkts} wickets.`:s.runs===TARGET-1?'Match tied.':`${B.name} won by ${TARGET-1-s.runs} runs.`;
  return {id:'demo-1',round,seq:s.log.length,running,status,result,simulated:true,a:A,b:B,runs:s.runs,wkts:s.wkts,balls:s.legal,target:TARGET,extras:s.extras,
    nextOver:s.done||started>=20?null:started+1,
    overs:s.overRuns.filter((_,i)=>s.overBalls[i]===6),
    recent:s.log.slice(-12).map(l=>l.label),commentary:s.log.slice(-6).reverse().map(l=>[l.at,l.text]),
    bat:Object.entries(s.bat).map(([n,p])=>[n,p.runs,p.balls,p.out?'out':'not out']),
    bowl:Object.entries(s.bowl).map(([n,w])=>[n,ov(w.balls),w.runs,w.wkts]),
    stands:[...s.stands,['Current pair',s.stand]],moments:s.moments,chances:chances(s),
    fixtures:[{s:status,t:`${A.name} v ${B.name}`,d:result||`${s.runs}/${s.wkts} after ${ov(s.legal)} overs, chasing ${TARGET} (simulated)`,today:true}]};
}
