"use client"

import * as React from "react"
import { Check, ChevronDown, Loader2, Search, Users, X } from "lucide-react"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"

export type AuthorOption = {
  id: string
  name: string
}

/**
 * Admin-only multi-select for filtering feedback by author. Selecting multiple
 * people matches feedback authored by ANY of them (OR). Selections are applied
 * immediately via onChange so the surrounding list re-queries.
 */
export function AuthorFilter({
  options,
  selectedIds,
  onChange,
  isPending,
}: {
  options: AuthorOption[]
  selectedIds: string[]
  onChange: (ids: string[]) => void
  isPending?: boolean
}) {
  const [open, setOpen] = React.useState(false)
  const [search, setSearch] = React.useState("")

  const selectedSet = React.useMemo(() => new Set(selectedIds), [selectedIds])

  const filtered = React.useMemo(() => {
    const query = search.trim().toLowerCase()
    if (!query) return options
    return options.filter((option) => option.name.toLowerCase().includes(query))
  }, [options, search])

  const triggerLabel = React.useMemo(() => {
    if (selectedIds.length === 0) return "All people"
    if (selectedIds.length === 1) {
      const match = options.find((option) => option.id === selectedIds[0])
      return match?.name ?? "1 person"
    }
    return `${selectedIds.length} people`
  }, [options, selectedIds])

  function toggle(id: string) {
    if (selectedSet.has(id)) {
      onChange(selectedIds.filter((value) => value !== id))
    } else {
      onChange([...selectedIds, id])
    }
  }

  function handleOpenChange(next: boolean) {
    setOpen(next)
    if (!next) setSearch("")
  }

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="gap-2"
          disabled={isPending}
          aria-label="Filter by author"
        >
          {isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Users className="h-4 w-4" />
          )}
          {triggerLabel}
          <ChevronDown className="h-3.5 w-3.5 opacity-60" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-64 p-0">
        <div className="border-b p-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search people…"
              className="h-8 pl-8 text-sm"
              autoFocus
            />
          </div>
        </div>

        {selectedIds.length > 0 ? (
          <div className="flex items-center justify-between border-b px-3 py-1.5 text-xs text-muted-foreground">
            <span>
              {selectedIds.length} selected
            </span>
            <button
              type="button"
              onClick={() => onChange([])}
              className="inline-flex items-center gap-1 rounded-sm font-medium text-foreground transition-colors hover:text-primary"
            >
              <X className="h-3 w-3" />
              Clear
            </button>
          </div>
        ) : null}

        <div className="max-h-64 overflow-y-auto p-1">
          {filtered.length === 0 ? (
            <p className="px-2 py-6 text-center text-sm text-muted-foreground">
              {options.length === 0 ? "No authors yet" : "No people found"}
            </p>
          ) : (
            filtered.map((option) => {
              const isSelected = selectedSet.has(option.id)
              return (
                <button
                  key={option.id}
                  type="button"
                  role="checkbox"
                  aria-checked={isSelected}
                  onClick={() => toggle(option.id)}
                  className={cn(
                    "flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-sm outline-hidden transition-colors",
                    "hover:bg-accent hover:text-accent-foreground focus-visible:bg-accent focus-visible:text-accent-foreground"
                  )}
                >
                  <span
                    className={cn(
                      "flex h-4 w-4 shrink-0 items-center justify-center rounded-sm border",
                      isSelected
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-input"
                    )}
                  >
                    {isSelected ? <Check className="h-3 w-3" /> : null}
                  </span>
                  <span className="truncate">{option.name}</span>
                </button>
              )
            })
          )}
        </div>
      </PopoverContent>
    </Popover>
  )
}
