import { forwardRef, useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { ChevronDown } from "lucide-react";

interface FieldShellProps {
  label: string;
  hint?: string;
  error?: string;
  required?: boolean;
  htmlFor: string;
  children: ReactNode;
  className?: string;
}

/** 라벨·도움말·오류를 일정한 간격으로 배치하는 입력 필드 틀 */
export function FieldShell({ label, hint, error, required, htmlFor, children, className }: FieldShellProps) {
  return (
    <div className={["field", error && "field--error", className].filter(Boolean).join(" ")}>
      <label className="field__label" htmlFor={htmlFor}>
        {label}
        {required && <span className="field__req" aria-hidden>*</span>}
      </label>
      {children}
      {error ? (
        <p className="field__error" role="alert">{error}</p>
      ) : hint ? (
        <p className="field__hint">{hint}</p>
      ) : null}
    </div>
  );
}

type Common = { label: string; hint?: string; error?: string; className?: string };

interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "className">, Common {
  leading?: ReactNode;
  trailing?: ReactNode;
}

export const TextField = forwardRef<HTMLInputElement, TextFieldProps>(function TextField(
  { label, hint, error, className, leading, trailing, id, required, ...rest },
  ref,
) {
  const autoId = useId();
  const inputId = id ?? autoId;
  return (
    <FieldShell label={label} hint={hint} error={error} required={required} htmlFor={inputId} className={className}>
      <div className="input">
        {leading && <span className="input__adorn">{leading}</span>}
        <input ref={ref} id={inputId} required={required} aria-invalid={!!error || undefined} {...rest} />
        {trailing && <span className="input__adorn input__adorn--end">{trailing}</span>}
      </div>
    </FieldShell>
  );
});

interface TextAreaFieldProps extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "className">, Common {}

export const TextAreaField = forwardRef<HTMLTextAreaElement, TextAreaFieldProps>(function TextAreaField(
  { label, hint, error, className, id, required, maxLength, value, ...rest },
  ref,
) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const length = typeof value === "string" ? value.length : 0;
  return (
    <FieldShell label={label} hint={hint} error={error} required={required} htmlFor={inputId} className={className}>
      <div className="textarea">
        <textarea ref={ref} id={inputId} required={required} maxLength={maxLength} value={value} aria-invalid={!!error || undefined} {...rest} />
        {maxLength && (
          <span className="textarea__count">
            {length.toLocaleString()} / {maxLength.toLocaleString()}
          </span>
        )}
      </div>
    </FieldShell>
  );
});

interface SelectFieldProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, "className">, Common {
  options: { value: string; label: string }[];
  placeholder?: string;
}

export const SelectField = forwardRef<HTMLSelectElement, SelectFieldProps>(function SelectField(
  { label, hint, error, className, id, required, options, placeholder, ...rest },
  ref,
) {
  const autoId = useId();
  const inputId = id ?? autoId;
  return (
    <FieldShell label={label} hint={hint} error={error} required={required} htmlFor={inputId} className={className}>
      <div className="select">
        <select ref={ref} id={inputId} required={required} aria-invalid={!!error || undefined} {...rest}>
          {placeholder && (
            <option value="" disabled>
              {placeholder}
            </option>
          )}
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <ChevronDown size={16} className="select__chevron" aria-hidden />
      </div>
    </FieldShell>
  );
});
