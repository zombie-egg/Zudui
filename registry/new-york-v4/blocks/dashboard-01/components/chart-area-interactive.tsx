"use client"

import * as React from "react"
import { Area, AreaChart, CartesianGrid, XAxis } from "recharts"

import { useIsMobile } from "@/registry/new-york-v4/hooks/use-mobile"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/registry/new-york-v4/ui/card"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/registry/new-york-v4/ui/chart"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/registry/new-york-v4/ui/select"
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@/registry/new-york-v4/ui/toggle-group"

export const description = "An interactive area chart"

const chartData = [
  { date: "2026-09-03", desktop: 38, mobile: 19 },
  { date: "2026-09-04", desktop: 60, mobile: 31 },
  { date: "2026-09-05", desktop: 58, mobile: 31 },
  { date: "2026-09-06", desktop: 71, mobile: 39 },
  { date: "2026-09-07", desktop: 55, mobile: 30 },
  { date: "2026-09-08", desktop: 53, mobile: 30 },
  { date: "2026-09-09", desktop: 62, mobile: 35 },
  { date: "2026-09-10", desktop: 59, mobile: 34 },
  { date: "2026-09-11", desktop: 69, mobile: 40 },
  { date: "2026-09-12", desktop: 78, mobile: 46 },
  { date: "2026-09-13", desktop: 72, mobile: 43 },
  { date: "2026-09-14", desktop: 53, mobile: 31 },
  { date: "2026-09-15", desktop: 58, mobile: 34 },
  { date: "2026-09-16", desktop: 52, mobile: 31 },
  { date: "2026-09-17", desktop: 57, mobile: 33 },
  { date: "2026-09-18", desktop: 64, mobile: 37 },
  { date: "2026-09-19", desktop: 55, mobile: 31 },
  { date: "2026-09-20", desktop: 61, mobile: 34 },
  { date: "2026-09-21", desktop: 43, mobile: 24 },
  { date: "2026-09-22", desktop: 37, mobile: 20 },
  { date: "2026-09-23", desktop: 42, mobile: 22 },
  { date: "2026-09-24", desktop: 37, mobile: 19 },
  { date: "2026-09-25", desktop: 40, mobile: 20 },
  { date: "2026-09-26", desktop: 48, mobile: 24 },
  { date: "2026-09-27", desktop: 44, mobile: 21 },
  { date: "2026-09-28", desktop: 43, mobile: 20 },
  { date: "2026-09-29", desktop: 40, mobile: 19 },
  { date: "2026-09-30", desktop: 38, mobile: 17 },
  { date: "2026-10-01", desktop: 47, mobile: 21 },
  { date: "2026-10-02", desktop: 58, mobile: 26 },
  { date: "2026-10-03", desktop: 56, mobile: 25 },
  { date: "2026-10-04", desktop: 69, mobile: 30 },
  { date: "2026-10-05", desktop: 54, mobile: 23 },
  { date: "2026-10-06", desktop: 53, mobile: 23 },
  { date: "2026-10-07", desktop: 63, mobile: 27 },
  { date: "2026-10-08", desktop: 62, mobile: 27 },
  { date: "2026-10-09", desktop: 89, mobile: 39 },
  { date: "2026-10-10", desktop: 86, mobile: 38 },
  { date: "2026-10-11", desktop: 83, mobile: 38 },
  { date: "2026-10-12", desktop: 74, mobile: 34 },
  { date: "2026-10-13", desktop: 70, mobile: 33 },
  { date: "2026-10-14", desktop: 66, mobile: 32 },
  { date: "2026-10-15", desktop: 72, mobile: 35 },
  { date: "2026-10-16", desktop: 84, mobile: 42 },
  { date: "2026-10-17", desktop: 76, mobile: 39 },
  { date: "2026-10-18", desktop: 83, mobile: 44 },
  { date: "2026-10-19", desktop: 60, mobile: 32 },
  { date: "2026-10-20", desktop: 64, mobile: 35 },
  { date: "2026-10-21", desktop: 58, mobile: 32 },
  { date: "2026-10-22", desktop: 52, mobile: 29 },
  { date: "2026-10-23", desktop: 71, mobile: 41 },
  { date: "2026-10-24", desktop: 63, mobile: 37 },
  { date: "2026-10-25", desktop: 57, mobile: 33 },
  { date: "2026-10-26", desktop: 51, mobile: 30 },
  { date: "2026-10-27", desktop: 47, mobile: 28 },
  { date: "2026-10-28", desktop: 43, mobile: 25 },
  { date: "2026-10-29", desktop: 50, mobile: 29 },
  { date: "2026-10-30", desktop: 60, mobile: 35 },
  { date: "2026-10-31", desktop: 70, mobile: 41 },
  { date: "2026-11-01", desktop: 68, mobile: 39 },
  { date: "2026-11-02", desktop: 53, mobile: 30 },
  { date: "2026-11-03", desktop: 63, mobile: 36 },
  { date: "2026-11-04", desktop: 62, mobile: 34 },
  { date: "2026-11-05", desktop: 61, mobile: 33 },
  { date: "2026-11-06", desktop: 89, mobile: 48 },
  { date: "2026-11-07", desktop: 88, mobile: 46 },
  { date: "2026-11-08", desktop: 86, mobile: 44 },
  { date: "2026-11-09", desktop: 78, mobile: 39 },
  { date: "2026-11-10", desktop: 76, mobile: 37 },
  { date: "2026-11-11", desktop: 85, mobile: 41 },
  { date: "2026-11-12", desktop: 82, mobile: 39 },
  { date: "2026-11-13", desktop: 98, mobile: 45 },
  { date: "2026-11-14", desktop: 107, mobile: 49 },
  { date: "2026-11-15", desktop: 101, mobile: 45 },
  { date: "2026-11-16", desktop: 75, mobile: 33 },
  { date: "2026-11-17", desktop: 81, mobile: 35 },
  { date: "2026-11-18", desktop: 75, mobile: 33 },
  { date: "2026-11-19", desktop: 69, mobile: 30 },
  { date: "2026-11-20", desktop: 92, mobile: 40 },
  { date: "2026-11-21", desktop: 84, mobile: 37 },
  { date: "2026-11-22", desktop: 89, mobile: 39 },
  { date: "2026-11-23", desktop: 65, mobile: 29 },
  { date: "2026-11-24", desktop: 59, mobile: 27 },
  { date: "2026-11-25", desktop: 65, mobile: 30 },
  { date: "2026-11-26", desktop: 59, mobile: 28 },
  { date: "2026-11-27", desktop: 69, mobile: 33 },
  { date: "2026-11-28", desktop: 77, mobile: 38 },
  { date: "2026-11-29", desktop: 73, mobile: 37 },
  { date: "2026-11-30", desktop: 55, mobile: 28 },
  { date: "2026-12-01", desktop: 64, mobile: 34 },
]

const chartConfig = {
  visitors: {
    label: "数量",
  },
  desktop: {
    label: "邀请数",
    color: "oklch(0.45 0.06 165)",
  },
  mobile: {
    label: "匹配数",
    color: "oklch(0.45 0.06 165)",
  },
} satisfies ChartConfig

export function ChartAreaInteractive() {
  const isMobile = useIsMobile()
  const [timeRange, setTimeRange] = React.useState("90d")

  React.useEffect(() => {
    if (isMobile) {
      setTimeRange("7d")
    }
  }, [isMobile])

  const filteredData = chartData.filter((item) => {
    const date = new Date(item.date)
    const referenceDate = new Date("2026-12-01")
    let daysToSubtract = 90
    if (timeRange === "30d") {
      daysToSubtract = 30
    } else if (timeRange === "7d") {
      daysToSubtract = 7
    }
    const startDate = new Date(referenceDate)
    startDate.setDate(startDate.getDate() - daysToSubtract)
    return date >= startDate
  })

  return (
    <Card className="@container/card">
      <CardHeader>
        <CardTitle>邀请趋势</CardTitle>
        <CardDescription>
          <span className="hidden @[540px]/card:block">
            近 3 个月的邀请总量
          </span>
          <span className="@[540px]/card:hidden">近 3 个月</span>
        </CardDescription>
        <CardAction>
          <ToggleGroup
            type="single"
            value={timeRange}
            onValueChange={setTimeRange}
            variant="outline"
            className="hidden *:data-[slot=toggle-group-item]:px-4! @[767px]/card:flex"
          >
            <ToggleGroupItem value="90d">近 3 个月</ToggleGroupItem>
            <ToggleGroupItem value="30d">近 30 天</ToggleGroupItem>
            <ToggleGroupItem value="7d">近 7 天</ToggleGroupItem>
          </ToggleGroup>
          <Select value={timeRange} onValueChange={setTimeRange}>
            <SelectTrigger
              className="flex w-40 **:data-[slot=select-value]:block **:data-[slot=select-value]:truncate @[767px]/card:hidden"
              size="sm"
              aria-label="Select a value"
            >
              <SelectValue placeholder="近 3 个月" />
            </SelectTrigger>
            <SelectContent className="rounded-xl">
              <SelectItem value="90d" className="rounded-lg">
                近 3 个月
              </SelectItem>
              <SelectItem value="30d" className="rounded-lg">
                近 30 天
              </SelectItem>
              <SelectItem value="7d" className="rounded-lg">
                近 7 天
              </SelectItem>
            </SelectContent>
          </Select>
        </CardAction>
      </CardHeader>
      <CardContent className="px-2 pt-4 sm:px-6 sm:pt-6">
        <ChartContainer
          config={chartConfig}
          className="aspect-auto h-[250px] w-full"
        >
          <AreaChart data={filteredData}>
            <defs>
              <linearGradient id="fillDesktop" x1="0" y1="0" x2="0" y2="1">
                <stop
                  offset="5%"
                  stopColor="var(--color-desktop)"
                  stopOpacity={1.0}
                />
                <stop
                  offset="95%"
                  stopColor="var(--color-desktop)"
                  stopOpacity={0.1}
                />
              </linearGradient>
              <linearGradient id="fillMobile" x1="0" y1="0" x2="0" y2="1">
                <stop
                  offset="5%"
                  stopColor="var(--color-mobile)"
                  stopOpacity={0.8}
                />
                <stop
                  offset="95%"
                  stopColor="var(--color-mobile)"
                  stopOpacity={0.1}
                />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} />
            <XAxis
              dataKey="date"
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              minTickGap={32}
              tickFormatter={(value) => {
                const date = new Date(value)
                return date.toLocaleDateString("zh-CN", {
                  month: "short",
                  day: "numeric",
                })
              }}
            />
            <ChartTooltip
              cursor={false}
              content={
                <ChartTooltipContent
                  labelFormatter={(value) => {
                    return new Date(value).toLocaleDateString("zh-CN", {
                      month: "short",
                      day: "numeric",
                    })
                  }}
                  indicator="dot"
                />
              }
            />
            <Area
              dataKey="mobile"
              type="natural"
              fill="url(#fillMobile)"
              stroke="var(--color-mobile)"
              stackId="a"
            />
            <Area
              dataKey="desktop"
              type="natural"
              fill="url(#fillDesktop)"
              stroke="var(--color-desktop)"
              stackId="a"
            />
          </AreaChart>
        </ChartContainer>
      </CardContent>
    </Card>
  )
}
