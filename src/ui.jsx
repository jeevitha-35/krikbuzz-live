import {isDemo} from './api';
export const Card=({title,children,className=''})=><section className={'card '+className}>{title&&<h2>{title}</h2>}{children}</section>;
export const Bar=({label,value,color='var(--blue)',suffix='%',max=100})=><div className="bar"><div><span>{label}</span><b>{value}{suffix}</b></div><i><em style={{width:Math.min(100,value/max*100)+'%',background:color}}/></i></div>;
export const Balls=({list})=><div className="balls">{list.map((b,i)=><span key={i} className={'ball b'+b}>{b}</span>)}</div>;
export const Table=({head,rows})=><div className="scroll"><table><thead><tr>{head.map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{rows.map((r,i)=><tr key={i}>{r.map((c,j)=><td key={j}>{c}</td>)}</tr>)}</tbody></table></div>;
export const Line=({points,label})=>{const max=Math.max(...points),p=points.map((v,i)=>`${i*300/Math.max(1,points.length-1)},${100-v/max*90}`).join(' ');
return <figure><svg viewBox="-4 0 308 104" role="img" aria-label={label}><polyline points={p} fill="none" stroke="var(--green)" strokeWidth="3"/></svg><figcaption>{label}</figcaption></figure>;};
export const facts=m=>{const need=Math.max(0,m.target-m.runs),left=Math.max(0,120-m.balls);
return {need,left,now:m.balls?(m.runs*6/m.balls).toFixed(2):'0',req:left?(need*6/left).toFixed(2):'0',overs:`${Math.floor(m.balls/6)}.${m.balls%6}`};};
export function Explain({m}){const f=facts(m);if(m.result)return <p><b>{m.result}</b></p>;return <><p>{m.a.name} need <b>{f.need} runs from {f.left} balls</b>.</p><p>They score {f.now} runs per over. To win, they need {f.req} per over.</p><p>They have lost {m.wkts} of 10 wickets.</p><small>These are match facts, not predictions.</small></>;}
export const Chances=({m})=>{const c=m?.chances||{a:31,b:69,reasons:['Voltage must score much faster now.','Voltage have already lost 4 wickets.','Only 34 balls are left.']};
return <><Bar label="Vizag Voltage" value={c.a}/><Bar label="Deccan Falcons" value={c.b} color="var(--purple)"/><b>Why</b><ul>{c.reasons.map(r=><li key={r}>{r}</li>)}</ul><small>{isDemo?'Demo estimate':'Estimate for a simulated match'}, not a confirmed result.</small></>;};
export function Score({m}){const f=facts(m);
return <div className="score"><span className="live">{isDemo?'● DEMO MATCH':m.status==='LIVE'?'● SIMULATED MATCH, LIVE':'SIMULATED MATCH, '+m.status}</span><h2>{m.a.name} v {m.b.name}</h2><div className="big">{m.runs}/{m.wkts}</div>
<div className="stats"><span><b>{f.overs}</b>Overs</span><span><b>{m.wkts}</b>Wickets</span><span><b>{m.target}</b>Target</span></div><p>{m.result||`${m.a.name} need ${f.need} runs from ${f.left} balls.`}</p><small>Recent balls (W means wicket)</small><Balls list={m.recent}/></div>;}
