/* Authored courses use explicit segment lengths, curve and feature placement.
   Lanes are normalized [-1,1]; positive is right. */
(()=>{
 const {PI,TAU,R,RS,clamp,lerp,rng}=TR;
 const F=(l,b=0,h=0,w=145)=>({type:'flat',l,b,h,w});
 const T=(l,b=0,h=0)=>({type:'tube',l,b,h,w:145});
 const A=(z,lane=0,n=7,drift=0)=>['stars',z,lane,n,drift];
 const B=(z,lane=0)=>['boost',z,lane];
 const D=(z,lane=0,n=1)=>['drone',z,lane,n];
 const O=(z,lane=0,kind='block')=>[kind,z,lane];
 const J=(z,lane=0)=>['ramp',z,lane];
 const G=(z,lane=0)=>['gate',z,lane];
 const Q=(z,lane=0)=>['shock',z,lane];
 const C=(z,seconds=3)=>['checkpoint',z,0,seconds];
 const courses=[
 {name:'TRAINING RUN',hint:'FOLLOW THE STARS. HIT THE BOOST PLATES.',theme:0,time:25,target:18,segs:[F(2600,.25),T(4000,.75,.2),F(2600,-.35),T(4200,-.65),F(2400,.2)],events:[A(500,0,8),B(1550,0),D(2150,.55),A(2900,0,7,.55),B(4050,.55),A(4700,.55,8,-.55),O(5700,-.85),C(6700),A(7000,0,6),J(7900,0),D(8900,.7),A(9500,0,8,-.5),B(10700,-.5),O(11500,.65),A(12000,-.4,7,.4),Q(13700,0),A(14500,0,7)]},
 {name:'BOOST BOULEVARD',hint:'CHAIN BOOSTS FOR MAXIMUM SPEED.',theme:1,time:24,target:24,segs:[F(2200,-.3),T(5100,1,.3),F(3300,-.6),T(5100,-1,-.2),F(2200,.2)],events:[A(450,0,6,.3),B(1400,.3),A(2450,.15,8,.45),B(3650,.6),B(4800,.6),O(5400,-.4,'armored'),A(5850,.55,9,-.55),C(7450),D(7800,-.45,2),B(8800,.25),J(9400,.25),A(10900,0,8,-.55),B(12200,-.55),G(13200,-.55),A(13900,-.55,8,.55),B(15300,0),A(16500,0,7)]},
 {name:'IRON WORKS',hint:'ARMOR RESISTS LASERS. SHOCKWAVES CLEAR THE WAY.',theme:2,time:27,target:25,segs:[F(2800,.4),T(4500,-.9),F(3500,.6,0,115),T(5100,.85,.2),F(2400,-.2)],events:[A(400,-.2,8),D(1600,-.2,2),Q(2400,0),A(3100,0,8,-.6),O(4250,-.6,'armored'),G(5000,.15),A(5500,.15,8,.4),B(6650,.55),C(7450),O(8100,-.6,'armored'),D(8600,.15,3),J(9550,.3),A(11000,0,8,.5),G(12200,.5),D(13200,.5,2),B(14400,.3),A(15100,.3,8,-.3),C(16600),A(17000,0,8)]},
 {name:'NIGHT CIRCUIT',hint:'READ THE TUNNEL MARKERS. STAY ON THE RACING LINE.',theme:3,time:29,target:30,segs:[F(1900,.1),T(5900,1.3,.45),F(2700,-.7,-.35),T(6200,-1.2,.35),F(2400,.35)],events:[A(450,0,8),A(2250,0,9,.75),B(3500,.75),G(4350,.75),A(4800,.75,10,-1.35),O(6100,.2,'armored'),B(6800,-.6),C(7950),D(8400,.25,2),J(9300,.25),A(10800,0,9,-.65),B(12150,-.65),G(13200,-.65),A(13900,-.65,10,1.25),D(15150,.6,2),B(16100,.6),C(16850),A(17300,0,9)]},
 {name:'CANYON FLIGHT',hint:'USE RAMPS TO CLEAR THE ROAD. WATCH YOUR LANDING.',theme:4,time:30,target:26,segs:[F(3800,.7,.4,150),T(3800,-.8),F(5200,-.8,-.4,120),T(4500,1.15,.3),F(3200,-.3)],events:[A(400,0,8,.4),B(1550,.4),J(2350,.4),A(4100,0,8,-.55),G(5300,-.55),D(5800,-.55,2),B(6900,-.55),C(7750),A(8100,-.35,7,.7),J(9250,.35),O(9800,-.4,'armored'),J(11300,-.25),A(13200,0,9,.65),B(14400,.65),G(15300,.65),D(16000,.1,3),C(17400),A(17800,0,8),J(19000,0)]},
 {name:'ULTIMATE CIRCUIT',hint:'EVERY SYSTEM AT THE LIMIT. MAKE EVERY SECOND COUNT.',theme:5,time:33,target:36,segs:[F(2600,.6),T(5800,1.25,.35),F(3200,-.9),T(6400,-1.3,-.35),F(4600,.7,.3,125),T(4300,.8),F(2200,-.2)],events:[A(400,0,8,.35),B(1500,.35),D(2050,-.4,2),A(2900,0,10,.7),B(4150,.7),G(5100,.7),A(5550,.7,11,-1.35),O(7000,-.1,'armored'),B(7550,-.65),C(8550),J(9000,0),D(10400,.6,3),A(11900,0,9,-.65),G(13100,-.65),B(13900,-.65),A(15000,-.65,10,1.3),G(16300,.65),D(16900,.65,2),C(18150),A(18600,0,7,.4),J(19700,.4),O(21300,-.55,'armored'),Q(22000,0),A(23000,0,9,-.6),B(24300,-.6),G(25400,-.6),A(26000,-.6,9,.6),C(27050),A(27400,0,6)]}
 ];
 // Extended authored legs: same course vocabulary, with signed bends, lanes and elevation
 // explicitly varied per leg. No random generation in the campaign.
 const legPlans=[[1,-1,1,-1],[1,-1,-1,1],[1,1,-1,1],[1,-1,1,1],[1,-1,-1,1],[1,-1,1]];
 function extend(def,plan,scale=1){let z=0;const segs=[],events=[];for(let leg=0;leg<plan.length;leg++){const sign=plan[leg];for(const s of def.segs)segs.push({...s,l:Math.round(s.l*scale),b:s.b*sign,h:s.h*(leg%2?-1:1)});let boostIndex=0;for(const e of def.events){const [kind,at,lane,n,drift]=e;if(kind==='boost'&&leg>0&&(boostIndex++ +leg)%3===0)continue;events.push([kind,Math.round(at*scale)+z,lane*sign,n,drift===undefined?undefined:drift*sign]);}z+=def.segs.reduce((a,b)=>a+Math.round(b.l*scale),0);}const cps=events.filter(e=>e[0]==='checkpoint').reduce((a,e)=>a+(e[3]||3),0);return {...def,segs,events,time:Math.ceil(z/1040)+14-cps,target:Math.round(def.target*plan.length*.85)};}
 function makeTrack(index,endless=false,seed=1989){
   let def=courses[index];
   if(endless){const random=rng(seed+index*3127),difficulty=Math.min(index,9);const segs=[F(2200,.3)],events=[A(400,0,7),B(1450,0)];let z=2200;for(let i=0;i<4+Math.min(3,difficulty);i++){const tube=i%2===0,l=4200+Math.floor(random()*1600),bend=(.55+random()*.7)*(i%2?1:-1),lane=(random()>.5?1:-1)*(.3+random()*.35);segs.push(tube?T(l,bend,.2):F(l,bend,-.15,130));events.push(A(z+300,0,8,lane),B(z+1500,lane),difficulty>1?G(z+2350,lane):D(z+2350,lane,2),A(z+2800,lane,8,-lane),tube?O(z+l-450,.7,'armored'):J(z+l-950,0),C(z+l-150,2));z+=l;}segs.push(F(1900));events.push(A(z+350,0,8));def={name:'ENDLESS SECTOR '+(index+1),hint:'BEAT THE CLOCK. SURVIVE THE NEXT SECTOR.',theme:index%6,time:Math.ceil((z+1900)/900)+5,target:22+difficulty*3,segs,events};}
   if(!endless)def=extend(def,legPlans[index],index===1||index===3?1.10:1);else {const len=def.segs.reduce((a,b)=>a+b.l,0),n=Math.ceil(65000/len);def=extend(def,Array.from({length:n},(_,i)=>i%2?-1:1),Math.min(1,82000/(n*len)));}
   let z=0,x=0,y=0,heading=0,pitch=0;const segs=[];
   for(const s of def.segs){const turn=s.b*.34, rise=s.h*.25;const seg={...s,z0:z,z1:z+s.l,x,y,heading,pitch,turn,rise};segs.push(seg);x+=heading*s.l+turn*s.l*.5;y+=pitch*s.l+rise*s.l*.5;heading+=turn;pitch+=rise;z+=s.l;}
   const len=z,track={...def,index,endless,seed,segs,len,theme:TR.THEMES[def.theme],objects:[]};
   track.segAt=z=>segs.find(s=>z<s.z1)||segs.at(-1);
   // The road's open cross-section smoothly becomes the bottom half of the
   // same 16-sided polygon used by the tunnel renderer. Adjacent rings share vertices.
   track.roadProfile=(z,s=track.segAt(z))=>{const i=segs.indexOf(s),prev=segs[i-1],next=segs[i+1],a=TR.smooth(1-Math.max(0,z-s.z0)/650),b=TR.smooth(1-Math.max(0,s.z1-z)/650);const blend=Math.max(prev?.type==='tube'?a:0,next?.type==='tube'?b:0);let w=s.w;if(prev?.type==='flat')w=lerp(w,(s.w+prev.w)/2,a);if(next?.type==='flat')w=lerp(w,(s.w+next.w)/2,b);return {blend,baseW:w,w:lerp(w,R*Math.SQRT1_2,blend)};};
   track.roadCross=(z,s=track.segAt(z))=>{const q=track.roadProfile(z,s),f=q.blend,pts=[];for(let k=0;k<5;k++){const A=PI/4+k*PI/8;pts.push([lerp(q.baseW*(1-k/2),R*Math.cos(A),f),lerp(R,R*Math.sin(A),f)]);}const rail=sign=>[lerp(sign*q.baseW,sign*R*Math.cos(PI/8),f),lerp(R-21,R*Math.sin(PI/8),f)];return {pts,rail,f};};
   track.roadSurface=(z,x)=>{const pts=track.roadCross(z).pts;for(let i=0;i<4;i++)if(x>=pts[i+1][0])return lerp(pts[i+1][1],pts[i][1],clamp((x-pts[i+1][0])/(pts[i][0]-pts[i+1][0]),0,1));return pts[4][1];};
   track.path=z=>{const s=track.segAt(z),d=z-s.z0,t=clamp(d/s.l,0,1);if(d>s.l)return {x:s.x+s.heading*d+s.turn*(d-s.l*.5),y:s.y+s.pitch*d+s.rise*(d-s.l*.5),dx:s.heading+s.turn,dy:s.pitch+s.rise,bend:0};return {x:s.x+s.heading*d+s.turn*s.l*(t*t*t-.5*t*t*t*t),y:s.y+s.pitch*d+s.rise*s.l*(t*t*t-.5*t*t*t*t),dx:s.heading+s.turn*(3*t*t-2*t*t*t),dy:s.pitch+s.rise*(3*t*t-2*t*t*t),bend:s.turn*6*t*(1-t)/s.l};};
   // Keep the end extrapolation continuous and remove very long absolute drift from projection through local camera basis.
   const add=(kind,z,lane,props={})=>{if(z>=len-100||z<0)return;const seg=track.segAt(z),a=PI/2-lane*1.48;let x=seg.type==='tube'?RS*Math.cos(a):lane*(track.roadProfile(z).w-16),y=seg.type==='tube'?RS*Math.sin(a):track.roadSurface(z,x)-(R-RS);track.objects.push({kind,z,lane,a,x,y,env:seg.type, ...props});};
   for(const [kind,z,lane,n=1,drift=0] of def.events){if(kind==='stars'){for(let i=0;i<n;i++)add('star',z+i*132,clamp(lane+drift*i/Math.max(1,n-1),-.9,.9));}else if(kind==='drone'){for(let i=0;i<n;i++)add(kind,z+i*210,lane,{hp:1,phase:i*1.5,rad:15});}else if(kind==='ramp'){if(track.segAt(z).type==='flat'){add(kind,z,lane,{len:155,width:38,height:34});for(let i=0;i<3;i++){const dz=240+i*160;const speed=1200,t=dz/speed;add('star',z+155+dz,lane,{y:RS-Math.max(18,360*t-290*t*t),air:true});}}}else if(kind==='checkpoint'){add(kind,z,0,{seconds:n});}else if(kind==='boost'){add(kind,z,lane,{len:180,width:35});}else if(kind==='gate'){add(kind,z,lane,{gap:.46});}else if(kind==='block'||kind==='armored'){add(kind,z,lane,{len:75,width:23,hp:kind==='armored'?99:2});}else add(kind,z,lane);}
   for(let i=1;i<segs.length;i++)if(segs[i].type!==segs[i-1].type)track.objects.push({kind:'arch',z:segs[i].z0,env:segs[i].type});track.objects.push({kind:'finish',z:len,env:'flat'});track.objects.push({kind:'servicepad',z:len+210,env:'flat'});
   track.objects.sort((a,b)=>a.z-b.z);track.starTotal=track.objects.filter(o=>o.kind==='star').length;return track;
 }
 Object.assign(TR,{courses,makeTrack});
})();
