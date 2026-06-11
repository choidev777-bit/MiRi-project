import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

/**
 * MIRI Button — 화면에서 가장 중요한 단일 액션. 화면당 primary 1개.
 * 고객 플로우는 danger 버튼을 쓰지 않는다 — 신호 경로는 primary/secondary의
 * "상담으로 확인"으로 흐른다. (DS core/Button 계약: variant primary/strong/
 * secondary/ghost/dashboard · size lg 52/md 40/sm 32 · fullWidth · loading · icon)
 */
const buttonVariants = cva(
  "miri-focusable inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap font-semibold tracking-[-0.01em] cursor-pointer transition-[background,filter,transform] duration-150 active:scale-[0.985] disabled:pointer-events-none disabled:opacity-45 aria-busy:pointer-events-none [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary:
          "bg-miri-primary text-miri-on-dark border border-transparent hover:brightness-95",
        strong:
          "bg-miri-primary-strong text-miri-on-dark border border-transparent hover:brightness-95",
        secondary:
          "bg-miri-surface text-miri-ink border border-miri-hairline-strong hover:bg-miri-surface-cool",
        ghost:
          "bg-transparent text-miri-primary-action border border-transparent hover:bg-miri-surface-cool",
        dashboard:
          "bg-miri-primary-strong text-miri-on-dark border border-transparent hover:brightness-95",
      },
      size: {
        /** 모바일 CTA 52px */
        lg: "h-[var(--layout-cta-height)] px-5 rounded-lg text-base",
        /** 데스크톱 40px */
        md: "h-[var(--layout-btn-desktop)] px-4 rounded-md text-sm",
        sm: "h-8 px-3 rounded-sm text-[13px]",
      },
      fullWidth: {
        true: "w-full",
        false: "",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "lg",
      fullWidth: false,
    },
  }
)

export interface ButtonProps
  extends React.ComponentProps<"button">,
    VariantProps<typeof buttonVariants> {
  /** 스피너 표시 + aria-busy + 클릭 차단. @default false */
  loading?: boolean
  iconLeft?: React.ReactNode
  iconRight?: React.ReactNode
}

function Button({
  className,
  variant = "primary",
  size = "lg",
  fullWidth = false,
  loading = false,
  disabled = false,
  iconLeft = null,
  iconRight = null,
  onClick,
  children,
  type = "button",
  ...props
}: ButtonProps) {
  const inactive = disabled || loading

  return (
    <button
      data-slot="button"
      data-variant={variant}
      data-size={size}
      type={type}
      className={cn(buttonVariants({ variant, size, fullWidth, className }))}
      disabled={disabled}
      aria-busy={loading || undefined}
      aria-disabled={inactive || undefined}
      onClick={inactive ? undefined : onClick}
      style={loading ? { cursor: "progress" } : undefined}
      {...props}
    >
      {loading && <span className="miri-spin" aria-hidden="true" />}
      {!loading && iconLeft}
      {children}
      {!loading && iconRight}
    </button>
  )
}

export { Button, buttonVariants }
