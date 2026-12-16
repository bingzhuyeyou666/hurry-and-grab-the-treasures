import {World,Body,Box,Vec3,Sphere} from 'cannon-es'
const H=1/120,gravity=9.81
const sizes=[[2,.68,3],[.36,.61,1.17],[1.23,.86,2.52],[1.43,.74,3.36],[1,.93,1.94],[.82,.51,1.95],[1.21,.62,2.05],[1.28,.57,2.08]]
export class RacePhysics{
 constructor(){
  const w=this.world=new World({gravity:new Vec3(0,-gravity,0)})
  w.defaultContactMaterial.friction=.005;w.defaultContactMaterial.restitution=.025
  w.solver.iterations=12
  w.addBody(new Body({mass:0,shape:new Box(new Vec3(10,.5,2700)),position:new Vec3(0,-.5,-2300),collisionFilterGroup:2,collisionFilterMask:1}))
  this.stops=new Map()
  this.contacts=0
 }
 obstacle(o){
  const b=new Body({mass:0,shape:new Box(new Vec3(.89,.9,.89)),position:new Vec3(o.x,o.x>10?.87:1.48,-o.d),collisionFilterGroup:4,collisionFilterMask:1,collisionResponse:false})
  this.world.addBody(b);this.stops.set(b,o)
 }
 bind(i,pos,d,speed){
  if(this.car)this.world.removeBody(this.car)
  const size=sizes[i],y=size[1];this.center=y
  this.car=new Body({mass:[2800,215,2020,2450,1820,330,760,1290][i],fixedRotation:true,shape:new Box(new Vec3(...size)),position:new Vec3(pos.x,pos.y+y,-d),velocity:new Vec3(0,0,-speed),collisionFilterGroup:1,collisionFilterMask:6,linearDamping:0})
  this.car.addEventListener('collide',e=>{
   if(e.body.collisionFilterGroup===2)this.contacts++
   const o=this.stops.get(e.body)
   if(o&&!o.dead&&!this.jumper){this.car.applyImpulse(new Vec3(0,this.car.mass*1.9,this.car.mass*10));this.hit=o}
  })
  this.world.addBody(this.car)
 }
 launch(from,to){
  // The jumper is simulated in the convoy frame. The chosen vehicle holds its lane.
  const t=this.duration=Math.max(1.16,Math.sqrt(2*Math.abs(to.y-from.y)/gravity)+.45)
  this.elapsed=0
  this.jumper=new Body({mass:68,linearDamping:0,shape:new Sphere(.18),collisionFilterGroup:8,collisionFilterMask:0,
   position:new Vec3(from.x,from.y,from.z),velocity:new Vec3((to.x-from.x)/t,(to.y-from.y)/t+gravity*(t+H)/2,(to.z-from.z)/t)})
  this.world.addBody(this.jumper)
 }
 endJump(){if(this.jumper)this.world.removeBody(this.jumper);this.jumper=null}
 step(dt,control){
  let b=this.car,p=b.position,v=b.velocity
  this.hit=null
  this.acc=(this.acc||0)+dt
  while(this.acc>=H){
   const {lateral,speed,water,fly,vertical,low,high,guide,time}=control
   const y=p.y-this.center
   let accel=0
   if(fly)accel=gravity+(vertical-v.y)*13
   if(water)accel=gravity+(-.69+.12*Math.sin(time*6)-y)*81-v.y*11
   let target=guide?-p.x*(y>38?1.25:3.9):lateral
   b.applyForce(new Vec3((target-v.x)*7*b.mass,accel*b.mass,(-speed-v.z)*2.6*b.mass))
   this.world.step(H)
   if(this.jumper)this.elapsed+=H
   if(p.x<low||p.x>high){p.x=Math.max(low,Math.min(high,p.x));v.x=0}
   if(fly&&(p.y<this.center+1.6||p.y>this.center+320)){
    p.y=Math.max(this.center+1.6,Math.min(this.center+320,p.y));v.y=0
   }
   this.acc-=H
  }
  return {x:p.x,y:p.y-this.center,d:-p.z,speed:-v.z,vx:v.x}
 }
}
