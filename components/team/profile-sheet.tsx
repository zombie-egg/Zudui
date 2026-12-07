'use client'

import { toast } from 'sonner'

import { ProfileForm } from '@/components/team/profile-form'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/registry/new-york-v4/ui/sheet'

export function ProfileSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className='overflow-y-auto'>
        <SheetHeader>
          <SheetTitle>基础资料</SheetTitle>
          <SheetDescription>修改头像、昵称、学校和班级。个人标签可以在「我的」中编辑。</SheetDescription>
        </SheetHeader>
        {open && <div className='px-4 pb-5'><ProfileForm mode='basicEdit' onSaved={() => {
          toast.success('个人资料已保存')
          onOpenChange(false)
        }} /></div>}
      </SheetContent>
    </Sheet>
  )
}
