import {useEffect,useState} from 'react';
import {useMatch,useStored,isDemo} from './api';
import {Home,Live} from './Match';
import {Brain,Predictions} from './Ai';
import {Leaderboard,Fans,Account} from './Community';
const nav=[['home','🏠 Home'],['live','🏏 Live Matches'],['brain','🧠 AI Brain'],['predictions','🎯 Predictions'],['leaderboard','🏆 Leaderboard'],['fans','💬 Fan Zone']];
export default function App(){
  const read=()=>location.hash.slice(1)||'home';
  const [page,setPage]=useState(read);const [open,setOpen]=useState(false);
  const [user,setUser]=useStored('kb-user',null);const [stats,setStats]=useStored('kb-stats',{points:0,correct:0,log:[]});
  const match=useMatch();
  useEffect(()=>{const out=()=>setUser(null);addEventListener('kb-logout',out);if(!isDemo&&user&&!user.token)out();return()=>removeEventListener('kb-logout',out)},[]);
  useEffect(()=>{const f=()=>{setPage(read());setOpen(false);scrollTo(0,0)};addEventListener('hashchange',f);return()=>removeEventListener('hashchange',f)},[]);
  const Page={home:Home,live:Live,brain:Brain,predictions:Predictions,leaderboard:Leaderboard,fans:Fans,account:Account}[page]||Home;
  const needsMatch=['home','live','predictions'].includes(page);
  return <>
    <header><a className="brand" href="#home">Krikbuzz <span>Live</span></a>
      <button className="menu" aria-expanded={open} onClick={()=>setOpen(!open)}>Menu</button>
      <nav className={open?'open':''}>{nav.map(([k,l])=><a key={k} href={'#'+k} className={page===k?'on':''}>{l}</a>)}<a className="btn" href="#account">{user?user.name:'Log in'}</a></nav></header>
    {!isDemo&&<div className="demo">This is a simulated match with made-up teams. Sections marked demo or practice are samples.</div>}
    {isDemo&&<div className="demo">Demo mode: matches, players and answers are made up. Nothing here is a real live score.</div>}
    <main>{needsMatch&&match.error?<div className="card">Could not load the match. {match.error} <button onClick={match.retry}>Try again</button></div>
      :needsMatch&&!match.data?<div className="card pulse">Loading match…</div>
      :<Page m={match.data} user={user} setUser={setUser} stats={stats} setStats={setStats}/>}</main>
    <footer>Predictions are estimates, not guaranteed results.</footer></>;
}
