import * as React from 'react';

/**
 * Multi-line input for staff notes & approval comments (the CommentBox
 * pattern). Optional live character count (turns risk-toned near the limit).
 * States: default · focus · invalid · disabled.
 */
export interface TextareaProps extends Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, 'rows'> {
  value?: string;
  onChange?: (e: React.ChangeEvent<HTMLTextAreaElement>) => void;
  placeholder?: string;
  rows?: number;
  maxLength?: number;
  /** Force the counter even without maxLength. */
  showCount?: boolean;
  disabled?: boolean;
  invalid?: boolean;
  id?: string;
  style?: React.CSSProperties;
}

export function Textarea(props: TextareaProps): JSX.Element;
