import * as React from 'react';

/**
 * Base staff-console text field — white surface, hairline, low radius, calm
 * focus ring (risk-toned when invalid). Wrap in FormField for label/error/aria.
 *
 * @startingPoint section="Forms" subtitle="Text input + label/helper/error states" viewport="420x120"
 */
export interface TextInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'size'> {
  value?: string;
  onChange?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  placeholder?: string;
  type?: string;
  disabled?: boolean;
  invalid?: boolean;
  /** Leading glyph (e.g. an inline SVG). */
  iconLeft?: React.ReactNode;
  /** Trailing slot (e.g. a unit label or button). */
  rightSlot?: React.ReactNode;
  /** @default "md" (40px); "sm" = 34px */
  size?: 'sm' | 'md';
  id?: string;
  style?: React.CSSProperties;
}

export function TextInput(props: TextInputProps): JSX.Element;
