const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const p=require('node:path');
const tilt=require('../game/lib/tilt');
for(const version of ['game','touch']){
  const {session,challenge}=require('../'+version+'/lib/session');
  const P=require('../'+version+'/lib/engine');
  const store={};
  const api={setStorageSync:(k,v)=>{store[k]=v},getStorageSync:k=>store[k],removeStorageSync:k=>delete store[k]};
  test(version+' / share, local replay and reset',()=>{
    const s=session(api,()=>{});
    s.start();
    for(let i=0;i<2400&&s.mode==='play';i++)s.advance(P.dt,P.pilot(s.s));
    assert.equal(s.mode,'won');assert.ok(s.best.path.length>200);
    const saved=session(api,()=>{});
    assert.deepEqual(saved.best,s.best);
    const card=s.share();
    assert.ok(fs.existsSync(p.join(__dirname,'..',version,card.imageUrl)));
    assert.ok(saved.enter(Object.fromEntries(new URLSearchParams(card.query))));
    assert.ok(Math.abs(s.best.time-saved.goal)<.001);
    saved.clear();assert.equal(session(api,()=>{}).best,null);
  });
  test(version+' / pause freezes time and demo leaves storage untouched',()=>{
    const s=session(api,()=>{});
    s.start(true);s.advance(.1,[0,0]);s.pause();
    const now=s.s.ticks;s.advance(.1,[0,0]);assert.equal(now,s.s.ticks);
    s.start();
    for(let i=0;i<300;i++)s.advance(.1,[0,0]);
    assert.equal(s.mode,'won');assert.equal(s.best,null);
  });
  test(version+' / ignore invalid links and corrupt records',()=>{
    assert.equal(challenge({pcb:'8',ms:'30'}),null);
    assert.equal(challenge({pcb:'3',ms:'-1'}).goal,0);
    assert.equal(session({getStorageSync:()=>({time:5,path:[[3,NaN]]})},()=>{}).best,null);
  });
  test(version+' / project and source integrity',()=>{
    const root=p.join(__dirname,'..',version);
    const cfg=require('../config/'+version+'.project.json');
    assert.equal(cfg.appid,'');
    assert.equal(cfg.compileType,'game');
    const all=['game.js',...fs.readdirSync(p.join(root,'lib')).map(x=>'lib/'+x)].map(x=>fs.readFileSync(p.join(root,x),'utf8')).join('\n');
    assert.doesNotMatch(all,/\bdocument\.|\bwindow\.|\blocalStorage\b|\bwx\.request\(/);
    if(version==='touch')assert.doesNotMatch(all,/Accelerometer|PrivacyAuthorize|PrivacyContract|体感/);
  });
}
test('Accelerometer starts only after consent, calibrates and unregisters',()=>{
  let cb,registered=0,removed=false,grant;
  const t=tilt({
    requirePrivacyAuthorize:opts=>{grant=opts.success},
    onAccelerometerChange:f=>{cb=f;registered++},offAccelerometerChange:f=>{removed=f===cb},
    startAccelerometer:opts=>opts.success(),stopAccelerometer:()=>{}
  },()=>{});
  t.start();assert.equal(registered,0);grant();
  for(let i=0;i<12;i++)cb({x:.1,y:-.1});
  assert.equal(t.state,'on');cb({x:.32,y:-.23});
  assert.ok(t.xy[0]>0&&t.xy[1]>0);
  t.stop();assert.ok(removed);cb({x:1,y:1});assert.deepEqual(t.xy,[0,0]);
});
test('denied, missing and stale authorization cannot start sensing',()=>{
  let count=0,fn;
  const api={startAccelerometer:()=>count++,onAccelerometerChange:()=>count++,offAccelerometerChange:()=>{}};
  const t=tilt(api,()=>{});t.start();assert.equal(t.state,'off');
  api.requirePrivacyAuthorize=o=>o.fail();t.start();assert.equal(t.state,'off');
  api.requirePrivacyAuthorize=o=>{fn=o.success};t.start();t.stop();fn();
  assert.equal(count,0);
});
function consentFixture(){
  const log=[],modals=[];
  let ask,callbacks;
  const api={
    onNeedPrivacyAuthorization:fn=>{ask=fn},
    requirePrivacyAuthorize:o=>{callbacks=o;ask(({event})=>{
      log.push(event);
      if(event==='agree')o.success();
      if(event==='disagree')o.fail({errno:104});
    })},
    openPrivacyContract:()=>log.push('policy'),
    showModal:o=>modals.push(o.content),
    startAccelerometer:o=>{log.push('start');o.success()},
    onAccelerometerChange:()=>log.push('listen'),
    offAccelerometerChange:()=>{},stopAccelerometer:()=>{}
  };
  const t=tilt(api,()=>{});
  return {t,api,log,modals,stale:()=>callbacks.success()};
}
test('privacy is exposed once and requires a deliberate decision before sampling',()=>{
  const {t,log}=consentFixture();t.start();
  t.reply(true);assert.equal(t.state,'consent');assert.deepEqual(log,[]);
  t.expose();t.expose();t.contract();assert.deepEqual(log,['exposureAuthorization','policy']);
  t.reply(true);t.reply(true);assert.deepEqual(log,['exposureAuthorization','policy','agree','start','listen']);
  t.stop();
});
test('decline keeps touch available and never registers listener',()=>{
  const {t,log,modals,stale}=consentFixture();t.start();t.expose();t.reply(false);stale();
  assert.deepEqual(log,['exposureAuthorization','disagree']);assert.equal(t.state,'off');assert.equal(modals.length,0);
});
test('distinguish missing declaration, absent popup and sensor failures',()=>{
  const {api,t,modals,log}=consentFixture();
  for(const errno of [112,1025,1026,104]){
    api.requirePrivacyAuthorize=o=>o.fail({errno});t.start();
    assert.match(modals.at(-1),new RegExp(String(errno)));assert.equal(t.state,'off');
  }
  api.requirePrivacyAuthorize=o=>o.fail({errMsg:'please implement the privacy pop-up feature'});t.start();
  assert.match(modals.at(-1),/弹窗/);
  api.requirePrivacyAuthorize=o=>o.success();
  api.startAccelerometer=o=>o.fail({errno:112});t.start();
  assert.match(modals.at(-1),/启动传感器/);assert.deepEqual(log,[]);
});
