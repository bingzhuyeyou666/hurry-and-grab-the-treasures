#ifdef USE_MAP
 vec4 stone=texture2D(map,vMapUv);
 float a=dot(stone.rgb,vec3(.21,.71,.08));
 vec3 original=diffuseColor.rgb;
 diffuseColor.rgb*=mix(.56,1.18,a);
 strengthR48=vDriftR48.r;
 if(strengthR48>.004){
    vec3 p=vBankR48;
    float wet=vDriftR48.b;
    vec2 horizontal=mat2(.81,.59,-.59,.81)*p.xz;
    vec2 folded=vec2(p.z*.88+p.x*.44,p.y*.80+p.x*.35+p.z*.12);
    vec2 uv=horizontal*.19+vec2(p.y*.032,-p.y*.037);
    frozenR48=texture2D(r48Snow,uv);
    vec3 strata=texture2D(map,folded*.128).rgb;
    float grain=dot(strata,vec3(.22,.69,.09));
    float layered=sin(p.y*.89+p.x*.19-p.z*.032+sin(p.z*.108)*.69)*.5+.5;
    exposureR48=smoothstep(.32,.72,vDriftR48.g+(.49-frozenR48.r)*.24+(layered-.49)*.10);
    float snowGrain=mix(.80,1.06,frozenR48.g);
    vec3 snow=original*vec3(.99,1.012,1.03)*snowGrain;
    vec3 rock=mix(original*vec3(.47,.49,.53),vec3(.102,.146,.184),.27);
    rock*=mix(.72,1.22,smoothstep(.10,.61,grain))*(.91+.13*layered);
    rock*=1.-wet*.23;
    diffuseColor.rgb=mix(diffuseColor.rgb,mix(snow,rock,exposureR48),strengthR48);
 }
#endif
