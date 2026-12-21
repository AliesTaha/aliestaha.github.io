// A short, nearly straight flight. Head and trail are separate pen marks.
// Each length of the train persists briefly after the head has gone out.
const start=.34, flight=.93;
const {sin,cos,PI}=Math;
function draw(c,t,day) {
  c.clearRect(0,0,887,meteor.height);
  if(day||t<=start||t>start+flight+1.1)return;
  c.save();
  c.translate(663,554-meteor.top);
  c.rotate(PI-.52);
  const u=(t-start)/flight;
  const distance=458;
  const strength=x=>Math.max(0,sin(PI*x))**.62*(.76+.24*sin(12*x));
  c.fillStyle='#ffdda5';
  // A tapered, irregular filament, fading from its oldest end.
  for(let i=0;i<145;i++){
    const s=i/145;
    if(s>=u)break;
    const age=(u-s)*flight;
    const x=s*distance, k=sin(i*12.7);
    const y=age*(1.4+sin(s*18))+k*.14;
    const ink=strength(s)*Math.exp(-age*5.9);
    if(ink<.013)continue;
    c.globalAlpha=ink;
    c.fillRect(x,y-.86,3.3,1.75+.29*k);
    if(i%4===0){
      c.globalAlpha=ink*.79;
      c.fillRect(x-3.5,y+k*(2.6+7*age),2.2+cos(i),.88);
    }
  }
  if(u<1){
    c.translate(u*distance,0);
    c.globalAlpha=Math.min(1,strength(u)*1.6);
    c.fillStyle='#fff1ca';
    c.beginPath();
    c.moveTo(-36,0);
    c.quadraticCurveTo(-7,-1.1,-3,-2.4);
    c.bezierCurveTo(2,-4,5,2,-1,2.1);
    c.closePath();
    c.fill();
  }
  c.restore();
}
export const meteor={name:'meteor',place:'cypress',top:530,height:280,duration:2.5,draw};
