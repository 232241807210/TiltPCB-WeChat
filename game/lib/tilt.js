const {limit}=require('./engine');

// Mini Game privacy guide §2.2.1 and §2.3. Surface the stage and platform
// code without keeping samples or sending diagnostic information elsewhere.
function describe(stage,error){
  const e=error||{};
  const msg=String(e.errMsg||e.message||'');
  const code=String(e.errno||e.errCode||'').replace(/[^0-9-]/g,'').slice(0,9);
  let reason;
  if(/in gap/i.test(msg))reason='刚刚拒绝过授权，请稍后再试。';
  else if(code==='112'||/scope is not declared/i.test(msg))reason='平台未检测到加速传感器声明，请开发者核对已生效的《用户隐私保护指引》。';
  else if(/implement the privacy pop/i.test(msg))reason='微信未检测到可用的隐私授权弹窗，请检查版本与隐私设置。';
  else if(['1025','1026'].includes(code)||/announce your privacy/i.test(msg))reason='请开发者检查正式账号的隐私声明及授权弹窗配置。';
  else if(/click action/i.test(msg))reason='微信未识别到确认点击，请再次点按授权按钮。';
  else if(code==='104'||/not authorized|auth deny|denied/i.test(msg))reason='本次没有获得微信隐私授权，可以继续拖动。';
  else if(stage==='校准')reason='请将屏幕朝上，接近平放，保持静止后再试。';
  else if(stage==='采样')reason='没有收到加速度数据，请检查设备的运动传感器权限。';
  else if(stage==='兼容性')reason='当前微信环境不支持所需接口，请更新微信后重试。';
  else reason='请检查微信权限和小游戏隐私指引，或继续使用拖动。';
  return reason+'\n'+stage+' · '+(code?'微信错误码 '+code:'未返回错误码')+' · 1.0.2';
}
module.exports=function tilt(api,notice) {
  const t={state:'off',xy:[0,0]};
  let epoch=0,samples=[],timer,center,listener,started=false,resolve=null,shown=false;
  const clear=()=>clearTimeout(timer);
  function stop(message) {
    epoch++;clear();
    resolve=null;shown=false;
    t.state='off';t.xy=[0,0];samples=[];center=null;
    try{if(listener)api.offAccelerometerChange(listener)}catch(e){}
    listener=null;
    try{if(started)api.stopAccelerometer({fail:()=>{}})}catch(e){}
    started=false;
    if(message)notice(message);
  }
  function report(stage,error){
    const info=describe(stage,error);
    stop();
    if(api.showModal)api.showModal({title:'体感未开启',content:info,showCancel:false,confirmText:'用拖动玩'});
    else notice(info);
  }
  // Registration alone does not grant consent. The callback is invoked by
  // WeChat only when consent is required for the current account and policy.
  if(api.onNeedPrivacyAuthorization){
    api.onNeedPrivacyAuthorization(done=>{
      if(t.state!=='permission'||resolve||typeof done!=='function')return;
      clear();resolve=done;shown=false;t.state='consent';
    });
  }
  t.expose=()=>{
    if(!resolve||shown)return;
    shown=true;
    try{resolve({event:'exposureAuthorization'})}catch(e){report('授权展示',e)}
  };
  t.contract=()=>{
    if(t.state!=='consent')return;
    const fail=()=>notice('隐私指引暂时无法打开');
    if(!api.openPrivacyContract)return fail();
    try{api.openPrivacyContract({fail})}catch(e){fail()}
  };
  t.reply=agree=>{
    if(t.state!=='consent'||!resolve||!shown)return;
    const done=resolve;resolve=null;
    if(!agree){
      stop('已选择拖动，未开启体感');
      try{done({event:'disagree'})}catch(e){}
      return;
    }
    t.state='permission';
    timer=setTimeout(()=>report('授权超时'),30000);
    try{done({event:'agree'})}catch(e){report('授权确认',e)}
  };
  function start(){
    if(t.state==='consent')return;
    stop();
    if(!api.startAccelerometer||!api.onAccelerometerChange||!api.offAccelerometerChange||!api.requirePrivacyAuthorize){
      report('兼容性');return;
    }
    const current=epoch;
    const fail=(stage,e)=>{if(current===epoch)report(stage,e)};
    const begin=()=>{
      if(current!==epoch||t.state!=='permission')return;
      clear();t.state='zero';
      let received=false;
      timer=setTimeout(()=>fail(received?'校准':'采样'),6000);
      listener=({x,y})=>{
        if(current!==epoch||!Number.isFinite(x)||!Number.isFinite(y))return;
        received=true;
        if(!center){
          if(Math.hypot(x,y)>.82){samples=[];return}
          if(samples.length&&Math.hypot(x-samples[0].x,y-samples[0].y)>.055)samples=[];
          samples.push({x,y});
          if(samples.length<12)return;
          center=['x','y'].map(k=>samples.reduce((a,v)=>a+v[k],0)/samples.length);
          samples=[];clear();t.state='on';notice('校准成功，请开始或继续游戏');
        }
        t.xy=limit((x-center[0])/.33,(center[1]-y)/.33);
      };
      try{
        started=true;
        api.startAccelerometer({
          interval:'game',fail:e=>fail('启动传感器',e),
          success:()=>{
            if(current!==epoch||t.state!=='zero')return;
            try{api.onAccelerometerChange(listener)}catch(e){fail('监听传感器',e)}
          }
        });
      }catch(e){fail('启动传感器',e)}
    };
    t.state='permission';timer=setTimeout(()=>fail('授权超时'),30000);
    try{api.requirePrivacyAuthorize({success:begin,fail:e=>fail('微信授权',e)})}
    catch(e){fail('微信授权',e)}
  }
  t.start=start;t.stop=stop;
  return t;
};
