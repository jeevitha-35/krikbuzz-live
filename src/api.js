import {useEffect,useState} from 'react';
import {io} from 'socket.io-client';
import * as demo from './data';
const BASE=(import.meta.env.VITE_API_URL||'').trim().replace(/\/+$/,'');
export const isDemo=!BASE;
export const MATCH='/api/matches/demo-1';
export const socket=isDemo?null:io(BASE);
const token=()=>{try{return JSON.parse(localStorage.getItem('kb-user'))?.token}catch{return null}};
export async function request(path,body){
  const t=token();
  const r=await fetch(BASE+path,{method:body?'POST':'GET',headers:{...(body&&{'Content-Type':'application/json'}),...(t&&{Authorization:'Bearer '+t})},body:body&&JSON.stringify(body)}).catch(()=>{throw new Error('Cannot reach the server')});
  const d=await r.json().catch(()=>({}));
  if(r.status===401&&t)dispatchEvent(new Event('kb-logout'));
  if(!r.ok)throw new Error(d.error||'Request failed ('+r.status+')');
  return d;
}
export function useMatch(){
  const [s,set]=useState({data:null,error:''});const [n,setN]=useState(0);
  useEffect(()=>{
    if(isDemo){const t=setTimeout(()=>set({data:demo.match,error:''}),300);return()=>clearTimeout(t);}
    let on=true,last={round:0,seq:0};
    const apply=m=>{if(!on||(m.round===last.round&&m.seq<last.seq))return;last=m;set({data:m,error:''});};
    const sync=()=>socket.emit('sync',{round:last.round,after:last.seq},r=>apply(r.match));
    const ball=({match:m})=>{if(m.round===last.round&&m.seq>last.seq+1)sync();else apply(m);};
    socket.on('connect',sync);socket.on('ball',ball);
    request('/api/matches').then(d=>apply(d[0].match)).catch(e=>on&&set({data:null,error:e.message}));
    return()=>{on=false;socket.off('connect',sync);socket.off('ball',ball);};
  },[n]);
  return {...s,retry:()=>setN(n+1)};
}
export async function askBrain(q){
  if(!isDemo)return request(MATCH+'/ask',{question:q});
  await new Promise(r=>setTimeout(r,500));
  const t=q.toLowerCase();
  if(/top|scorer|most runs/.test(t))return {fact:'R. Iyer has the most runs: 52 from 37 balls. He is still batting.'};
  if(/run rate|decreas|slow/.test(t))return {fact:'Voltage scored 61 runs in the first 6 overs, then 60 in the next 8.2 overs. They also lost 3 wickets in that time.',guess:'New batters may have needed time to settle.'};
  if(/behind|why/.test(t))return {fact:'Voltage score 8.44 runs per over. They now need 11.29 per over.',guess:'Losing 4 wickets has likely made chasing harder.'};
  if(/advantage|win|ahead/.test(t))return {fact:'Voltage need 64 runs from 34 balls.',guess:'Deccan Falcons have a better chance: about 69%.'};
  if(/situation|score|current/.test(t))return {fact:'Voltage have 121 runs and have lost 4 wickets after 14.2 overs. Their target is 185.'};
  return {fact:'I can answer about the score, scoring speed, top scorer and who is ahead. Tap a question below.'};
}
export function useStored(key,init){
  const [v,set]=useState(()=>{try{return JSON.parse(localStorage.getItem(key))??init}catch{return init}});
  useEffect(()=>{try{localStorage.setItem(key,JSON.stringify(v))}catch{}},[key,v]);
  return [v,set];
}
