import { useRef } from 'react'

// Capture on the original target so a short tap still activates its button.
export function usePlaceSwipe(change: (offset:number)=>void) {
  const origin=useRef<{id:number;x:number;y:number}|null>(null)
  const suppress=useRef(false)
  return {
    onPointerDown(e:React.PointerEvent) {
      if(!e.isPrimary || e.button!==0) return
      suppress.current=false
      origin.current={id:e.pointerId,x:e.clientX,y:e.clientY}
      ;(e.target as Element).setPointerCapture(e.pointerId)
    },
    onPointerUp(e:React.PointerEvent) {
      const p=origin.current
      if(!p || e.pointerId!==p.id) return
      origin.current=null
      const dx=e.clientX-p.x,dy=e.clientY-p.y
      if(Math.abs(dx)>44 && Math.abs(dx)>Math.abs(dy)*1.4){
        suppress.current=true
        change(dx<0?1:-1)
      }
    },
    onPointerCancel(){ origin.current=null },
    onClickCapture(e:React.MouseEvent) {
      if(suppress.current && e.detail!==0) {
        e.preventDefault()
        e.stopPropagation()
      }
      suppress.current=false
    },
  }
}
