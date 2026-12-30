"use client"

import { useEffect, useState } from "react"
import { Moon, Sun } from "lucide-react"
import { Button } from "@/components/ui/button"
import { getThemeMode, saveThemeMode } from "@/lib/storage"
import type { ThemeMode } from "@/types/game"

function applyThemeToDom(mode: ThemeMode) {
  if (typeof document === "undefined") return
  const root = document.documentElement
  if (mode === "dark") {
    root.classList.add("dark")
  } else {
    root.classList.remove("dark")
  }
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) {
    meta.setAttribute("content", mode === "dark" ? "#0e1117" : "#f7f8fb")
  }
}

export function ThemeToggle() {
  const [mode, setMode] = useState<ThemeMode>("light")

  useEffect(() => {
    const initial = getThemeMode()
    setMode(initial)
    applyThemeToDom(initial)
  }, [])

  const handleToggle = () => {
    const next: ThemeMode = mode === "dark" ? "light" : "dark"
    setMode(next)
    saveThemeMode(next)
    applyThemeToDom(next)
  }

  return (
    <Button
      id="theme-toggle-btn"
      type="button"
      variant="ghost"
      size="icon"
      onClick={handleToggle}
      aria-label={mode === "dark" ? "Switch to light mode" : "Switch to dark mode"}
      title={mode === "dark" ? "Switch to light mode" : "Switch to dark mode"}
      className="size-10 rounded-xl"
    >
      {mode === "dark" ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
    </Button>
  )
}
