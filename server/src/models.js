import m from 'mongoose';
const {Schema,model}=m;const t={timestamps:true};
export const User=model('User',new Schema({name:{type:String,required:true},email:{type:String,required:true,unique:true},password:{type:String,required:true},role:{type:String,enum:['fan','admin'],default:'fan'}},t));
export const Match=model('Match',new Schema({_id:String,round:Number,running:Boolean}));
const ball=new Schema({matchId:String,round:Number,seq:Number,over:Number,type:String,runs:Number,batter:String,bowler:String},t);
ball.index({matchId:1,round:1,seq:1},{unique:true});export const Ball=model('Ball',ball);
const pred=new Schema({matchId:String,round:Number,over:Number,user:{type:Schema.Types.ObjectId,ref:'User'},range:Number,status:{type:String,default:'pending'},actual:Number,points:{type:Number,default:0}},t);
pred.index({matchId:1,round:1,over:1,user:1},{unique:true});export const Prediction=model('Prediction',pred);
export const Chat=model('Chat',new Schema({matchId:String,name:String,text:String},t));
