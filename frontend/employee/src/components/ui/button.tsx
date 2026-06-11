import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

/**
 * MIRI Button — 화면에서 가장 중요한 단일 액션. 화면당 primary 하나.
 * danger 버튼 없음 — 위험 경로는 primary/secondary("상담으로 확인")로.
 * DS 계약: variant primary/strong/secondary/ghost/dashboard,
 * size lg(52)/md(40)/sm(32), loading(.miri-spin + aria-busy), fullWidth,
 * iconLeft/iconRight. 색은 전부 --miri-* 토큰.
 */
const buttonVariants = cva(
  "miri-focusable inline-flex shrink-0 items-center justify-center gap-2 font-semibold tracking-[-0.01em] whitespace-nowrap border border-transparent transition-[background,filter,transform] duration-150 hover:brightness-95 active:scale-[0.985] disabled:pointer-events-none disabled:opacity-45 aria-busy:pointer-events-none [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary: "bg-miri-primary text-miri-on-dark",
        strong: "bg-miri-primary-strong text-miri-on-dark",
        secondary: "bg-miri-surface text-miri-ink border-miri-hairline-strong",
        ghost: "bg-transparent text-miri-primary-action hover:bg-miri-surface-cool hover:brightness-100",
        dashboard: "bg-miri-primary-strong text-miri-on-dark",
      },
      size: {
        lg: "h-[var(--layout-cta-height)] rounded-lg px-5 text-base",
        md: "h-[var(--layout-btn-desktop)] rounded-md px-4 text-sm",
        sm: "h-8 rounded-sm px-3 text-[13px]",
      },
      fullWidth: {
        true: "w-full",
        false: "w-auto",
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
  children,
  type = "button",
  ...props
}: ButtonProps) {
  const inactive = disabled || loading

  return (
    <button
      type={type}
      data-slot="button"
      data-variant={variant}
      data-size={size}
      disabled={disabled}
      aria-busy={loading || undefined}
      aria-disabled={inactive || undefined}
      className={cn(
        buttonVariants({ variant, size, fullWidth }),
        loading && "cursor-progress",
        className
      )}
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
