import * as React from 'react';

/**
 * Customer-app counterpart to the staff Modal — context-keeping mobile surface
 * that slides up from the bottom (신호 자세히 · 동의 범위 · 상담 신청 확인). Drag
 * handle to dismiss, scrim-tap + Esc close, focus-in, body scroll lock.
 * Bank-calm: white, soft top radius, quiet scrim. Staff uses Modal; customer
 * uses BottomSheet.
 *
 * @startingPoint section="Customer" subtitle="Customer mobile bottom sheet" viewport="420x560"
 */
export interface BottomSheetProps {
  open: boolean;
  onClose?: () => void;
  title?: React.ReactNode;
  description?: React.ReactNode;
  children?: React.ReactNode;
  /** Footer actions — one primary per sheet. */
  footer?: React.ReactNode;
  /** Close when the scrim is tapped. @default true */
  closeOnScrim?: boolean;
  style?: React.CSSProperties;
}

export function BottomSheet(props: BottomSheetProps): JSX.Element | null;
