import * as React from 'react';

/**
 * MIRI primary action button. One primary per screen; customer risk flows
 * use primary/secondary ("상담으로 확인"), never a danger button.
 *
 * States: default, hover, pressed, focus-visible (keyboard ring), disabled,
 * loading (spinner + aria-busy, non-interactive).
 *
 * @startingPoint section="Core" subtitle="Primary / secondary / dashboard button" viewport="700x200"
 */
export interface ButtonProps {
  children: React.ReactNode;
  /** Visual style. @default "primary" */
  variant?: 'primary' | 'strong' | 'secondary' | 'ghost' | 'dashboard';
  /** Height preset. lg=52 (mobile CTA), md=40 (desktop), sm=32. @default "lg" */
  size?: 'lg' | 'md' | 'sm';
  fullWidth?: boolean;
  disabled?: boolean;
  /** Shows a spinner, sets aria-busy, and blocks clicks. @default false */
  loading?: boolean;
  iconLeft?: React.ReactNode;
  iconRight?: React.ReactNode;
  onClick?: () => void;
  style?: React.CSSProperties;
}

export function Button(props: ButtonProps): JSX.Element;
