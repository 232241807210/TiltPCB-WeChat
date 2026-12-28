// Cache the solder mask, traces and rails. Only moving parts redraw per frame.
const rounded = require('./rounded');
module.exports=function makeDisplay(c) {
  const base=wx.createCanvas(),tau=Math.PI*2;
  base.width=base.height=960;
  const b=base.getContext("2d");
  b.scale(1.6,1.6);
  function circle(g,x,y,r,fill,stroke,w=1){
    g.beginPath();g.arc(x,y,r,0,tau);
    if(fill){g.fillStyle=fill;g.fill()}
    if(stroke){g.lineWidth=w;g.strokeStyle=stroke;g.stroke()}
  }
  function rect(g,x,y,w,h,r,f){
    rounded(g,x,y,w,h,r);g.fillStyle=f;g.fill();
  }
  function line(g,coords,col,w=1){
    g.beginPath();g.moveTo(...coords[0]);
    coords.slice(1).forEach(p=>g.lineTo(...p));g.lineWidth=w;g.strokeStyle=col;g.stroke()
  }
  function label(g,x,y,str,size,color,align="center"){
    g.font="bold "+size+"px monospace";g.textAlign=align;
    g.fillStyle=color;g.textBaseline="middle";g.fillText(str,x,y);
  }
  function grad(g,x,y,r,stops){
    const a=g.createRadialGradient(x,y,0,x,y,r);
    stops.forEach(([p,v])=>a.addColorStop(p,v));return a;
  }
  function paint(board){
    b.fillStyle="#073932";b.fillRect(0,0,600,600);
    let seed=37;
    function rnd(){seed=(seed*16807)%2147483647;return seed/2147483647}
    // Parallel traces with 45 degree elbows and plated vias.
    for(let j=0;j<32;j++){
      b.save();b.translate(300,300);b.rotate(Math.floor(rnd()*4)*tau/4);b.translate(-300,-300);
      const x=15+rnd()*535,y=40+rnd()*520,l=rnd()*78+18;
      for(let i=0;i<2+j%4;i++){
        const d=i*6,a=x+d,h=y+d*.42;
        const p=[[a,-1],[a,h-l],[a+l,h],[a+l,h+22]];
        line(b,p,j%3?"#105247":"#13594b",2.3);
        circle(b,a+l,h+22,3,"#092e2a","#387461",1.5);
      }
      b.restore();
    }
    for(let y=12;y<600;y+=24)for(let x=12;x<600;x+=24)
      circle(b,x,y,.9,"rgba(151,226,195,0.27)");
    // Soldered utility components, flat under the playing surface.
    for(const [x,y] of [[41,394],[212,47],[489,300],[286,558],[497,49],[322,400],[57,158],[563,457]]){
      for(let i=0;i<3;i++){
        rect(b,x+i*10,y,6,16,1.5,"#95b5a4");
        rect(b,x+i*10-1,y+3,8,10,1,i===1?"#a27b45":"#132e2d");
      }
      label(b,x+12,y-8,"R"+Math.floor(x/9),9,"#78a896");
    }
    b.save();b.translate(205,135);b.rotate(-.08);
    for(let j=0;j<4;j++){
      for(let i=-14;i<17;i+=5)rect(b,i,-26,2.5,8,1,"#82998a");
      b.rotate(tau/4);
    }
    rect(b,-20,-20,40,40,3,"#0b2020");rect(b,-18,-18,36,36,2,"#182d2b");
    label(b,0,0,"T-01",10,"#6c877b");circle(b,-13,-13,2,"#819385");b.restore();
    const [sx,sy]=board.start;
    circle(b,sx,sy,27,"#09342d","#9cc2b0",1.5);
    for(let i=0;i<4;i++){
      b.save();b.translate(sx,sy);b.rotate(i*tau/4);
      line(b,[[0,-23],[0,-32]],"#b8d6c4",2);b.restore()
    }
    label(b,sx,sy+42,"START",12,"#c0d9c6");
    for(const [x,y] of board.holes){
      circle(b,x,y,23,"#0c2a28","#110e0e",1);
      b.save();b.translate(x,y);
      for(let i=0;i<14;i++){
        b.rotate(tau/14);line(b,[[-1,-22],[1,-18]],"#ff825e",3.6)
      }b.restore();
      circle(b,x,y,16,grad(b,x,y-8,24,[[0,"#010808"],[.71,"#020d0d"],[1,"#213b37"]]),"#07201d",2);
    }
    for(const [x,y,w,h] of board.walls){
      b.save();b.shadowColor="rgba(0,19,18,0.74)";b.shadowBlur=13;b.shadowOffsetY=10;
      rect(b,x,y,w,h,5,"#061c1a");b.restore();
      rect(b,x,y-1,w,h+3,5,"#61776a");rect(b,x,y-3,w,h+2,5,"#bbc8ae");
      rect(b,x,y-4,w,h,5,"#eef1d6");
      rect(b,x+2,y-3,w-4,2,1,"#fffff6");
      for(const [a,k] of [[x+10,y+6],[x+w-10,y+h-14]]){
        circle(b,a,k,3.8,"#92a18c","#ffffff");
        line(b,[[a-2,k+2],[a+2,k-2]],"#445c51",1.6)
      }
    }
    for(const x of [21,579])for(const y of [21,579]){
      circle(b,x,y,10,"#1d5548","#699480",1);circle(b,x,y,7,"#bd9954","#f8da84",2);
      circle(b,x,y,4,"#041b17");
    }
    for(let i=0;i<14;i++)rect(b,232+i*10,585,7,19,2,"#d5aa59");
  }
  function draw(s,time,trail,ghost,drag){
    c.drawImage(base,0,0,600,600);
    const blink=(Math.sin(time*.004)+1)/2;
    s.board.pads.forEach(([x,y],i)=>{
      const live=s.pad===i,done=s.pad>i;
      const ink=done?"#68f6c3":live?"#d4ff54":"#f3cd78";
      if(live||done)circle(c,x,y,51,grad(c,x,y,51,[[0,live?"rgba(212,255,84,.68)":"rgba(104,246,195,.68)"],[1,"rgba(104,246,195,0)"]]));
      if(live)circle(c,x,y,32+6*blink,null,"rgba(217,255,112,"+(1-.65*blink)+")",1.8);
      for(let j=0;j<12;j++){
        c.save();c.translate(x,y);c.rotate(tau*j/12);
        rect(c,-2.5,-28,5,9,1.5,ink);c.restore()
      }
      circle(c,x,y,22,"#15352b",ink,2);
      circle(c,x,y,18,live||done?ink:"#2f4031");
      if(done)line(c,[[x-8,y],[x-2,y+6],[x+9,y-7]],"#144330",4);
      else label(c,x,y+1,"0"+(i+1),20,live?"#103429":ink)
    });
    if(ghost)circle(c,ghost[0],ghost[1],14,"rgba(153,231,255,0.33)","#b9f3ff",1.8);
    trail.forEach(([x,y],i)=>circle(c,x,y,1+i*.29,"rgba(205,255,230,"+i*.017+")"));
    const {x,y}=s;
    c.save();c.shadowColor="#000d";c.shadowBlur=12;c.shadowOffsetY=8;
    circle(c,x,y,14,"#071217");c.restore();
    const metal=c.createLinearGradient(x-5,y-14,x+5,y+14);
    ["#e5ffff","#88a9b5","#fcffff","#728c99","#203842","#7398a6","#edffff"].forEach((v,i)=>metal.addColorStop(i/6,v));
    circle(c,x,y,14,metal,"rgba(255,255,255,0.69)",1);circle(c,x-4,y-6,4,"#fff");
    if(drag){
      circle(c,...drag.origin,48,"rgba(13,36,38,0.33)","rgba(255,255,255,0.67)",1.5);
      circle(c,...drag.tip,12,"rgba(255,255,255,0.67)");
    }
  }
  return {paint,draw};
}
