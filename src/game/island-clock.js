// Fixed simulation ticks with bounded debt. Slow devices get honest measured
// acceleration instead of arbitrary time loss or a large catch-up burst.
export class IslandClock{
  constructor(){this.reset();}
  reset(){this.rate=0;this.debt=0;this.actual=0;this.sampled=false;this.limited=false;this.sampleWall=0;this.sampleSim=0;}
  advance(wall,rate,step,now=()=>performance.now()){
    if(rate!==this.rate){this.reset();this.rate=rate;this.actual=rate;}
    if(!rate)return 0;
    wall=Math.max(0,Number.isFinite(wall)?wall:0);
    const dt=Math.min(wall,.25),t0=now();
    this.debt=Math.min(2,this.debt+dt*rate);
    let n=0;
    while(this.debt+1e-9>=.1&&n<12&&(n<2||now()-t0<7)){
      step();this.debt=Math.max(0,this.debt-.1);n++;
    }
    this.sampleWall+=wall;this.sampleSim+=n*.1;
    if(this.sampleWall>=.7){
      this.actual=this.sampleSim/this.sampleWall;this.sampled=true;
      this.limited=this.actual<rate*.82;
      this.sampleWall=0;this.sampleSim=0;
    }
    return n;
  }
}
