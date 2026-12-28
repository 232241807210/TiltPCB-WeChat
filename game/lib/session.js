const P=require('./engine');
const n=P.levels.length;
const pad=x=>x<10?'0'+x:String(x);
function clock(sec){
  const v=Math.floor(sec*100+.00001);
  return pad(Math.floor(v/6000))+':'+pad(Math.floor(v/100)%60)+'.'+pad(v%100);
}
function challenge(q){
  if(!q||!(/^[1-6]$/).test(String(q.pcb)))return null;
  const ms=Number(q.ms);
  return {id:Number(q.pcb)-1,goal:Number.isSafeInteger(ms)&&ms>0&&ms<=86400000?ms/1000:0};
}
function session(api,notify){
  const a={level:0,goal:0,challengeId:-1,mode:'ready',demo:false,ghost:true};
  let memory={},path=[],acc=0;
  const key=()=> 'tiltpcb.v1.'+a.level;
  function reset(level=a.level){
    a.level=(level+n)%n;a.mode='ready';a.demo=false;
    a.s=P.create(a.level);a.trail=[];a.lastEvent='';a.newRecord=false;
    a.best=memory[key()]||null;path=[];acc=0;
    if(!a.best)try{
      const v=api.getStorageSync(key());
      if(v&&Number.isFinite(v.time)&&v.time>0&&Array.isArray(v.path)&&v.path.length<=3600&&
        v.path.every(p=>Array.isArray(p)&&p.length===2&&p.every(k=>Number.isFinite(k)&&k>=0&&k<=600)))a.best=v;
    }catch(e){/* A storage failure must not prevent playing. */}
  }
  function enter(q){
    const data=challenge(q);
    if(!data)return false;
    a.goal=data.goal;a.challengeId=data.id;reset(data.id);return true;
  }
  function start(demo=false){
    if(demo||a.mode==='won')reset();
    if(a.mode!=='paused')a.demo=demo;
    a.mode='play';acc=0;
  }
  function pause(){if(a.mode==='play')a.mode='paused'}
  function advance(elapsed,xy){
    if(a.mode!=='play')return;
    const s=a.s;
    acc+=Math.min(.1,Math.max(0,elapsed));
    while(acc>=P.dt && !s.done){
      acc-=P.dt;
      const ev=P.step(s,a.demo?P.pilot(s):xy);
      if(ev==='fall'){a.trail=[];notify('落穴 +2 秒')}
      if(ev==='pad')notify('触点 0'+s.pad+' 已点亮');
      if(s.ticks%2===0){a.trail.push([s.x,s.y]);if(a.trail.length>17)a.trail.shift()}
      if(!a.demo&&s.ticks%4===0&&path.length<3600)path.push([Math.round(s.x),Math.round(s.y)]);
      if(ev==='win'){
        a.mode='won';
        const time=P.score(s);
        if(!a.demo&&(!a.best||time<a.best.time)){
          a.newRecord=true;
          a.best=memory[key()]={time,path:s.ticks<=14400?path:[]};
          try{api.setStorageSync(key(),a.best)}catch(e){notify('成绩仅保存在本次会话')}
        }
      }
    }
  }
  function share(){
    const title='芯动迷途 · '+a.s.board.name;
    return {title:title+(a.best?'，试试超越 '+clock(a.best.time):'，你能点亮三个触点吗？'),
      imageUrl:'assets/share.png',
      query:'pcb='+(a.level+1)+(a.best?'&ms='+Math.round(a.best.time*1000):'')};
  }
  function clear(){
    let ok=true;
    memory={};
    for(let i=0;i<n;i++)try{api.removeStorageSync('tiltpcb.v1.'+i)}catch(e){ok=false}
    a.best=null;notify(ok?'本机纪录已清空':'部分纪录未能清除');
  }
  reset();
  return Object.assign(a,{reset,start,pause,enter,advance,share,clear});
}
module.exports={session,clock,challenge};
