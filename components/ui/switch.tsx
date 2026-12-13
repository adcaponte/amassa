"use client"

import * as React from "react"
import { Switch as SwitchPrimitive } from "radix-ui"

import { cn } from "@/lib/utils"

// Interruptor (Radix). 13/12/2026: o modelo do shadcn pintava por `data-checked`/`data-unchecked` e com
// `bg-primary`/`bg-input`/`bg-background` — o Radix marca `data-state="checked|unchecked"` e o tema da
// plataforma não tem essas cores, então a trilha ficava invisível e só a bolinha aparecia (o Theo viu no
// "Mostrar no site" do Portfólio). Agora: ligado = trilha verde (sucesso), bolinha à direita; desligado =
// trilha cinza (borda-forte), bolinha à esquerda. O `after:` amplia a área de toque.
function Switch({
  className,
  ...props
}: React.ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn(
        "peer group/switch relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border border-transparent transition-colors outline-none after:absolute after:-inset-x-2 after:-inset-y-2 focus-visible:ring-3 focus-visible:ring-acento/40 data-[state=checked]:bg-sucesso data-[state=unchecked]:bg-borda-forte data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50",
        className
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        className="pointer-events-none block size-6 rounded-full bg-superficie shadow-sm ring-0 transition-transform data-[state=checked]:translate-x-[calc(100%-2px)] data-[state=unchecked]:translate-x-0.5"
      />
    </SwitchPrimitive.Root>
  )
}

export { Switch }
