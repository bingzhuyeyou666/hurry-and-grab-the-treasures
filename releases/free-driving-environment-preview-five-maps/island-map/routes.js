import * as T from 'three'
export const nodes={A:[192,311],B:[401,148],C:[882,162],S:[462,258],H:[495,334],T:[570,325],F:[626,372],N:[672,320],P:[698,392],D:[752,425]}
const edges={
 AB:[[155,268],[164,209],[194,183],[240,189],[376,151]],
 BC:[[472,116],[548,122],[652,158],[784,134],[825,123]],
 AS:[[235,324],[267,291],[240,261],[195,250],[203,221],[247,219],[280,253],[372,248]],
 BS:[[435,192],[478,192],[486,220]],
 CS:[[822,201],[799,163],[774,184],[651,196],[616,162],[578,181],[566,222]],
 SH:[[417,299],[438,325]],HS:[[529,309],[507,289],[470,291]],
 HT:[[528,351]],HF:[[564,374]],TN:[[628,276]],TF:[],FN:[],NP:[[708,348]],FP:[[659,391]],PD:[[723,407]]
}
export const roads={},graph={},meters=20
for(let [k,pts] of Object.entries(edges)){
 const [a,b]=k
 for(let n of [a,b])(graph[n]??=[]).push(k)
 let curve=new T.CatmullRomCurve3([nodes[a],...pts,nodes[b]].map(([x,z])=>new T.Vector3(x,3,z)))
 curve.arcLengthDivisions=1400
 const len=curve.getLength()
 roads[k]={curve,len,points:curve.getSpacedPoints(Math.ceil(len/.75))}
}
export function trip(keys){
 const pts=[]
 let prev
 for(let tok of keys.split(' ')){
 let k=tok.replace('-',''),seq=roads[k].points.slice()
 if(tok.startsWith('-'))seq.reverse()
 if(prev&&prev.distanceTo(seq[0])>.001)throw Error('断路 '+k)
 if(prev)seq.shift()
 pts.push(...seq);prev=pts.at(-1)
 }
 let c=new T.CatmullRomCurve3(pts);c.arcLengthDivisions=pts.length*2;return c
}
export const tours=['AS SH HT TN NP PD','BS -HS HF FP PD','CS SH HT TF FN NP PD','AB BC CS -AS','-AB AS -BS','-BC BS -CS','SH HS','HT TF -HF','TN -FN -TF','NP -FP FN'].map(trip)
export const air=new T.CatmullRomCurve3([[470,92,462],[192,72,424],[80,63,252],[161,86,102],[520,112,35],[944,71,85],[975,52,204],[743,64,274],[618,95,420]].map(v=>new T.Vector3(...v)),true)
export const approach=new T.CatmullRomCurve3([[-290,144,710],[95,110,565],[470,92,462]].map(v=>new T.Vector3(...v)))
export const bay=new T.CatmullRomCurve3([[759,.78,431],[827,.8,450],[920,.8,408],[1026,.8,353],[989,.8,448],[877,.8,488],[802,.8,518]].map(v=>new T.Vector3(...v)))
export function validate(){
 for(let start in nodes){
 let set=new Set([start])
 for(let n of set)for(let k of graph[n])for(let m of k)set.add(m)
 if(set.size!==Object.keys(nodes).length)throw Error('断路')
 }
 if(Object.keys(nodes).filter(n=>graph[n].length===1).join('')!=='D')throw Error('出口')
 return Object.fromEntries(Object.entries(roads).map(([k,e])=>[k,+(e.len*meters/1000).toFixed(2)]))
}
