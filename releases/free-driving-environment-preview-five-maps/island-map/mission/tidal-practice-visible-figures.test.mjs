import test from 'node:test';
import A from 'node:assert/strict';
import fs from 'node:fs';
import {placeScenarioFigures} from './maps/overlay.mjs';

test('the existing practice figures move outside the hidden enemy panel and restore without duplication',()=>{
 const figures={textContent:'四轮支撑 4/4',parentElement:null};
 const panel=()=>({children:[],appendCalls:0,appendChild(node){if(node.parentElement){const a=node.parentElement.children;a.splice(a.indexOf(node),1)}this.children.push(node);node.parentElement=this;this.appendCalls++;return node;}});
 const enemy=panel(),goal=panel(),doc={getElementById:id=>({'tidal-figures':figures,enemy,goal})[id]};
 enemy.appendChild(figures);
 for(let i=0;i<5;i++){
  placeScenarioFigures(doc,true);A.equal(figures.parentElement,goal);A.deepEqual(enemy.children,[]);A.deepEqual(goal.children,[figures]);
  placeScenarioFigures(doc,true);A.equal(goal.appendCalls,i+1);
  A.equal(figures.textContent,'四轮支撑 4/4');
  placeScenarioFigures(doc,false);A.deepEqual(enemy.children,[figures]);A.deepEqual(goal.children,[]);A.equal(figures.parentElement,enemy);
 }
 placeScenarioFigures(doc,false);A.equal(enemy.appendCalls,6);
});
test('actual shell ownership, practice-only CSS and session show/exit restore are present',()=>{
 const read=name=>fs.readFileSync(new URL(name,import.meta.url),'utf8');
 const shell=read('./shell.html'),css=read('./hub/drill.css'),main=read('./main.js');
 A.equal([...shell.matchAll(/id="tidal-figures"/g)].length,1);
 A.match(shell,/id="enemy"[\s\S]*?id="tidal-figures"/);
 A.match(css,/body\.atv-practice #hud #enemy[^{}]*\{display:none\}/);
 A.match(css,/body\.atv-practice\[data-active-map\] #goal > #tidal-figures\{[^}]*grid-row:4;[^}]*max-width:min\(24vw,26em\)[^}]*overflow-wrap:anywhere/);
 A.match(css,/@media\(max-width:900px\)\{\s*body\.atv-practice\[data-active-map\] #goal > #tidal-figures\{max-width:min\(60vw,26em\)\}/);
 A.match(css,/body\.atv-practice\[data-active-map\] #hud:not\(\[hidden\]\)\{[^}]*grid-template-rows:max-content max-content/);
 A.match(css,/body\.atv-practice\[data-active-map\] #goal\{[^}]*position:static;grid-area:1 \/ 1/);
 A.match(css,/body\.atv-practice\[data-active-map\] #quiet\{[^}]*position:static;grid-area:2 \/ 1;[^}]*transform:none/);
 A.match(main,/function showScenario\(\)\{[\s\S]*?placeScenarioFigures\(document,!!liveMap\.definition\.practiceMode\);/);
 A.match(main,/function stopScenario\(\)\{[\s\S]*?liveMap=null;placeScenarioFigures\(document,false\);/);
});
