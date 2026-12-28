// Avoid the relatively new CanvasRenderingContext2D.roundRect method.
module.exports=function rounded(g,x,y,w,h,r) {
  r=Math.min(w/2,h/2,r);
  const R=x+w,B=y+h;
  g.beginPath();
  g.moveTo(x+r,y);g.lineTo(R-r,y);g.quadraticCurveTo(R,y,R,y+r);
  g.lineTo(R,B-r);g.quadraticCurveTo(R,B,R-r,B);
  g.lineTo(x+r,B);g.quadraticCurveTo(x,B,x,B-r);
  g.lineTo(x,y+r);g.quadraticCurveTo(x,y,x+r,y);g.closePath();
};
