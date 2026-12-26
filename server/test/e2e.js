// Run while the server is up. Needs ADMIN_EMAIL and ADMIN_PASSWORD in server/.env. It resets the match.
import 'dotenv/config';
import assert from 'node:assert/strict';
import {io} from 'socket.io-client';
import {build,nextBall,bucket} from '../src/game.js';
const URL='http://localhost:'+(process.env.PORT||4000),M='/api/matches/demo-1';
const call=async(path,body,token)=>{const r=await fetch(URL+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',...(token&&{Authorization:'Bearer '+token})},body:body&&JSON.stringify(body)});return {s:r.status,d:await r.json()};};
// Scoring rules, 2000 full innings
for(let n=0;n<2000;n++){const balls=[];let s=build(balls);while(!s.done){balls.push(nextBall(s));s=build(balls);}
  assert(s.legal<=120&&s.wkts<=10);
  assert.equal(s.runs,Object.values(s.bat).reduce((a,p)=>a+p.runs,0)+s.extras);
  assert.equal(s.runs,Object.values(s.bowl).reduce((a,w)=>a+w.runs,0));
  assert(Object.values(s.bowl).every(w=>w.balls<=24));}
assert.deepEqual([0,5,6,10,11].map(bucket),[0,0,1,1,2]);
assert.equal((await call('/api/health')).d.db,true);
const email=`fan${Date.now()}@test.com`,pw='password123';
const up=await call('/api/auth/signup',{name:'Tester',email,password:pw,role:'admin'});
assert.equal(up.s,201);assert.equal(up.d.user.role,'fan');
assert.equal((await call('/api/auth/signup',{name:'Tester',email,password:pw})).s,409);
assert.equal((await call('/api/auth/login',{email,password:'wrongpass'})).s,401);
const fan=(await call('/api/auth/login',{email,password:pw})).d.token;
const admin=(await call('/api/auth/login',{email:process.env.ADMIN_EMAIL,password:process.env.ADMIN_PASSWORD})).d.token;
assert(admin,'admin login');
assert.equal((await call(M+'/simulate',{},fan)).s,403);
assert.equal((await call(M+'/simulate',{})).s,401);
const sim=action=>call(M+'/simulate',{action},admin);
await sim('reset');let m=(await sim('pause')).d;
while(m.balls%6||!m.balls)m=(await sim('ball')).d;
const over=m.nextOver;
assert.equal((await call(M+'/predictions',{over,range:1})).s,401);
assert.equal((await call(M+'/predictions',{over,range:5},fan)).s,400);
assert.equal((await call(M+'/predictions',{over,range:1},fan)).s,201);
assert.equal((await call(M+'/predictions',{over,range:2},fan)).s,409);
m=(await sim('ball')).d;
assert.equal((await call(M+'/predictions',{over,range:1},fan)).s,409,'locked once over starts');
while(m.overs.length<over&&m.status!=='COMPLETED')m=(await sim('ball')).d;
const board=(await call(M+'/leaderboard',null,fan)).d,h=board.history[0];
if(h.status==='scored'){const d=Math.abs(bucket(h.actual)-1);assert.equal(h.points,d===0?10:d===1?3:0);assert.equal(board.me.points,h.points);assert(board.rows.length);}
assert.equal((await call('/api/matches')).d[0].id,'demo-1');
const all=(await call(M+'/balls')).d.balls;
assert(all.every((b,i)=>b.seq===i+1));
assert.equal((await call('/api/matches/nope/balls')).s,404);
// Reconnection: only missed balls, in order
const socket=io(URL,{transports:['websocket']});
const sync=after=>new Promise(r=>socket.emit('sync',{round:m.round,after},r));
assert.deepEqual((await sync(3)).balls.map(b=>b.seq),all.slice(3).map(b=>b.seq));
const live=new Promise(r=>socket.once('ball',r));await sim('ball');assert((await live).match.seq>m.seq);
const chatted=new Promise(r=>socket.once('chat',r));
assert.equal((await call(M+'/chat',{text:'Great match'},fan)).s,201);assert.equal((await chatted).text,'Great match');
assert.equal((await call(M+'/chat',{text:'Great match'},fan)).s,429);
assert.equal((await call(M+'/chat',{text:'you idiot'},fan)).s,422);
for(let i=0;i<5;i++)await call(M+'/chat',{text:'msg '+i},fan);
assert.equal((await call(M+'/chat',{text:'one more'},fan)).s,429);
assert((await call(M+'/chat')).d.length);
const a=await call(M+'/ask',{question:'Who is the top scorer?'});assert.equal(a.s,200);assert(a.d.fact);
assert.equal((await call(M+'/ask',{question:''})).s,400);
await sim('start');socket.close();console.log('All tests passed');
