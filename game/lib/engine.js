// Coordinates use board units. Positive x points right, positive y down.
const PCB = (() => {
  const size = 600, radius = 14, dt = 1/120;
  const boards = [
    {name:"初次通电", start:[76,516], pads:[[84,84],[508,144],[490,508]],
      walls:[[156,0,20,176],[0,326,136,20],[154,245,200,20],[248,345,20,178],
        [354,92,20,173],[442,224,158,20],[354,345,162,20],[354,365,20,235]],
      holes:[[109,241],[155,427],[262,161],[322,309],[454,443]],
      route:[[196,505],[196,302],[68,286],[68,84],[84,84],[93,208],[214,208],
        [307,207],[307,48],[421,48],[508,144],[411,163],[411,292],[554,293],[554,505],[490,508]]},
    {name:"交错信号", start:[68,70],pads:[[520,72],[74,480],[516,518]],
      walls:[[0,153,223,20],[310,0,20,174],[405,153,125,20],[133,250,467,20],
        [0,367,420,20],[150,463,20,137],[257,462,228,20]],
      holes:[[190,66],[385,208],[63,335],[274,315],[521,359],[365,535]],
      route:[[137,110],[262,110],[262,207],[365,207],[366,71],[520,72],
        [366,80],[350,210],[66,210],
        [98,292],[195,290],[371,290],[469,308],[469,422],[78,422],[74,480],
        [82,425],[523,425],[516,518]]},
    {name:"回路迷航",start:[70,520],pads:[[534,530],[70,70],[300,307]],
      walls:[[126,125,349,20],[126,145,20,333],[146,458,328,20],
        [454,223,20,240],[235,222,220,20],[235,242,20,130],[255,352,122,20]],
      holes:[[189,565],[409,562],[555,285],[327,46],[51,272],[295,171],[184,362],[425,318]],
      route:[[122,508],[282,508],[472,508],[534,530],[510,365],[510,216],[510,93],[410,93],[200,93],[70,70],
        [72,196],[99,210],[99,350],[83,521],[275,511],[484,510],[516,390],[511,180],
        [405,202],[216,202],[215,329],[210,418],[416,417],[406,362],[392,279],[300,307]]}
  ];
  // A mirrored layout changes both the force and the optimal line.
  const names = ["反向供电","镜像总线","逆向回路"];
  const mirror = ([x,y])=>[size-x,y];
  const levels = boards.concat(boards.map((b,i)=>({
    name:names[i],start:mirror(b.start),pads:b.pads.map(mirror),holes:b.holes.map(mirror),
    walls:b.walls.map(([x,y,w,h])=>[size-x-w,y,w,h]),route:b.route.map(mirror)
  })));
  const clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
  function limit(x,y){
    const m=Math.max(1,Math.hypot(x,y));
    return [x/m,y/m];
  }
  // Rotate phone-relative angles into screen coordinates. Wrap beta across ±180°.
  function tilt(g,b,zero,angle){
    const x=(g-zero[0])/19, y=((b-zero[1]+540)%360-180)/19;
    const a=angle*Math.PI/180;
    return limit(x*Math.cos(a)+y*Math.sin(a),y*Math.cos(a)-x*Math.sin(a));
  }
  function create(level){
    const board=levels[level];
    return {board,x:board.start[0],y:board.start[1],vx:0,vy:0,fx:0,fy:0,
      ticks:0,pad:0,falls:0,index:0,done:false};
  }
  function pilot(s){
    const route=s.board.route;
    let [x,y]=route[s.index];
    if (Math.hypot(x-s.x,y-s.y)<10 && s.index<route.length-1) [x,y]=route[++s.index];
    return limit((x-s.x)*.029-s.vx*.0044,(y-s.y)*.029-s.vy*.0044);
  }
  function contact(s,[x,y,w,h]){
    const dx=s.x-clamp(s.x,x,x+w), dy=s.y-clamp(s.y,y,y+h);
    const d=Math.hypot(dx,dy);
    if (!d || d>=radius) return;
    const nx=dx/d,ny=dy/d;
    s.x+=nx*(radius-d); s.y+=ny*(radius-d);
    const vn=Math.min(0,s.vx*nx+s.vy*ny);
    s.vx-=1.33*vn*nx; s.vy-=1.33*vn*ny;
  }
  const rim=[[-20,0,20,600],[600,0,20,600],[0,-20,600,20],[0,600,600,20]];
  function step(s,input){
    if(s.done)return;
    s.ticks++;
    const [x,y]=limit(...input);
    const m=Math.hypot(x,y), k=m>.065?(m-.065)/(.935*m):0;
    const alpha=1-Math.exp(-dt/.042);
    s.fx+=(x*k-s.fx)*alpha; s.fy+=(y*k-s.fy)*alpha;
    s.vx=(s.vx+s.fx*1510*dt)*Math.exp(-4.3*dt);
    s.vy=(s.vy+s.fy*1510*dt)*Math.exp(-4.3*dt);
    s.x+=s.vx*dt; s.y+=s.vy*dt;
    for(const w of rim)contact(s,w);
    for(const w of s.board.walls)contact(s,w);
    const near=([a,b],r)=>Math.hypot(a-s.x,b-s.y)<r;
    if(s.board.holes.some(h=>near(h,18))){
      s.falls++;
      [s.x,s.y]=s.board.pads[s.pad-1]||s.board.start;
      s.vx=s.vy=s.fx=s.fy=0;
      return "fall";
    }
    if(near(s.board.pads[s.pad],25)){
      s.pad++;
      if(s.pad===s.board.pads.length){s.done=true;return "win";}
      return "pad";
    }
  }
  return {levels,create,pilot,step,tilt,limit,dt,score:s=>s.ticks/120+s.falls*2};
})();
if(typeof module!=="undefined")module.exports=PCB;
