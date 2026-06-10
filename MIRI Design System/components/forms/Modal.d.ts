import * as React from 'react';

/**
 * Staff-console dialog (approval / review / edit). Bank-flat white card + soft
 * float shadow (no glass/blur); scrim dims context. Esc + scrim-click close,
 * focus enters on open, body scroll locks. role="dialog" + aria-modal.
 * Approval pattern: evidence + comment in the body, actions in `footer`.
 *
 * @startingPoint section="Forms" subtitle="Staff approval / review modal" viewport="640x520"
 */
export interface ModalProps {
  open: boolean;
  onClose?: () => void;
  title?: React.ReactNode;
  description?: React.ReactNode;
  children?: React.ReactNode;
  /** Footer actions (right-aligned), e.g. hold / approve buttons. */
  footer?: React.ReactNode;
  /** @default "md" (520px); sm=380, lg=720 */
  size?: 'sm' | 'md' | 'lg';
  /** Close when the scrim is clicked. @default true */
  closeOnScrim?: boolean;
  style?: React.CSSProperties;
}

export function Modal(props: ModalProps): JSX.Element | null;
