'use client'

import { DISCLAIMER } from '@/lib/team'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/registry/new-york-v4/ui/sheet'

const FAQ = [
  { q: '怎么进入组队大厅？', a: '先到「我的标签」填写学校（必填），年级、专业等选填。未填写院校信息的用户不能使用组队大厅。' },
  { q: '怎么发布组队邀请？', a: '在「邀请卡片」页按模板填写：找什么搭子、期望地点和时间、对搭子的要求。' },
  { q: '一键匹配是怎么排序的？', a: '系统根据你打的标签计算匹配度，兴趣越接近排得越靠前，往下匹配度逐渐降低。' },
  { q: '邀请里可以留微信号吗？', a: '不可以。邀请里不能留微信号、QQ、手机号和二维码，联系方式请在私信里再给。' },
  { q: '遇到发广告的怎么办？', a: '点击卡片上的「举报广告」，被举报发广告的用户会被立即封禁，其邀请全部下架。' },
  { q: '邀请的状态是什么意思？', a: '招募中：还有名额；已满员：已加入人数达到上限；已结束：发起人已关闭邀请。' },
]

export function HelpSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className='overflow-y-auto'>
        <SheetHeader>
          <SheetTitle>帮助</SheetTitle>
          <SheetDescription>常见问题与使用须知</SheetDescription>
        </SheetHeader>
        <div className='flex flex-col gap-5 px-4 pb-6 text-sm'>
          {FAQ.map((f) => (
            <div key={f.q} className='flex flex-col gap-1'>
              <h3 className='font-medium'>{f.q}</h3>
              <p className='text-muted-foreground'>{f.a}</p>
            </div>
          ))}
          <p className='rounded-lg border bg-muted/40 p-3 text-xs text-muted-foreground'>{DISCLAIMER}</p>
        </div>
      </SheetContent>
    </Sheet>
  )
}
