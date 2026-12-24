import * as T from 'three'
import {gull} from './model'
import {pools,specimen} from './catch'
import {audio} from './sound'
import {remember} from './travel'

// Very rarely an arctic tern with a red streak down its left cheek labours past with a sea
// urchin in its feet. It always crosses from right to left, so the streak faces the player.
const checkEvery=60,chance=.01
export function urchinTern(scene:T.Scene){
  const tern=gull(98,false,true)
  tern.root.visible=false
  tern.root.rotation.order='YXZ'
  scene.add(tern.root)
  // The catch model is flat; three of them crossed read as a spiny ball from any side.
  const urchin=new T.Group()
  for(let k=0;k<3;k++){
    const slice=specimen(pools.flat().find(e=>e[1]==='urchin')!)
    slice.rotation.y=k*Math.PI/3
    urchin.add(slice)
  }
  urchin.scale.setScalar(.62)
  urchin.position.set(0,-.53,-.1)
  tern.root.add(urchin)
  let next=checkEvery,last=0,forced=false,noted=false
  return Object.assign((t:number,blocked:boolean)=>{
    const dt=Math.min(t-last,.1),b=tern.root
    last=t
    if(!b.visible){
      let go=forced&&!blocked
      if(t>next){
        next=t+checkEvery
        go||=!blocked&&(scene.userData.daylight??0)>.3&&(scene.userData.rain??0)<.2&&Math.random()<chance
      }
      if(!go)return
      forced=noted=false
      b.visible=true
      b.position.set(17,4.3,-8)
    }
    // Quick at the edges, slower where it can be seen.
    b.position.x-=dt*(1.7+.28*Math.abs(b.position.x))
    if(b.position.x<-17){b.visible=false;return}
    // The load drags it down between bursts of flapping.
    b.position.y=4.3+.22*Math.sin(t*1.9)+.05*Math.sin(t*9)
    b.rotation.set(-.1-.08*Math.cos(t*1.9),-Math.PI/2,.05*Math.sin(t*2.3))
    urchin.rotation.set(.14*Math.sin(t*3.1),0,.1*Math.sin(t*2.6))
    tern.head.rotation.set(.12+.06*Math.sin(t*2.2),0,0)
    tern.flap(t*1.5,1,0,false,0,0,0,0,1)
    if(!noted&&b.position.x<1.2){
      noted=true
      audio('call')
      remember('극제비갈매기가 성게를 들고 날아갔다',.1,'rare')
    }
  },{
    // Test panel.
    cue:()=>{forced=true}
  })
}
