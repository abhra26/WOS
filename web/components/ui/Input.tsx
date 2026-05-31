"use client";
import { InputHTMLAttributes, TextareaHTMLAttributes, SelectHTMLAttributes, forwardRef } from "react";

const inputBase =
  "w-full bg-[var(--surface)] border border-[var(--border2)] rounded-lg px-3 text-[var(--text)] placeholder-[var(--text-3)] text-sm transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-[var(--accent)] focus:border-[var(--accent)] disabled:opacity-50 disabled:cursor-not-allowed";

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  mono?: boolean;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, mono, className = "", ...rest }, ref) => (
    <div className="flex flex-col gap-1">
      {label && (
        <label className="text-[10px] font-semibold uppercase tracking-widest text-[var(--text-3)]">
          {label}
        </label>
      )}
      <input
        ref={ref}
        className={`${inputBase} h-9 ${mono ? "font-mono text-xs" : ""} ${error ? "border-red-500 focus:ring-red-500" : ""} ${className}`}
        {...rest}
      />
      {error && <p className="text-red-400 text-xs">{error}</p>}
    </div>
  )
);
Input.displayName = "Input";

interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ label, error, className = "", ...rest }, ref) => (
    <div className="flex flex-col gap-1">
      {label && (
        <label className="text-[10px] font-semibold uppercase tracking-widest text-[var(--text-3)]">
          {label}
        </label>
      )}
      <textarea
        ref={ref}
        className={`${inputBase} py-2 resize-none ${error ? "border-red-500 focus:ring-red-500" : ""} ${className}`}
        {...rest}
      />
      {error && <p className="text-red-400 text-xs">{error}</p>}
    </div>
  )
);
Textarea.displayName = "Textarea";

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  ({ label, className = "", children, ...rest }, ref) => (
    <div className="flex flex-col gap-1">
      {label && (
        <label className="text-[10px] font-semibold uppercase tracking-widest text-[var(--text-3)]">
          {label}
        </label>
      )}
      <select
        ref={ref}
        className={`${inputBase} h-9 appearance-none cursor-pointer ${className}`}
        {...rest}
      >
        {children}
      </select>
    </div>
  )
);
Select.displayName = "Select";
