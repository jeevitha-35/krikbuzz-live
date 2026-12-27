import 'dotenv/config';
import dns from 'node:dns';
import http from 'node:http';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import rateLimit from 'express-rate-limit';
import {Server} from 'socket.io';
import {User,Match,Ball,Prediction,Chat} from './models.js';
import {build,nextBall,view,bucket} from './game.js';
import {ask,allowed} from './ai.js';

const {PORT=4000,MONGODB_URI,JWT_SECRET,ADMIN_EMAIL,ADMIN_PASSWORD,CLIENT_ORIGIN,TICK_MS=3000,TRUST_PROXY=1,DNS_SERVERS,NODE_ENV,RENDER}=process.env;
if(!MONGODB_URI||!JWT_SECRET){console.error('Set MONGODB_URI and JWT_SECRET (server/.env locally, Environment tab on Render).');process.exit(1);}
const production=NODE_ENV==='production'||!!RENDER;
if(production&&!CLIENT_ORIGIN){console.error('Set CLIENT_ORIGIN to your frontend address, e.g. https://your-app.vercel.app');process.exit(1);}
// Comma-separated list. A trailing slash would never match the browser's Origin header, so remove it.
const origins=(CLIENT_ORIGIN||'http://localhost:5173').split(',').map(o=>o.trim().replace(/\/+$/,'')).filter(Boolean);
// Optional: only for networks whose DNS cannot resolve Atlas "mongodb+srv" addresses.
if(DNS_SERVERS)dns.setServers(DNS_SERVERS.split(',').map(s=>s.trim()));
const ID='demo-1';
try{await mongoose.connect(MONGODB_URI,{serverSelectionTimeoutMS:15000});}
catch(e){console.error('Could not connect to MongoDB. Check MONGODB_URI and Atlas Network Access.',e.name);process.exit(1);}
await Promise.all([User,Ball,Prediction].map(x=>x.init()));
if(ADMIN_EMAIL&&ADMIN_PASSWORD?.length>=8&&!await User.exists({email:ADMIN_EMAIL.toLowerCase()}))
  await User.create({name:'Admin',email:ADMIN_EMAIL.toLowerCase(),password:await bcrypt.hash(ADMIN_PASSWORD,12),role:'admin'});
const match=await Match.findById(ID)||await Match.create({_id:ID,round:1,running:true});
const load=()=>Ball.find({matchId:ID,round:match.round}).sort('seq').lean();
let balls=await load(),finishedAt=0;
const now=()=>view(build(balls),match);

// One queue for balls and predictions, so a pick can never slip in after an over starts.
let queue=Promise.resolve();const lock=fn=>{const p=queue.then(fn);queue=p.catch(()=>{});return p;};
async function settle(){
  const s=build(balls);
  for(const p of await Prediction.find({matchId:ID,round:match.round,status:'pending'})){
    if(s.overBalls[p.over]===6){const actual=s.overRuns[p.over],d=Math.abs(bucket(actual)-p.range);Object.assign(p,{status:'scored',actual,points:d===0?10:d===1?3:0});await p.save();}
    else if(s.done){p.status='void';await p.save();}
  }
}
async function tick(){
  const s=build(balls);if(s.done)return null;
  let b;
  try{b=await Ball.create({...nextBall(s),matchId:ID,round:match.round,seq:balls.length+1});}
  catch(e){
    if(e.code!==11000)throw e;
    // Another instance saved this ball first (e.g. during a redeploy): reload from the database and carry on.
    match.round=(await Match.findById(ID)).round;balls=await load();return null;
  }
  balls.push(b.toObject());await settle();
  const m=now();io.emit('ball',{ball:balls.at(-1),match:m});return m;
}
async function reset(){
  await Prediction.updateMany({matchId:ID,round:match.round,status:'pending'},{status:'void'});
  match.round++;match.running=true;await match.save();balls=[];finishedAt=0;
  io.emit('ball',{match:now()});
}

const app=express(),server=http.createServer(app);
app.set('trust proxy',Number(TRUST_PROXY)); // Render runs behind proxies; rate limits need the real visitor IP
const io=new Server(server,{cors:{origin:origins}});
io.on('connection',socket=>socket.on('sync',(q,reply)=>lock(()=>{
  if(typeof reply!=='function')return;
  const after=q?.round===match.round?Number(q.after)||0:0;
  reply({round:match.round,balls:balls.filter(b=>b.seq>after),match:now()});
})));
app.use(cors({origin:origins}),express.json({limit:'10kb'}));
const h=fn=>(req,res,next)=>Promise.resolve(fn(req,res,next)).catch(next);
const fail=(res,code,error)=>res.status(code).json({error});
const limit=(max,ms=60000)=>rateLimit({windowMs:ms,max,message:{error:'Too many requests. Please wait a moment.'}});
const auth=(optional)=>h(async(req,res,next)=>{
  try{const {id}=jwt.verify((req.headers.authorization||'').slice(7),JWT_SECRET);req.user=await User.findById(id);}catch{}
  if(!req.user&&!optional)return fail(res,401,'Please log in.');next();
});
const admin=(req,res,next)=>req.user.role==='admin'?next():fail(res,403,'Admins only.');
const session=u=>({token:jwt.sign({id:u.id},JWT_SECRET,{expiresIn:'7d'}),user:{name:u.name,email:u.email,role:u.role}});

app.get('/api/health',(req,res)=>{const db=mongoose.connection.readyState===1;res.status(db?200:503).json({ok:db,db,ai:!!process.env.GEMINI_API_KEY,yourIp:req.ip});});
const authLimit=limit(30,900000);
app.post('/api/auth/signup',authLimit,h(async(req,res)=>{
  const name=String(req.body.name||'').trim(),email=String(req.body.email||'').trim().toLowerCase(),password=String(req.body.password||'');
  if(name.length<2||name.length>30||!/^\S+@\S+\.\S+$/.test(email)||password.length<8)return fail(res,400,'Enter a name, a valid email and a password of 8+ characters.');
  if(await User.exists({email}))return fail(res,409,'This email already has an account.');
  res.status(201).json(session(await User.create({name,email,password:await bcrypt.hash(password,12)})));
}));
app.post('/api/auth/login',authLimit,h(async(req,res)=>{
  const u=await User.findOne({email:String(req.body.email||'').trim().toLowerCase()});
  if(!u||!await bcrypt.compare(String(req.body.password||''),u.password))return fail(res,401,'Wrong email or password.');
  res.json(session(u));
}));
app.get('/api/matches',(req,res)=>{const m=now();res.json([{id:ID,status:m.status,match:m}]);});
app.use('/api/matches/:id',(req,res,next)=>req.params.id===ID?next():fail(res,404,'Match not found.'));
app.get('/api/matches/:id/balls',h(async(req,res)=>{const after=Number(req.query.after)||0;res.json({round:match.round,balls:balls.filter(b=>b.seq>after)});}));
app.post('/api/matches/:id/predictions',auth(),h((req,res)=>lock(async()=>{
  const {range,over}=req.body,m=now();
  if(![0,1,2].includes(range))return fail(res,400,'Pick 0–5, 6–10 or 11+.');
  if(!m.nextOver||over!==m.nextOver)return fail(res,409,'That over is locked. Pick for the next one.');
  try{await Prediction.create({matchId:ID,round:match.round,over:over-1,user:req.user._id,range});}
  catch(e){if(e.code===11000)return fail(res,409,'You already picked for this over.');throw e;}
  res.status(201).json({over,range});
})));
app.get('/api/matches/:id/leaderboard',auth(true),h(async(req,res)=>{
  const where={status:'scored'};
  if(req.query.period!=='all'){const d=new Date();d.setUTCHours(0,0,0,0);d.setUTCDate(d.getUTCDate()-(d.getUTCDay()+6)%7);where.createdAt={$gte:d};}
  const agg=await Prediction.aggregate([{$match:where},{$group:{_id:'$user',points:{$sum:'$points'},correct:{$sum:{$cond:[{$eq:['$points',10]},1,0]}}}},{$sort:{points:-1,correct:-1,_id:1}}]);
  const users=new Map((await User.find({_id:{$in:agg.map(a=>a._id)}},'name')).map(u=>[u.id,u.name]));
  const all=agg.map((a,i)=>({rank:i+1,id:String(a._id),name:users.get(String(a._id)),points:a.points,correct:a.correct}));
  const mine=req.user?await Prediction.find({user:req.user._id}).sort('-createdAt').limit(8).lean():[];
  res.json({rows:all.slice(0,50).map(({id,...r})=>r),me:req.user?all.find(a=>a.id===req.user.id)||{points:0,correct:0,rank:null}:null,
    history:mine.map(p=>({over:p.over+1,range:p.range,status:p.status,actual:p.actual,points:p.points}))});
}));
const recent=new Map();
app.get('/api/matches/:id/chat',h(async(req,res)=>res.json((await Chat.find({matchId:ID}).sort('-createdAt').limit(50).lean()).reverse())));
app.post('/api/matches/:id/chat',auth(),h(async(req,res)=>{
  const text=String(req.body.text||'').trim(),t=Date.now();
  if(!text||text.length>200)return fail(res,400,'Write 1 to 200 characters.');
  const mine=(recent.get(req.user.id)||[]).filter(x=>t-x.t<15000);
  if(mine.length>=5||mine.some(x=>x.text===text))return fail(res,429,'Slow down and avoid repeating messages.');
  recent.set(req.user.id,[...mine,{t,text}]);
  if(!await allowed(text))return fail(res,422,'Message blocked by moderation.');
  const msg=await Chat.create({matchId:ID,name:req.user.name,text});io.emit('chat',msg);res.status(201).json(msg);
}));
app.post('/api/matches/:id/ask',limit(10),h(async(req,res)=>{
  const q=String(req.body.question||'').trim();
  if(!q||q.length>300)return fail(res,400,'Ask a question of up to 300 characters.');
  res.json(await ask(q,now()));
}));
app.post('/api/matches/:id/simulate',auth(),admin,h((req,res)=>lock(async()=>{
  const action=req.body.action||'ball';
  if(action==='ball')await tick();
  else if(action==='reset')await reset();
  else if(action==='start'||action==='pause'){match.running=action==='start';await match.save();}
  else return fail(res,400,'Use ball, start, pause or reset.');
  res.json(now());
})));
app.use((req,res)=>fail(res,404,'Not found.'));
app.use((e,req,res,next)=>{console.error(e.message);fail(res,e.status||500,e.status?'Bad request.':'Server error.');});

await settle();
setInterval(()=>lock(async()=>{
  if(!match.running)return;
  if(!build(balls).done)return void await tick();
  finishedAt||=Date.now();if(Date.now()-finishedAt>60000)await reset();   // new demo match after 1 minute
}).catch(e=>console.error(e.message)),Number(TICK_MS));
server.listen(PORT,()=>console.log(`API listening on port ${PORT}. Allowed origins: ${origins.join(', ')}`));
