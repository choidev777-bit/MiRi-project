import * as React from 'react';

/**
 * Filter/search field for staff lists & tables. Leading search glyph, a clear
 * (✕) button when filled, Enter to submit, Esc to clear. Keyboard-complete.
 */
export interface SearchInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'size' | 'onSubmit'> {
  value?: string;
  onChange?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  /** Called on Enter with the current value. */
  onSubmit?: (value?: string) => void;
  /** Called by the clear button and on Esc. */
  onClear?: () => void;
  placeholder?: string;
  disabled?: boolean;
  /** @default "md" (40px); "sm" = 34px */
  size?: 'sm' | 'md';
  id?: string;
  style?: React.CSSProperties;
}

export function SearchInput(props: SearchInputProps): JSX.Element;
