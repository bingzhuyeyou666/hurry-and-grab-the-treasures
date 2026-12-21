import canopyLight66 from './canopy-light-r66.glsl'
import canopyVertex66 from './canopy-vertex-r66.glsl'

// Scope the foliage program to the original canopy batches, never the shared
// terrain shader: a default attribute on terrain is not a material boundary.
export function makeCanopyMaterial66(base){
 const m=base.clone();
 m.name='R66 crown-volume shading, existing geometry only';
 m.uniforms=base.uniforms;
 m.defaultAttributeValues={...base.defaultAttributeValues,canopyExposure66:[0,0,0,0]};
 m.vertexShader=m.vertexShader.replace('attribute vec3 color;',canopyVertex66+'\nattribute vec3 color;')
 .replace('p=position;k=kind;', 'p=position;assignCanopy66();k=kind;');
 m.fragmentShader=m.fragmentShader
 .replace('varying float k; varying vec3 rgb;', 'varying float k; varying vec3 rgb;varying vec4 directionCanopy66;\n'+canopyLight66)
 .replace('vec3 base51=c;', 'vec3 base51=c;\n float foliage66=k>3.5&&k<4.5?canopyZone66(p,d,directionCanopy66.a)*(1.-snow*.86):0.;')
 .replace('vec3(.29,.24,.05)*pow(max(0.,dot(v,light)),3.)*(1.-snow);','vec3(.29,.24,.05)*pow(max(0.,dot(v,light)),3.)*(1.-snow)*(1.-foliage66);')
 .replace('c*=shadowing;clean*=shadowing;',`c*=shadowing;clean*=shadowing;
 if(foliage66>.001){
   vec3 canopyLit66=shadeCanopy66(base51,normal,directionCanopy66,v,light,shade);
   canopyLit66*=mix(vec3(1.),vec3(1.12,.82,.76),evening)*(1.-rain*.22);
   clean=mix(clean,canopyLit66,foliage66);
   c=mix(c,mix(canopyLit66,originalHaze,nearAir),foliage66);
 }`);
 return m;
}
