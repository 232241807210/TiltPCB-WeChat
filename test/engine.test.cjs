const {test}=require('node:test');
const assert=require('node:assert/strict');
const {levels,create,step,pilot,score,tilt,dt}=require('../game/lib/engine.js');

levels.forEach(({name},id)=>test(name+' / full route with no falls',()=>{
  const s=create(id),events=[];
  while(!s.done && s.ticks<40/dt){
    const event=step(s,pilot(s));
    if(event)events.push(event);
    assert.ok(s.x>=14 && s.x<=586 && s.y>=14 && s.y<=586);
  }
  assert.deepEqual(events,['pad','pad','win']);
  const time=score(s); step(s,[1,1]);assert.equal(score(s),time);
}));
test('ignore out-of-order contact, restore checkpoint and add two seconds',()=>{
  const s=create(0);
  [s.x,s.y]=s.board.pads[2];step(s,[0,0]);assert.equal(s.pad,0);
  [s.x,s.y]=s.board.pads[0];step(s,[0,0]);assert.equal(s.pad,1);
  [s.x,s.y]=s.board.holes[0];assert.equal(step(s,[0,0]),'fall');
  assert.deepEqual([s.x,s.y],s.board.pads[0]);assert.equal(score(s),2+3/120);
});
test('reject hand jitter and smooth abrupt input',()=>{
  const s=create(0);
  for(let i=0;i<240;i++)step(s,[.032,-.04]);
  assert.deepEqual([s.x,s.y],s.board.start);
  step(s,[1,0]);assert.ok(s.fx>0&&s.fx<.25);
});
test('zero point, saturation, rotation, angle wrap',()=>{
  assert.deepEqual(tilt(12,8,[12,8],0),[0,0]);
  assert.deepEqual(tilt(40,8,[12,8],0),[1,0]);
  assert.ok(Math.abs(tilt(19,0,[0,0],90)[1]+1)<1e-8);
  assert.ok(Math.abs(tilt(0,-179,[0,179],0)[1]-2/19)<1e-8);
});
test('wall blocks a sustained drive even at full speed',()=>{
  const s=create(0);s.x=48;s.y=490;
  for(let i=0;i<500;i++){step(s,[0,-1]);assert.ok(s.y>=360)}
});
test('mirrored runs keep equal times',()=>{
  for(let i=0;i<3;i++){
    const a=create(i),b=create(i+3);
    for(let n=0;n<3000&&!a.done;n++){
      const [x,y]=pilot(a);step(a,[x,y]);step(b,[-x,y]);
      assert.ok(Math.abs(a.x+b.x-600)<1e-6);
    }
    assert.ok(b.done);assert.equal(score(a),score(b));
  }
});
