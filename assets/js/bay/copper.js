// A field is a sheaf of tapered, curved cuts between two guide strokes.
// Build it once per drawing. The figure can turn or bend without changing
// the spacing of the ridges engraved on each piece of fabric.
const plates=new Map();
function ribs(groups){
  const lines=new Path2D();
  for(const [n,width,start,end] of groups){
    for(let i=0;i<n;i++){
      const t=(i+.14*Math.sin(i*4.6))/(n-1);
      const [x,y,u,v,a,b]=start.map((value,j)=>value+(end[j]-value)*t);
      const f=.19*Math.sin(i*16.7),g=.17*Math.cos(i*5.62);
      const d=width*(.74+.32*Math.sin(Math.PI*t))*(1+.11*Math.cos(i*2.42))/Math.hypot(a-x,b-y);
      const dx=d*(y-b),dy=d*(a-x);
      lines.moveTo(x+f,y+g);
      lines.quadraticCurveTo(u+dx,v+dy,a-f,b-g);
      lines.quadraticCurveTo(u-dx,v-dy,x+f,y+g);
      lines.closePath();
    }
  }
  return lines;
}
export function engrave(c,d,fill,w,groups,shadow,edge){
  let plate=plates.get(d);
  if(!plate){
    plate={edge:new Path2D(d),marks:groups.map(g=>ribs([g]))};
    plates.set(d,plate);
  }
  const {edge:path,marks}=plate;
  c.fillStyle=fill;c.fill(path);
  c.save();c.clip(path);
  c.fillStyle=shadow;for(const layer of marks)c.fill(layer);
  c.restore();
  if(edge)c.strokeStyle=edge;
  c.lineWidth=w;c.stroke(path);
}
const stocks=[
  {ink:'#dfc499',line:'#c2a27b',paper:'#28211d',skin:'#674d38',cloth:'#392e25',shade:'#201c17',trim:'#996d43',hair:'#171412',stitch:'#ffdfa7'},
  {ink:'#68442f',line:'#865c40',paper:'#fffcf5',skin:'#f4e1cb',cloth:'#efe2d1',shade:'#c8ab8f',trim:'#ad7849',hair:'#996c4e',stitch:'#fffcf0'}
];
export const copper=day=>stocks[+day];
