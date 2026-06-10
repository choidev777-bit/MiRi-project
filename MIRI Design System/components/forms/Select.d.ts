import * as React from 'react';

/** Option for Select — or pass a plain string. */
export interface SelectOption { value: string; label: string; }

/**
 * Styled native <select> — full keyboard & screen-reader support, quiet
 * chevron, same focus/invalid/disabled treatment as TextInput.
 */
export interface SelectProps extends Omit<React.SelectHTMLAttributes<HTMLSelectElement>, 'size'> {
  value?: string;
  onChange?: (e: React.ChangeEvent<HTMLSelectElement>) => void;
  options?: Array<SelectOption | string>;
  /** Disabled first option shown when empty. */
  placeholder?: string;
  disabled?: boolean;
  invalid?: boolean;
  /** @default "md" (40px); "sm" = 34px */
  size?: 'sm' | 'md';
  id?: string;
  style?: React.CSSProperties;
}

export function Select(props: SelectProps): JSX.Element;
