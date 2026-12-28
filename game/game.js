// The first Canvas is WeChat's on-screen canvas. No WebView or DOM needed.
const P=require('./lib/engine');
const {session,challenge}=require('./lib/session');
const makeTilt=require('./lib/tilt');
const makeUI=require('./lib/ui');
const screenCanvas=wx.createCanvas();
const ui=makeUI(screenCanvas);
let drag=null,tip='',until=0,last=0,hidden=false;
let lostFocus=false,priorState='',dirty=true,lastPaint=0;
function notice(message){
  tip=message;until=Date.now()+1450;dirty=true;
}
const run=session(wx,notice),tilt=makeTilt(wx,notice);
run.signal=[];
const launch=wx.getLaunchOptionsSync?wx.getLaunchOptionsSync():{};
run.enter(launch.query);
function reset(offset=0){
  run.reset(run.level+offset);
  drag=null;run.signal=[];tip='';dirty=true;
}
function pause(){
  drag=null;run.pause();dirty=true;
}
function play(demo=false){
  if(!demo&&(tilt.state==='permission'||tilt.state==='zero')){
    notice('请等待体感校准完成');return;
  }
  if(demo){tilt.stop();reset()}
  if(run.mode==='won')reset();
  last=0;drag=null;tip='';run.start(demo);dirty=true;
}
function share(){
  pause();
  if(!wx.shareAppMessage)return notice('请使用右上角菜单分享');
  wx.shareAppMessage(run.share());
}
if(wx.showShareMenu)wx.showShareMenu({withShareTicket:false,menus:['shareAppMessage'],fail:()=>{}});
if(wx.onShareAppMessage)wx.onShareAppMessage(()=>run.share());
function menu(){
  pause();
  wx.showActionSheet({
    itemList:['重新开始','自动演示','分享本关',run.ghost?'关闭最佳轨迹':'开启最佳轨迹','玩法与数据说明','清空本机纪录'],
    success:({tapIndex:i})=>{
      if(i===0)reset();
      if(i===1)play(true);
      if(i===2)share();
      if(i===3){run.ghost=!run.ghost;notice(run.ghost?'最佳轨迹已开启':'最佳轨迹已关闭')}
      if(i===4)wx.showModal({
        title:'芯动迷途',
        content:'按住电路板拖动，让钢珠依次点亮 01、02、03。落穴返回上一触点，加罚两秒。开启体感时请保持屏幕朝上，校准后倾斜手机。\n体感只在本机处理，最佳成绩与路线保存在本机。主动分享会带上关卡和最佳用时。',
        showCancel:true,cancelText:'关闭',confirmText:'隐私指引',success:r=>{if(r.confirm&&wx.openPrivacyContract)wx.openPrivacyContract({fail:()=>notice('暂时无法打开隐私指引')})}
      });
      if(i===5)wx.showModal({title:'清空本机纪录？',content:'六个关卡的最佳用时和路线将被删除。',confirmText:'清空',success:r=>{if(r.confirm)run.clear()}});
    },fail:()=>{}
  });
}
function action(id){
  dirty=true;
  switch(id){
    case 'prev': reset(-1);break;
    case 'next': reset(1);break;
    case 'primary':
      if(run.demo)reset();
      else if(run.mode==='play')pause();
      else play();
      break;
    case 'go':
      if(run.mode==='won')reset(run.demo?0:1);
      play();break;
    case 'again':
      if(run.mode==='won'&&!run.demo)share();
      else{reset();play()}
      break;
    case 'tilt':
      if(run.demo)reset();
      pause();
      if(tilt.state==='permission'||tilt.state==='zero'){tilt.stop('已切回拖动');break}
      if(tilt.state==='on'){
        wx.showActionSheet({itemList:['重新校准','关闭体感，改用拖动'],success:r=>{
          if(r.tapIndex===0)tilt.start();else tilt.stop('已切回拖动');
        },fail:()=>{}});
      }else tilt.start();
      break;
    case 'menu': menu();break;
  }
}
let privacyPress=null;
wx.onTouchStart(e=>{
  const p=(e.changedTouches||e.touches)[0];
  if(hidden||!p||drag)return;
  const id=ui.locate(p);
  if(tilt.state==='consent'){
    privacyPress={id,finger:p.identifier};return;
  }
  if(id!=='board'){action(id);return}
  if(run.demo||run.mode==='won'||run.mode==='paused')return;
  if(run.mode==='ready')play();
  if(run.mode!=='play')return;
  const xy=ui.point(p);
  drag={id:p.identifier,origin:xy,tip:xy,xy:[0,0]};
});
function findTouch(list){
  if(!drag||!list)return null;
  for(let i=0;i<list.length;i++)if(list[i].identifier===drag.id)return list[i];
  return null;
}
wx.onTouchMove(e=>{
  const p=findTouch(e.touches)||findTouch(e.changedTouches);
  if(!p)return;
  const xy=ui.point(p);
  drag.xy=P.limit((xy[0]-drag.origin[0])/58,(xy[1]-drag.origin[1])/58);
  drag.tip=drag.origin.map((v,i)=>v+48*drag.xy[i]);
});
wx.onTouchEnd(e=>{
  if(privacyPress){
    const press=privacyPress;privacyPress=null;
    const p=e.changedTouches&&e.changedTouches[0];
    if(tilt.state!=='consent'||!p||press.finger!==p.identifier||press.id!==ui.locate(p))return;
    if(press.id==='policy')tilt.contract();
    if(press.id==='accept'||press.id==='decline')tilt.reply(press.id==='accept');
    dirty=true;return;
  }
  if(findTouch(e.changedTouches)||!findTouch(e.touches))drag=null;
});
wx.onTouchCancel(()=>{drag=null;privacyPress=null});
wx.onHide(()=>{
  hidden=true;lostFocus=tilt.state==='on';
  pause();privacyPress=null;
  // Opening WeChat's policy viewer can hide the canvas before the player chooses.
  if(tilt.state!=='consent')tilt.stop();
  last=0;
});
wx.onShow(options=>{
  const q=options&&options.query;
  const incoming=challenge(q);
  const newGame=incoming&&(incoming.id!==run.challengeId||incoming.goal!==run.goal);
  hidden=false;last=0;dirty=true;
  if(newGame&&tilt.state!=='consent'){
    const change=()=>{reset();run.enter(q);notice('已进入好友挑战')};
    if(run.mode==='paused'&&run.s.ticks>0)wx.showModal({
      title:'接受新挑战？',content:'当前对局将结束，已保存的最佳纪录会保留。',
      success:r=>{if(r.confirm)change()}
    });
    else change();
  }else if(lostFocus)notice('已切回拖动，可重新开启体感');
  lostFocus=false;
});
if(wx.onWindowResize)wx.onWindowResize(()=>{pause();ui.resize();last=0});
function frame(){
  const now=Date.now();
  if(!hidden){
    if(tilt.state!==priorState){dirty=true;priorState=tilt.state}
    const wasPlaying=run.mode==='play';
    if(wasPlaying){
      const tick=run.s.ticks;
      run.advance(last?(now-last)/1000:0,drag?drag.xy:tilt.xy);
      if(Math.floor(tick/4)!==Math.floor(run.s.ticks/4)){
        run.signal.push([run.s.fx,run.s.fy]);
        if(run.signal.length>96)run.signal.shift()
      }
    }
    if(tip&&now>until){tip='';dirty=true}
    if(wasPlaying||dirty||(run.mode==='ready'&&now-lastPaint>=66)){
      ui.render(run,tilt,drag,tip,now);dirty=false;lastPaint=now;
    }
    last=now;
  }
  requestAnimationFrame(frame);
}
frame();
