'use client';
import { useEffect, useState } from 'react';

interface Props extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'min' | 'max' | 'type'> {
  value: number;
  min: number;
  max: number;
  decimal?: boolean;
  onCommit: (n: number) => void;
}

/** Number input that can be emptied while typing: the value is checked and applied on blur or Enter. */
export default function NumberField({ value, min, max, decimal, onCommit, ...rest }: Props) {
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);

  const commit = () => {
    const n = Number(text.replace(',', '.'));
    if (!text.trim() || !Number.isFinite(n)) return setText(String(value));
    const next = Math.min(max, Math.max(min, decimal ? n : Math.round(n)));
    setText(String(next));
    if (next !== value) onCommit(next);
  };

  return (
    <input
      {...rest}
      type="text"
      inputMode={decimal ? 'decimal' : 'numeric'}
      value={text}
      onFocus={(e) => e.target.select()}
      onChange={(e) => setText(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
    />
  );
}
