import {useState} from 'react';
import {useEffect} from 'react';
import {askBrain,isDemo,request,MATCH} from './api';
import {history,players} from './data';
import {Card,Line,Chances} from './ui';
const ideas=['What is happening now?','Why is this team behind?','Why has scoring slowed?','Who has the most runs?','Who is more likely to win?'];
export function Brain(){const [msgs,set]=useState([{me:false,answer:'Hi! Ask me anything about this match, or tap a question below.'}]);const [q,setQ]=useState('');const [busy,setBusy]=useState(false);const [note,setNote]=useState('');
const send=async text=>{if(!text.trim()||busy)return;set(a=>[...a,{me:true,t:text}]);setQ('');setBusy(true);
try{const r=await askBrain(text);set(a=>[...a,r])}catch(e){set(a=>[...a,{answer:'Could not get an answer ('+e.message+'). Please try again.'}])}setBusy(false)};
const voice=()=>{const R=window.SpeechRecognition||window.webkitSpeechRecognition;if(!R)return setNote('This browser has no voice input. Type your question instead.');
const r=new R();r.lang='en-IN';setNote('Listening…');r.onresult=e=>setQ(e.results[0][0].transcript);r.onerror=()=>setNote('Could not hear you. Check microphone access.');r.onend=()=>setNote(n=>n==='Listening…'?'':n);r.start()};
return <Card title="🧠 AI Cricket Brain" className="chat"><div className="log" aria-live="polite">{msgs.map((x,i)=><div key={i} className={x.me?'bubble me':'bubble'}>{x.me?x.t:x.answer||<><b>✅ Match fact</b><p>{x.fact}</p>{x.guess&&<><b>🔮 Prediction (estimate)</b><p>{x.guess}</p></>}</>}</div>)}{busy&&<div className="bubble pulse">Reading the match…</div>}</div>
<div className="tabs">{ideas.map(i=><button key={i} onClick={()=>send(i)}>{i}</button>)}</div>
<div className="input"><input value={q} aria-label="Your question" placeholder="Ask about this match" onChange={e=>setQ(e.target.value)} onKeyDown={e=>e.key==='Enter'&&send(q)}/><button onClick={voice}>🎤 Speak</button><button className="btn" disabled={busy} onClick={()=>send(q)}>Ask</button></div><small>{note}</small></Card>;}
const ranges=['0–5 runs','6–10 runs','11+ runs'];
function LivePredictions({m,user}){const [pick,setPick]=useState(null);const [data,setData]=useState(null);const [msg,setMsg]=useState('');const [sent,setSent]=useState(null);
useEffect(()=>{request(MATCH+'/leaderboard').then(setData).catch(e=>setMsg(e.message))},[m.nextOver,m.status,m.round,user,sent]);
useEffect(()=>{setPick(null);setMsg('')},[m.nextOver,m.round]);
const mine=sent===`${m.round}-${m.nextOver}`||data?.history.some(h=>h.status==='pending'&&h.over===m.nextOver);
const lockIn=async()=>{try{await request(MATCH+'/predictions',{over:m.nextOver,range:pick});setSent(`${m.round}-${m.nextOver}`);setMsg('Your pick is locked.')}catch(e){setMsg(e.message)}};
return <div className="stack"><Card title="📊 Win chances"><Chances m={m}/></Card>
<Card title={m.nextOver?`🎯 How many runs in over ${m.nextOver}?`:'🎯 Predictions are closed'}><p>Exact pick: 10 points. One range away: 3 points. Picks close when the over starts.</p>
<div className="choices">{ranges.map((r,i)=><button key={r} disabled={!user||!m.nextOver||mine} aria-pressed={pick===i} className={pick===i?'on':''} onClick={()=>setPick(i)}>{pick===i?'✓ ':''}{r}</button>)}</div>
{!user?<a className="btn" href="#account">Log in to play</a>:<button className="btn" disabled={pick===null||!m.nextOver||mine} onClick={lockIn}>{mine?'Pick locked':'Lock my pick'}</button>}<p role="status">{msg}</p></Card>
<Card title="🏆 Your score">{data?.me?<><div className="stats"><span><b>{data.me.points}</b>Points</span><span><b>{data.me.correct}</b>Correct</span><span><b>{data.me.rank?'#'+data.me.rank:'–'}</b>Weekly rank</span></div>
{data.history.length?data.history.map((h,i)=><p key={i}>Over {h.over}: you picked {ranges[h.range]}. {h.status==='scored'?`${h.actual} runs, ${h.points} points.`:h.status==='void'?'Not counted.':'Waiting.'}</p>):<p>No picks yet.</p>}</>:<p>Log in to see your points.</p>}<a href="#leaderboard">See the leaderboard</a></Card></div>;}
export function Predictions(props){return isDemo?<Practice {...props}/>:<LivePredictions {...props}/>;}
function Practice({stats,setStats}){const [pick,setPick]=useState(null);const [locked,setLocked]=useState(false);const [result,setResult]=useState(null);
const play=()=>{const runs=Math.floor(Math.random()*17),hit=(runs<6?0:runs<11?1:2)===pick;setResult({runs,hit});
setStats(s=>({points:s.points+(hit?10:0),correct:s.correct+(hit?1:0),log:[`${ranges[pick]}: ${runs} scored, ${hit?'correct':'missed'}`,...s.log].slice(0,6)}))};
const top=[...players.map(p=>[p[0],p[1]]),['You',stats.points]].sort((a,b)=>b[1]-a[1]);const rank=top.findIndex(r=>r[0]==='You')+1;
return <div className="stack"><Card title="📊 Win chances"><Chances/>{isDemo&&<details><summary>How the chances changed</summary><Line points={history.map(h=>h[1])} label="Voltage’s estimated chance, overs 2 to 14"/></details>}</Card>
<Card title="🎯 How many runs in the next over?"><p>Pick one, then lock it. A correct pick earns 10 points.</p><small>Practice game: results are random, not from a real match.</small>
<div className="choices">{ranges.map((r,i)=><button key={r} disabled={locked} aria-pressed={pick===i} className={pick===i?'on':''} onClick={()=>setPick(i)}>{pick===i?'✓ ':''}{r}</button>)}</div>
{!locked?<button className="btn" disabled={pick===null} onClick={()=>setLocked(true)}>Lock my pick</button>:!result?<><p>Your pick is locked.</p><button className="btn" onClick={play}>Play the over</button></>:<><p role="status"><b>{result.runs} runs. {result.hit?'Correct! You got 10 points.':'Not this time.'}</b></p><button className="btn" onClick={()=>{setPick(null);setLocked(false);setResult(null)}}>Play again</button></>}</Card>
<Card title="🏆 Your score"><div className="stats"><span><b>{stats.points}</b>Points</span><span><b>{stats.correct}</b>Correct</span><span><b>#{rank}</b>Weekly rank</span></div><a href="#leaderboard">See the leaderboard (demo players)</a>
<details><summary>Your past picks</summary>{stats.log.length?stats.log.map((l,i)=><p key={i}>{l}</p>):<p>No picks yet.</p>}</details></Card></div>;}
