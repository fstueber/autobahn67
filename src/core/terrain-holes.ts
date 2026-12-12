export interface TerrainHole {left:number;right:number;from:number;to:number}
/** Partition a longitudinal interval into non-overlapping solid rectangles.
 * Used by both the terrain renderer and the physical ground slab. */
export function groundRectangles(from:number,to:number,left:number,right:number,holes:readonly TerrainHole[]):TerrainHole[] {
  const relevant=holes.filter(h=>h.from<to&&h.to>from&&h.left<right&&h.right>left);
  const cuts=[from,to,...relevant.flatMap(h=>[Math.max(from,h.from),Math.min(to,h.to)])].sort((a,b)=>a-b);
  const result:TerrainHole[]=[];
  for(let i=1;i<cuts.length;i++){
    const a=cuts[i-1],b=cuts[i];if(b<=a)continue;
    const intervals=relevant.filter(h=>h.from<b&&h.to>a).sort((a,b)=>a.left-b.left);
    let x=left;
    for(const h of intervals){const l=Math.max(left,h.left),r=Math.min(right,h.right);if(l>x)result.push({left:x,right:l,from:a,to:b});x=Math.max(x,r);}
    if(x<right)result.push({left:x,right,from:a,to:b});
  }
  return result;
}
