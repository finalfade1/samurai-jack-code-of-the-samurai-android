const code=require('fs').readFileSync(require('path').join(__dirname,'../assets/play.js'),'utf8')
let innerWidth,innerHeight,nodes={}
const el=id=>nodes[id]??=( {id,style:{}}),stage=el('stage'),keys={style:{setProperty(){}}},pad=el('pad'),resetKeys=()=>{}
let fn=eval(code.slice(code.indexOf('function rect'),code.indexOf('const active'))+';layout')
let bad=0
for(let w=320;w<=1024;w+=8)for(let h=320;h<=1100;h+=8){
  innerWidth=w;innerHeight=h;fn()
  for(let a of Object.values(nodes)){
    const {left,top,width,height}=a.style, [x,y,r,b]=[left,top,width,height].map(parseFloat)
    if(x<0||y<0||x+r>w||y+b>h){if(bad++<4) console.log('overflow',w,h,a)}
    if(a===stage) continue;
    for(let c of [stage,el('menu'),el('gear'),pad]){
      if(a===c) continue
      let [xx,yy,rr,bb]=['left','top','width','height'].map(k=>parseFloat(c.style[k]))
      if(Math.min(x+r,xx+rr)-Math.max(x,xx)>1 && Math.min(y+b,yy+bb)-Math.max(y,yy)>1)if(bad++<5)console.log('overlap',w,h,a.id,c.id)
    }
  }
}
console.log('failures',bad)
if(bad)process.exitCode=1
