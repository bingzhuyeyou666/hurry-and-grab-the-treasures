// Cache only the pure height function. Float64 preserves the original evaluation
// precision used for triangle color and positions; the shared Float32 physics
// raster is still updated separately, exactly as before. Include the tile border.
export function terrainTile(terrain,x,z,side){
 const stride=side+1,samples=new Float64Array(stride*stride);
 for(let i=0;i<=side;i++)for(let j=0;j<=side;j++)samples[i*stride+j]=terrain(x+i,z+j);
 return (i,j)=>samples[(i-x)*stride+j-z]
}
