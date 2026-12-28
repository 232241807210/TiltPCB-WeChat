const rounded=require('./rounded');
const {clock}=require('./session');
const {score}=require('./engine');
const makeBoard=require('./board');

module.exports=function ui(canvas){
  const c=canvas.getContext('2d'), board=makeBoard(c);
  const ink='#123a31',lite='#c6fa66',fog='#536e64',line='#dce6df',white='#ffffff';
  let width,height,top,bottom,margin,side,bx,by,footer,chip,scale;
  let buttons=[],current=null;
  function resize(){
    const info=wx.getWindowInfo?wx.getWindowInfo():wx.getSystemInfoSync();
    const W=info.windowWidth,H=info.windowHeight;
    const dpr=Math.max(1,Math.min(info.pixelRatio||2,3,2100/Math.max(W,H)));
    canvas.width=Math.round(W*dpr);canvas.height=Math.round(H*dpr);
    scale=Math.max(.78,Math.min(W/380,H/706,1.55));
    width=W/scale;height=H/scale;
    c.scale(scale*dpr,scale*dpr);
    const safe=info.safeArea||{};
    let menu=null;
    try{menu=wx.getMenuButtonBoundingClientRect()}catch(e){}
    const st=Math.max(safe.top||0,info.statusBarHeight||0);
    top=Math.max(st+38,menu&&menu.bottom>0?menu.bottom:0)/scale;
    bottom=Math.max(0,H-(safe.bottom||H))/scale+10;
    chip=(menu&&menu.top>0?menu.top+menu.height/2:st+20)/scale;
    margin=Math.max(12,(width-460)/2);
    by=top+64;
    side=Math.min(width-2*margin,height-bottom-by-209);
    side=Math.max(144,side);
    bx=(width-side)/2;
    footer=by+side+12;
    // Keep controls aligned with the play surface even on tablet screens.
    margin=Math.max(margin,Math.min(bx,(width-346)/2));
  }
  function box(x,y,w,h,r,f){
    rounded(c,x,y,w,h,r);c.fillStyle=f;c.fill();
  }
  function text(t,x,y,size,color=ink,align='left',bold=false,mono=false){
    c.font=(bold?'bold ':'')+size+'px '+(mono?'monospace':'sans-serif');
    c.textAlign=align;c.textBaseline='middle';c.fillStyle=color;c.fillText(String(t),x,y)
  }
  function hit(id,x,y,w,h){buttons.push({id,x,y,w,h})}
  function button(id,label,x,y,w,h,style='plain',fs=15){
    if(style==='lime')box(x,y+3,w,h,12,'#85ad40');
    const dark=style==='dark';
    box(x,y,w,h,12,dark?ink:style==='lime'?lite:style==='soft'?'#e6eee8':white);
    text(label,x+w/2,y+h/2,fs,dark?white:ink,'center',true);
    hit(id,x,y,w,h)
  }
  function plot(a,area,space){
    const x=margin,w=width-2*x,h=Math.min(92,space-4);
    box(x,area,w,h,14,ink);
    text('控制信号',x+16,area+18,13,'#c4ded1');
    ['X','Y'].forEach((axis,i)=>{
      const color=i?'#74e7ec':lite;
      const val=i?a.s.fy:a.s.fx;
      text(axis+' '+(val<0?'':'+')+val.toFixed(2),x+w-16-82*(1-i),area+18,13,color,'right',true,true);
      c.beginPath();
      for(let j=0;j<96;j++){
        const sample=a.signal[a.signal.length-96+j];
        const v=sample?sample[i]:0;
        const px=x+16+(w-32)*j/95,py=area+27+(h-34)*(.5-v*.45)+(i?1:-1);
        if(j===0)c.moveTo(px,py);else c.lineTo(px,py)
      }
      c.strokeStyle=color;c.lineWidth=1.5;c.stroke();
    });
  }
  function render(a,t,drag,tip,now){
    buttons=[];
    c.fillStyle='#ecf2ee';c.fillRect(0,0,width,height);
    const L=margin,R=width-L,W=R-L,M=width/2;
    const s=a.s,b=s.board;
    if(b!==current){board.paint(b);current=b}
    box(L,chip-12,24,24,7,ink);
    text('T',L+12,chip,17,lite,'center',true);
    text('芯动迷途',L+32,chip,18,ink,'left',true);
    for(let i=0;i<3;i++)box(L+118+i*10,chip-4,7,8,3,i<=a.s.pad?'#80b533':'#bdcfc2');
    const y=top+9;
    button('prev','‹',L,y,38,40,'plain',25);
    button('next','›',R-38,y,38,40,'plain',25);
    text('0'+(a.level+1)+' / 06',M,y+7,11,fog,'center',true,true);
    text(b.name,M,y+30,19,ink,'center',true);
    box(bx-3,by-3,side+6,side+8,17,ink);
    c.save();rounded(c,bx,by,side,side,14);c.clip();
    c.translate(bx,by);c.scale(side/600,side/600);
    const ghost=a.ghost&&!a.demo&&a.mode==='play'&&a.best&&a.best.path[Math.floor(s.ticks/4)-1];
    board.draw(s,now,a.trail,ghost,drag);c.restore();
    hit('board',bx,by,side,side);
    const Y=footer;
    text('依次点亮 01 → 03',L+3,Y+10,13,fog);
    text('落穴 '+s.falls+' 次 · 每次 +2 秒',R-3,Y+10,13,'#954529','right');
    box(L,Y+29,W,66,14,white);
    text(a.demo?'自动演示':a.mode==='ready'?'准备就绪':a.mode==='paused'?'已暂停':s.done?'本局用时':'计时中',L+14,Y+45,12,fog);
    text(clock(score(s)),L+13,Y+71,24,ink,'left',true,true);
    const goal=a.level===a.challengeId&&a.goal>0;
    const history=goal?'好友 '+clock(a.goal):a.best?'最佳 '+clock(a.best.time):'暂无纪录';
    text(history,R-14,Y+45,13,fog,'right');
    for(let i=0;i<3;i++){
      const x=R-97+i*29;
      box(x,Y+58,23,23,12,i<s.pad?ink:i===s.pad?lite:line);
      text(i+1,x+11.5,Y+70,14,i<s.pad?lite:ink,'center',true);
    }
    const m=Y+105;
    const first=a.demo?'结束演示':a.mode==='play'?'暂停':a.mode==='paused'?'继续':a.mode==='won'?'再玩一次':'开始挑战';
    const w=W*.41,u=(W-w-16)/2;
    button('primary',first,L,m,w,44,'lime',16);
    button('tilt',t.state==='on'?'体感设置':t.state==='off'?'开启体感':'取消校准',L+w+8,m,u,44,'dark',14);
    button('menu','更多',R-u,m,u,44);
    const instruction=t.state==='zero'?'请将手机屏幕朝上，保持平稳':t.state==='permission'?'正在等待授权':a.demo?'演示不计成绩':t.state==='on'?'倾斜手机控制钢珠，也可以拖动':'在棋盘上按住拖动，松手后钢珠会滑行';
    text(instruction,M,m+66,13,fog,'center');
    const gap=height-bottom-(Y+191);
    if(gap>=56)plot(a,Y+191,gap);
    if(a.mode==='paused'||a.mode==='won'){
      buttons=buttons.filter(v=>v.id!=='board');
      const won=a.mode==='won';
      c.save();rounded(c,bx,by,side,side,14);c.clip();
      c.fillStyle='rgba(3,23,18,.68)';c.fillRect(bx,by,side,side);c.restore();
      const bw=Math.min(side-18,284),h=Math.min(side-10,198),x=M-bw/2,y=by+(side-h)/2;
      box(x,y,bw,h,20,white);
      const success=goal&&score(s)<a.goal;
      text(!won?'已暂停':a.demo?'演示完成':success?'挑战成功':a.newRecord?'刷新纪录':'电路已接通',M,y+h*.16,20,ink,'center',true);
      text(won&&!a.demo?clock(score(s))+' · 含罚时 '+(s.falls*2)+' 秒':b.name+' · '+clock(score(s)),M,y+h*.33,14,fog,'center');
      button('go',won?(a.demo?'我来试试':a.level===5?'返回第一关':'下一关'):'继续游戏',x+16,y+h*.44,bw-32,h*.216,'lime');
      button('again',won&&!a.demo?'分享挑战':'重新开始',x+16,y+h*.725,bw-32,h*.212,'soft');
    }
    if(t.state==='consent'){
      buttons=[];
      const w=Math.min(338,width-32),h=300,x=M-w/2,y=Math.max(top,(height-h)/2);
      c.fillStyle='rgba(0,26,19,.72)';c.fillRect(0,0,width,height);
      box(x,y,w,h,19,white);
      text('允许使用体感控制吗？',M,y+35,20,ink,'center',true);
      const lines=['开启体感后，芯动迷途会使用手机的','加速度传感器校准握姿、控制钢珠。','数据在本机处理，不上传原始读数。','不同意也可以用手指拖动游玩。'];
      lines.forEach((s,i)=>text(s,x+22,y+76+i*24,14,ink));
      text('查看《隐私保护指引》',M,y+193,15,'#107258','center',true);
      hit('policy',x+16,y+171,w-32,45);
      const bw=(w-48)/2;
      button('decline','不同意，拖动玩',x+18,y+231,bw,46,'soft',14);
      button('accept','同意并开启',M+6,y+231,bw,46,'lime',14);
      t.expose();
    }
    if(tip){
      const w=Math.min(side-8,tip.length*14+36);
      const bannerY=t.state==='consent'?top+4:by+10;
      box(M-w/2,bannerY,w,34,17,'#06251f');text(tip,M,bannerY+17,13,white,'center',true);
    }
  }
  function locate(p){
    const x=(p.clientX==null?p.pageX:p.clientX)/scale,y=(p.clientY==null?p.pageY:p.clientY)/scale;
    for(let n=buttons.length-1;n>=0;n--){
      const b=buttons[n];
      if(x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h)return b.id;
    }
    return '';
  }
  function point(p){
    const x=p.clientX==null?p.pageX:p.clientX,y=p.clientY==null?p.pageY:p.clientY;
    return [(x/scale-bx)*600/side,(y/scale-by)*600/side];
  }
  resize();
  return {render,resize,locate,point};
};
