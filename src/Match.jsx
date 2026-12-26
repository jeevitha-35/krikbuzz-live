import {useState} from 'react';
import {fixtures,news} from './data';
import {isDemo} from './api';
import {Card,Bar,Table,Line,Score,Balls,Explain,Chances} from './ui';
const Row=({x})=><div className="row"><span className={'tag '+x.s}>{x.s}</span><b>{x.t}</b><small>{x.d}</small></div>;
export function Home({m}){const [f,setF]=useState('ALL');const show=x=>f==='ALL'||x.s===f;const all=isDemo?fixtures:m.fixtures;const today=all.filter(x=>x.today&&show(x)),later=all.filter(x=>!x.today&&show(x));
return <div className="stack"><div><h1>Understand the match, not just the score.</h1><p>Cricbuzz tells you the score. Krikbuzz helps you understand the match.</p></div>
<h2>🔴 Live matches</h2><Score m={m}/><a className="btn" href="#live">See full match</a>
<Card title={isDemo?'📅 Today’s matches (demo)':'📅 Today’s matches (simulated)'}><div className="tabs">{['ALL','LIVE','UPCOMING','COMPLETED'].map(x=><button key={x} className={f===x?'on':''} onClick={()=>setF(x)}>{x[0]+x.slice(1).toLowerCase()}</button>)}</div>
{today.length?today.map(x=><Row key={x.t} x={x}/>):<p>No matches today in this list.</p>}<details><summary>Other days</summary>{later.length?later.map(x=><Row key={x.t} x={x}/>):<p>No other matches.</p>}</details></Card>
<Card title="🧠 AI match explanation"><Explain m={m}/><a className="btn" href="#brain">Ask a question</a></Card>
<Card title="📊 Win chances"><Chances m={m}/><a href="#predictions">Guess the next over</a></Card>
<Card title="📰 Recent cricket updates (demo)">{news.map(([t,d])=><details key={t}><summary>{t}</summary><p>{d}</p></details>)}</Card></div>;}
export function Live({m}){const [tab,setTab]=useState('Commentary');let t=0;const total=m.overs.map(r=>t+=r);
return <><Score m={m}/><div className="tabs">{['Commentary','Scorecard','Story'].map(x=><button key={x} className={tab===x?'on':''} onClick={()=>setTab(x)}>{x==='Story'?'Match story':x}</button>)}</div>
{tab==='Story'&&<div className="grid"><Card title="Runs in each over" className="wide"><div className="chart">{m.overs.map((r,i)=><div key={i} title={`Over ${i+1}: ${r}`} style={{height:Math.min(150,r*6)}} className={i<6?'pp':''}>{r}</div>)}</div><small>Purple bars are the first 6 overs (powerplay).</small></Card>
<Card title="Key moments"><ol className="line">{m.moments.map(([o,x,k])=><li key={o} className={k}><b>{o}</b> {x}</li>)}</ol></Card>
<Card title="Runs by batting pairs">{m.stands.map(([n,r])=><Bar key={n} label={n} value={r} suffix=" runs" max={50} color="var(--purple)"/>)}</Card>
<Card title="How scoring changed"><details><summary>Show charts</summary><Line points={total.map((r,i)=>+(r/(i+1)).toFixed(2))} label="Run rate after each over"/><Line points={total} label="Total score after each over"/></details></Card></div>}
{tab==='Commentary'&&<Card title="Ball by ball"><Balls list={m.recent}/>{!m.commentary.length&&<p>No balls bowled yet.</p>}{m.commentary.map(([o,x],i)=><div className="row" key={o+'-'+i}><b>{o}</b><span>{x}</span></div>)}</Card>}
{tab==='Scorecard'&&<div className="grid"><Card title="Batting"><Table head={['Batter','Runs','Balls','Status']} rows={m.bat}/><small>Extra runs: {isDemo?6:m.extras}</small></Card><Card title="Bowling"><Table head={['Bowler','Overs','Runs','Wickets']} rows={m.bowl}/></Card></div>}</>;}
