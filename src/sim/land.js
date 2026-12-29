// The island: shape, climates, grass. All of it comes from the seed.
import { clamp, lerp, smooth, hyp } from '../core/math.js';
import { Rng, noise2 } from '../core/rng.js';

export const SIZE = 128, HALF = 64, HN = 129, GN = 64, GS = 2; // metres across, height posts, grass cells and their size
export const ZONES = ['meadow', 'highland', 'forest', 'dunes', 'marsh'];
export const ZT = [0.02, -0.5, -0.04, 0.5, 0.22], ZWET = [0.55, 0.5, 0.7, 0.12, 0.95], ZGRASS = [1, 0.62, 0.66, 0.2, 0.85];

const sinMesa=(x,z)=>.45+.55*(Math.sin(x*.18+z*.12)*.5+.5);
export class Land {
  constructor(seed, o = {}) {
    this.frontier=o.frontier===true; this.size=this.frontier?256:128; this.half=this.size/2; this.hn=this.size+1; this.gn=this.size/GS;
    this.bound=this.half-2;this.walkBound=this.half-4;
    const SIZE=this.size,HALF=this.half,HN=this.hn,GN=this.gn;
    this.seed = seed; const r = new Rng(seed ^ 0x51ed270b), n1 = noise2(seed), n2 = noise2(seed + 77), n3 = noise2(seed + 191);
    this.h = new Float32Array(HN * HN); this.zone = new Float32Array(GN * GN * 5); this.warp = new Float32Array(GN * GN); // warp: climate changes made by hand
    this.grass = new Float32Array(GN * GN); this.wet = new Float32Array(GN * GN); this.trod = new Float32Array(GN * GN); this.bare = new Float32Array(GN * GN);
    const turn = r.range(-0.45, 0.45), flip = r.chance(0.5) ? 1 : -1, dirs = [[0, -1], [-flip, 0], [flip, 0], [0, 1]].map(([x, z]) => [x * Math.cos(turn) - z * Math.sin(turn), x * Math.sin(turn) + z * Math.cos(turn)]);
    this.dirs = dirs; const zoneAt = this.zoneAt = (x, z, out) => { // soft shares of the five climates
      const wx = x + (n2(x / 21, z / 21, 3) - 0.5) * 22, wz = z + (n2(x / 21 + 40, z / 21 + 9, 3) - 0.5) * 22, R = hyp(wx, wz) + 0.01; let s = 0; out[0] = smooth(34, 15, R) + 0.02; s = out[0];
      for (let i = 0; i < 4; i++) { const a = (wx * dirs[i][0] + wz * dirs[i][1]) / R; out[i + 1] = Math.max(0, a - 0.32) ** 1.6 * smooth(14, 31, R) * 3.4; s += out[i + 1]; } if (o.only != null) { out.fill(0); out[o.only] = 1; s = 1; } for (let i = 0; i < 5; i++) out[i] /= s;
      if (this.frontier && o.only == null) for(const region of this.regions) {
        const influence=smooth(region.r+13,region.r*.34,hyp(wx-region.x,wz-region.z))*.94;
        if(influence>0)for(let q=0;q<5;q++)out[q]=lerp(out[q],q===region.zone?1:0,influence);
      }
      if (o.archipelago && o.only == null) for (const isle of this.extraIsles) {
        const influence=smooth(16,8,hyp(x-isle.x,z-isle.z))*0.88, zi=isle.k==='cairn'?1:isle.k==='basalt'?3:4;
        if(influence>0) for(let q=0;q<5;q++) out[q]=lerp(out[q],q===zi?1:0,influence);
      }
      return out; };
    const lakeA = r.range(0, 6.28), lake = [Math.cos(lakeA) * 13, Math.sin(lakeA) * 13, r.range(5.5, 7.5)], isA = Math.atan2(dirs[3][1], dirs[3][0]) + (r.chance(0.5) ? 0.75 : -0.75); this.islet = [Math.cos(isA) * (this.frontier?105:51), Math.sin(isA) * (this.frontier?105:51)]; this.lake = lake;
    // New world only: five broad, connected habitat regions with their own
    // geography and climate. Keep metre-scale noise and the old central lake.
    const regions=[
      ['glacier','Glasspeak Ridge',-9,-83,43,1],
      ['redmesa','Sunscar Basin',80,-25,42,3],
      ['delta','Mosswater Delta',57,75,43,4],
      ['flowerhill','Bloomreach Vale',-49,79,41,0],
      ['cedar','Cedarreach Woods',-83,-13,43,2]
    ];
    this.regions=this.frontier?regions.map(([k,name,x,z,r,zone],i)=>({k,name,x:x+(n1(x/35+i,z/35,2)-.5)*5,z:z+(n2(x/35,z/35+i,2)-.5)*5,r,zone})):[];

    this.extraIsles = o.archipelago ? (this.frontier?[[-104,-104],[104,-104],[-104,104],[104,104]]:[[-48,-48], [48,-48], [-48,48], [48,48]])
      .sort((a, b) => (b[0]-this.islet[0])**2+(b[1]-this.islet[1])**2 - (a[0]-this.islet[0])**2-(a[1]-this.islet[1])**2)
      .slice(0,3).map(([x,z],i) => ({ x, z, k: ['cairn','basalt','reef'][i], r: this.frontier?17.5:13.6 })) : [];
    const tarn = this.tarn = [dirs[0][0] * 33, dirs[0][1] * 33]; const w = new Float32Array(5);
    const small = o.small ? 0.72 : 1;
    for (let j = 0; j < HN; j++) for (let i = 0; i < HN; i++) {
      const x = i - HALF, z = j - HALF, R = hyp(x, z) / small, edge = 47 + (n1(x / 26 + 3, z / 26 + 8, 3) - 0.5) * 22; zoneAt(x, z, w);
      let d = edge - R;
      if (o.wide) {
        // Extend the four coasts, leaving tidal channels around the nesting island.
        const channel = hyp(x - this.islet[0], z - this.islet[1]) - 13;
        const cape = 10 + 3 * Math.cos(5 * Math.atan2(z, x) + turn);
        d = Math.min(d + cape, channel, 61 - Math.max(Math.abs(x), Math.abs(z)));
      }
      if(this.frontier){
        d=edge+25-R;
        // Domain-warp the coast before smoothly joining the peninsulas.
        // Irregular headlands, bays and softer passes replace circular lobes.
        const u=x+(n2(x/24+9,z/24,3)-.5)*26,v=z+(n3(x/24,z/24+13,3)-.5)*26;
        const rag=(n2(x/8+19,z/8+4,3)-.5)*12+(n1(x/19,z/19,3)-.5)*18;
        for(const q of this.regions){
          const dx=u-q.x,dz=v-q.z,sx=q.k==='delta'?.88:q.k==='cedar'?1.1:q.k==='glacier'?.86:.96,sz=q.k==='cedar'?.85:q.k==='redmesa'?1.13:q.k==='glacier'?1.08:.98;
          const rd=q.r-Math.hypot(dx*sx,dz*sz)+rag;
          const blend=Math.max(0,1-Math.abs(d-rd)/13);
          d=Math.max(d,rd)+3.25*blend*blend;
        }
        d=Math.min(d,hyp(x-this.islet[0],z-this.islet[1])-14,HALF-3-Math.max(Math.abs(x),Math.abs(z)));
      }
      let h = d > 0 ? 1.15 * (1 - Math.exp(-d / 5)) : Math.max(-7, d * 0.42);
      const land = smooth(0, 9, d); h += land * ((n1(x / 15, z / 15, 4) - 0.42) * 2.4 + w[1] * (2.2 + 6.4 * smooth(0.35, 0.78, n3(x / 17, z / 17, 4)) + 1.6 * smooth(18, 38, R)) + w[3] * (Math.abs(Math.sin((x * 0.32 + z * 0.21) + n3(x / 9, z / 9, 2) * 4)) * 1.15) + w[2] * (n3(x / 11, z / 11, 3) - 0.3) * 1.8);
      h = lerp(h, Math.max(-0.62, 0.06 + (n3(x / 7.5, z / 7.5, 3) - 0.5) * 2.3), clamp(w[4] * 1.5) * smooth(1, 7, d) * 0.94); // marsh: pools and hummocks
      const dt = hyp(x - tarn[0], z - tarn[1]) + (n1(x / 5, z / 5, 2) - 0.5) * 3; h = lerp(h, 0.5, smooth(11, 5.5, dt) * 0.92); h = lerp(h, -0.9, smooth(5.4, 1.5, dt));
      const dl = hyp(x - lake[0], z - lake[1]) + (n1(x / 6, z / 6, 2) - 0.5) * 4; h = lerp(h, 0.42, smooth(lake[2] + 8, lake[2] + 1.5, dl) * 0.8); h = lerp(h, -1.5, smooth(lake[2] + 2, lake[2] - 4, dl));
      // Regional geography is authored at real scale: glacial tarn,
      // terraced sandstone, river fingers, flower meadow and wooded hills.
      if(this.frontier)for(const q of this.regions){
        const dx=x-q.x,dz=z-q.z,r=hyp(dx,dz),f=smooth(q.r,q.r*.5,r);
        if(f<.001)continue;
        if(q.k==='glacier'){
          const b=hyp(dx-8,dz+7);h=lerp(h,-1.65,smooth(9.2,5,b)*.98);
          h+=1.4*f*smooth(.35,.8,n3(x/13,z/13,3));
        }else if(q.k==='redmesa'){
          const b=sinMesa(dx,dz);h+=f*b*1.8;
        }else if(q.k==='delta'){
          const creek=Math.abs(dx-5.5*Math.sin(dz*.20)-8);
          h=lerp(h,-1.9,smooth(3.2,1.25,creek)*f*.91);
        }else if(q.k==='cedar')h+=.85*f*smooth(.38,.7,n3(x/12,z/12,3));
        else if(q.k==='flowerhill')h+=.65*f*(.5+.5*Math.sin(dx*.19+Math.sin(dz*.13)*2));
      }
      const di = hyp(x - this.islet[0], z - this.islet[1]) + (n1(x / 7 + 5, z / 7, 2) - 0.5) * 4; if (!o.small) h = Math.max(h, lerp(-3, 1.5, smooth(11, 4, di))); h = Math.max(h, -5);
      // Additional outer islands fit into the existing coastline grid.
      // Carve a genuine navigable channel rather than connecting them to
      // the main shore. The legacy generator never enters this branch.
      for (const isle of this.extraIsles) {
        const d = hyp(x - isle.x, z - isle.z) + (n2(x / 6 + 19, z / 6, 2) - 0.5) * (this.frontier?5.5:2.1), R = isle.r;
        if (d >= R + 3.5) continue;
        const peak = isle.k === 'basalt' ? 2.7 : isle.k === 'reef' ? 1.1 : 1.8;
        const shelf = lerp(-1.6, peak, smooth(R, R * 0.5, d)) + (n3(x / 5, z / 5, 2) - 0.5) * 0.46;
        if (d > R * 0.81) h = Math.min(h, lerp(-1.2, h, smooth(R + 1, R + 3.5, d)));
        h = Math.max(h, shelf);
      }
      this.h[j * HN + i] = h;
    }
    for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) { const k = j * GN + i, x = i * GS - HALF + 1, z = j * GS - HALF + 1; zoneAt(x, z, w); for (let q = 0; q < 5; q++) this.zone[k * 5 + q] = w[q]; let we = 0; for (let q = 0; q < 5; q++) we += w[q] * ZWET[q]; this.wet[k] = we; this.warp[k] = 0; }
    // Biome shares are generated once, never edited. Retain their exact
    // summed values, while elevation/soil/warp remain live.
    this.nativeWet = this.wet.slice(); this.zoneGrass = new Float64Array(GN * GN); this.zoneTemp = new Float64Array(GN * GN);
    for (let k = 0; k < GN * GN; k++) for (let q = 0; q < 5; q++) {
      this.zoneGrass[k] += this.zone[k * 5 + q] * ZGRASS[q];
      this.zoneTemp[k] += this.zone[k * 5 + q] * ZT[q];
    }
    for (let k = 0; k < GN * GN; k++) this.grass[k] = this.cap(k) * r.range(0.55, 0.95);
    this.version = 0;
  }
  height(x, z) { const HALF=this.half,SIZE=this.size,HN=this.hn; x = clamp(x + HALF, 0, SIZE - 0.001); z = clamp(z + HALF, 0, SIZE - 0.001); const i = x | 0, j = z | 0, u = x - i, v = z - j, o = j * HN + i, h = this.h; return (h[o] * (1 - u) + h[o + 1] * u) * (1 - v) + (h[o + HN] * (1 - u) + h[o + HN + 1] * u) * v; }
  cell(x, z) { const HALF=this.half,GN=this.gn; return clamp(Math.floor((z + HALF) / GS), 0, GN - 1) * GN + clamp(Math.floor((x + HALF) / GS), 0, GN - 1); }
  zoneOf(x, z) { const k = this.cell(x, z) * 5; let b = 0; for (let q = 1; q < 5; q++) if (this.zone[k + q] > this.zone[k + b]) b = q; return b; }
  // Cell centres lie on exact terrain posts. No bilinear interpolation needed.
  cellHeight(k) { const GN=this.gn,HN=this.hn; return this.h[(((k / GN) | 0) * GS + 1) * HN + (k % GN) * GS + 1]; }
  /** How much grass a cell can carry. */
  cap(k) { const h = this.cellHeight(k); if (h < 0.16 || h > 7.5) return 0; return clamp(this.zoneGrass[k] * (0.45 + 0.75 * this.wet[k]) * smooth(0.1, 0.34, h) * (1 - 0.5 * smooth(4.5, 7.5, h)), 0, 1) * (1 - this.bare[k]); }
  /** Climate without the season: -1 bitter cold, +1 scorching. */
  baseT(k) { return this.zoneTemp[k] - Math.max(0, this.cellHeight(k) - 2.2) * 0.05 + this.warp[k]; }
  regionAt(x,z){let best=null,score=1;for(const r of this.regions){const d=hyp(x-r.x,z-r.z)/r.r;if(d<score){best=r;score=d;}}return best;}
  // Real ground, not a visual bridge: the crest is dry at metre resolution,
  // with tapered sides that preserve the surrounding water channel.
  causeway(x,z){
    if(!this.frontier||this.height(x,z)<-1.35||this.height(x,z)>.28)return false;
    const H=this.half,N=this.hn,R=2.7;
    for(let j=Math.max(1,Math.floor(z+H-R));j<=Math.min(N-2,Math.ceil(z+H+R));j++)for(let i=Math.max(1,Math.floor(x+H-R));i<=Math.min(N-2,Math.ceil(x+H+R));i++){
      const d=hyp(i-H-x,j-H-z),k=j*N+i,old=this.h[k];
      if(d<=R&&old>=-1.55&&old<.43)this.h[k]=Math.max(old,lerp(old,.43,smooth(R,1.45,d)));
    }
    const k=this.cell(x,z);this.bare[k]=Math.max(this.bare[k],.6);this.trod[k]=Math.max(this.trod[k],.75);
    this.version++;return true;
  }
  /** Raise or lower the ground in a soft circle. */
  shape(x, z, r, d) { const HALF=this.half,HN=this.hn; for (let j = Math.max(1, Math.floor(z + HALF - r)); j <= Math.min(HN - 2, Math.ceil(z + HALF + r)); j++) for (let i = Math.max(1, Math.floor(x + HALF - r)); i <= Math.min(HN - 2, Math.ceil(x + HALF + r)); i++) { const q = hyp(i - HALF - x, j - HALF - z) / r; if (q < 1) { const o = j * HN + i, f = (1 - q * q) ** 2; this.h[o] = clamp(this.h[o] + d * f, -4, 9); } } this.version++; }
}
