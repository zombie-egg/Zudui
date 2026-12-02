import { IconTrendingDown, IconTrendingUp } from "@tabler/icons-react"

import { Badge } from "@/registry/new-york-v4/ui/badge"
import {
  Card,
  CardAction,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/registry/new-york-v4/ui/card"

const cards = [
  {
    label: "组队邀请总数",
    value: "1,086",
    delta: "+12.5%",
    up: true,
    title: "本月邀请持续增长",
    desc: "近 3 个月黎安校际发布的组队邀请",
  },
  {
    label: "已打标签用户",
    value: "842",
    delta: "-20%",
    up: false,
    title: "本周新增有所放缓",
    desc: "新生标签填写率待提升",
  },
  {
    label: "已匹配搭子",
    value: "2,913",
    delta: "+12.5%",
    up: true,
    title: "匹配活跃度稳定",
    desc: "互动超过预期",
  },
  {
    label: "匹配成功率",
    value: "57.3%",
    delta: "+4.5%",
    up: true,
    title: "整体稳步提升",
    desc: "达到增长预期",
  },
]

export function SectionCards() {
  return (
    <div className="grid grid-cols-1 gap-4 px-4 *:data-[slot=card]:bg-gradient-to-t *:data-[slot=card]:from-primary/5 *:data-[slot=card]:to-card *:data-[slot=card]:shadow-xs lg:px-6 @xl/main:grid-cols-2 @5xl/main:grid-cols-4 dark:*:data-[slot=card]:bg-card">
      {cards.map((c) => {
        const Trend = c.up ? IconTrendingUp : IconTrendingDown
        return (
          <Card key={c.label} className="@container/card">
            <CardHeader>
              <CardDescription>{c.label}</CardDescription>
              <CardTitle className="text-2xl font-semibold tabular-nums @[250px]/card:text-3xl">
                {c.value}
              </CardTitle>
              <CardAction>
                <Badge variant="outline">
                  <Trend />
                  {c.delta}
                </Badge>
              </CardAction>
            </CardHeader>
            <CardFooter className="flex-col items-start gap-1.5 text-sm">
              <div className="line-clamp-1 flex gap-2 font-medium">
                {c.title} <Trend className="size-4" />
              </div>
              <div className="text-muted-foreground">{c.desc}</div>
            </CardFooter>
          </Card>
        )
      })}
    </div>
  )
}
