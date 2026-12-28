import {gateLimits,gateSetup} from './course.js'

const key=route=>'crazy-skiing:gate-settings:'+route.id
const saved=new Map()
export function readSetup(route){
  if(saved.has(route.id))return saved.get(route.id)
  let options
  try{options=JSON.parse(localStorage.getItem(key(route)))}catch{}
  const setup=gateSetup(route,options)
  saved.set(route.id,setup)
  return setup
}

export function gateControls(current,apply){
  const $=id=>document.getElementById(id)
  const panel=$('gatePanel')
  const target=$('flagTarget')
  let draft

  function showWidths(){
    const value=draft.widths[target.value]??draft.width
    $('widthSlider').value=$('width').value=value
    $('gateHint').textContent=target.value?
      'Set this gate to '+draft.width+' m to use the default.':'Each layout has its own best time.'
  }
  function preview(rebuild=true){
    const route=current().route
    const {first,count,spacing,widths}=gateSetup(route,draft)
    $('configuration').textContent=route.name+'  ·  '+count+' gates  ·  First at '+first+'\u00a0m'
    const selected=target.value
    if(rebuild){
      const options=[new Option('All gates','')]
      for(let i=1;i<=count;i++){
        const key=i===count?'finish':String(i)
        const label=i===count?'Finish':'Gate '+i
        const option=new Option(label+' · '+(first+(i-1)*spacing)+' m',key)
        option.dataset.label=option.textContent
        options.push(option)
      }
      target.replaceChildren(...options)
      target.value=selected
      if(target.selectedIndex<0)target.selectedIndex=0
    }
    // Native select controls stay usable on touch screens, even on a long
    // course. Keep the current option selected while its width is dragged.
    const custom=Object.keys(widths).length
    const summary=custom?'Default · '+custom+' custom':'All gates'
    if(target.options[0].textContent!==summary)target.options[0].textContent=summary
    for(let i=1;i<target.length;i++){
      const option=target.options[i]
      const w=widths[option.value]
      const label=option.dataset.label+(w?' / '+w+' m':'')
      if(label!==option.textContent)option.textContent=label
    }
    if(rebuild)showWidths()
  }
  function fill(setup){
    draft={spacing:setup.spacing,width:setup.width,widths:{...setup.widths}}
    $('spacing').value=$('spacingSlider').value=setup.spacing
    target.value=''
    preview()
  }
  target.onchange=showWidths
  function edit(id,value){
    if(id==='spacing'){
      draft.spacing=value
      preview()
      return
    }
    if(target.value){
      if(value===draft.width)delete draft.widths[target.value]
      else draft.widths[target.value]=value
    }else{
      draft.width=value
      // Keep overrides as the slider passes through their values. Equal
      // widths are folded into the default only when Apply commits the draft.
    }
    preview(false)
  }
  for(const [id,[low,high]] of Object.entries(gateLimits)){
    const input=$(id),slider=$(id+'Slider')
    for(const element of [input,slider]){
      element.min=low; element.max=high
      element.title=low+'–'+high+' m'
    }
    const hint=document.createElement('small')
    hint.textContent=low+'–'+high+' m'
    input.labels[0].append(hint)
    input.oninput=()=>{
      if(input.validity.valid){slider.value=input.value;edit(id,input.valueAsNumber)}
    }
    input.onfocus=()=>input.select()
    slider.oninput=()=>{input.value=slider.value;edit(id,slider.valueAsNumber)}
  }
  $('gateSetup').onclick=()=>{fill(current().setup);panel.showModal()}
  $('closeGates').onclick=()=>panel.close()
  $('defaults').onclick=()=>fill(gateSetup(current().route))
  $('adjustGates').onsubmit=e=>{
    e.preventDefault()
    const {route}=current()
    const setup=gateSetup(route,draft)
    saved.set(route.id,setup)
    const {spacing,width,widths}=setup
    try{localStorage.setItem(key(route),JSON.stringify({spacing,width,widths}))}catch{}
    panel.close()
    apply()
  }
  return panel
}
