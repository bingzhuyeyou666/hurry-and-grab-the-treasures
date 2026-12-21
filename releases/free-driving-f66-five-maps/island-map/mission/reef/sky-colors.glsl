// The water evaluates this same directional sky palette in its reflection vector.
vec3 lagoonSkyColor(vec3 dir){
 return mix(vec3(.74,.93,.95),vec3(.12,.48,.78),smoothstep(0.,.69,max(0.,dir.y)));
}
vec3 lagoonVeil(){return mix(vec3(.76,.89,.90),vec3(.70,.83,.82),mist);}
