varying vec3 vP; uniform vec3 light;uniform float clock,mist;
float hash(vec2 p){vec3 p3=fract(p.xyx*vec3(.1031,.1030,.0973));p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
float n(vec2 p){vec2 i=floor(p);vec2 f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float v=0.;float a=.55;for(int i=0;i<4;i++){v+=a*n(p);p=mat2(1.8,1.0,-1.,1.8)*p+vec2(.7,.3);a*=.5;}return v;}

