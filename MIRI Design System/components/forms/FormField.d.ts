import * as React from 'react';

/**
 * Labelled wrapper for a staff-console input. Owns label (+ required mark),
 * hint, and the helper/error line, and auto-wires id / aria-invalid /
 * aria-describedby / disabled onto its single child input. Error pairs a dot
 * with text — never color alone.
 */
export interface FormFieldProps {
  label?: React.ReactNode;
  /** id to assign to the child input + label htmlFor. Auto-generated if omitted. */
  htmlFor?: string;
  required?: boolean;
  /** Right-aligned hint next to the label (e.g. "선택"). */
  hint?: React.ReactNode;
  /** Helper text shown when there is no error. */
  helper?: React.ReactNode;
  /** Error message — switches the field to the invalid tone (dot + text). */
  error?: React.ReactNode;
  disabled?: boolean;
  children: React.ReactNode;
  style?: React.CSSProperties;
}

export function FormField(props: FormFieldProps): JSX.Element;
