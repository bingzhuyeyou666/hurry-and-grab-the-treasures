import test from 'node:test'
import A from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {atvDisplay} from './atv-instruments.mjs'
const source=readFileSync(new URL('../main.js',import.meta.url),'utf8');
const i=source.indexOf(' const viewPossible=a.driverViewAvailable'),j=source.indexOf(" if(st==='run')",i);
const paint=Function('a','liveMap','atvInstruments','truckKey','formatCode','vk',source.slice(i,j));
const actual=(speed,signed)=>({driverViewAvailable:true,driverEye:'rider',phase:'sea',formalRapierSki:true,v:speed,physicalSki:{speed,signed}});
const display=(a,braking=false,id='tidal-port',seat='boat')=>{
 let result;
 paint(a,{id,inputVehicle:()=>seat},{paint:d=>result=atvDisplay(d)},()=> 'KeyV',()=> 'V',()=>braking);
 return result;
};
test('Formal rigid Tide ski measures backward travel during thrust and after release, not a false forward brake',()=>{
 A.deepEqual(display(actual(2.5441,-2.5201),true),{speed:'9',action:'reverse',status:'倒车'});
 A.deepEqual(display(actual(2.5441,-2.5201)),{speed:'9',action:'reverse',status:'倒车'});
 A.deepEqual(display(actual(4.5,4.3),true),{speed:'16',action:'brake',status:'减速'});
 A.deepEqual(display(actual(.001,-.0009),true),{speed:'0',action:'',status:''});
 // Sideways ground movement is still real speed, not forward or reverse.
 A.deepEqual(display(actual(1.45,0),true),{speed:'5',action:'',status:''});
});
test('Formal ski readout never claims the standard boat, practice, or land input',()=>{
 const a=actual(3,-2);
 for(const b of [{...a,formalRapierSki:false},{...a,phase:'land'},{...a,physicalSki:null},actual(3,NaN)])A.equal(display(b,true).action,'brake');
 A.equal(display(a,true,'ridge-reservoir').action,'brake');
 A.equal(display(a,true,'tidal-port','pickup').action,'brake');
 A.equal(display({...a,practiceSki:{signed:-2},formalRapierSki:false},true).action,'reverse');
});
