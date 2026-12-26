"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "default" | "primary" | "cyan" | "ghost" | "outline" | "danger";
  size?: "xs" | "sm" | "md" | "icon";
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "default", size = "sm", ...props }, ref) => {
    const variants: Record<string, string> = {
      default:
        "bg-white/[0.06] text-slate-100 border border-white/[0.09] hover:bg-white/[0.11] hover:border-white/[0.16]",
      primary:
        "bg-[#4DA3FF] text-[#05080F] font-semibold border border-[#72B8FF]/60 hover:bg-[#66B0FF] shadow-glow",
      cyan:
        "bg-[#2DD4BF]/15 text-[#5EEAD4] border border-[#2DD4BF]/35 hover:bg-[#2DD4BF]/25 shadow-glow-cyan",
      ghost: "bg-transparent text-slate-300 border border-transparent hover:bg-white/[0.06] hover:text-white",
      outline: "bg-transparent text-slate-200 border border-white/[0.12] hover:bg-white/[0.06]",
      danger: "bg-red-500/15 text-red-300 border border-red-500/30 hover:bg-red-500/25",
    };
    const sizes: Record<string, string> = {
      xs: "h-7 px-2.5 text-[11px] rounded-md gap-1.5",
      sm: "h-8 px-3 text-xs rounded-lg gap-1.5",
      md: "h-9 px-4 text-sm rounded-lg gap-2",
      icon: "h-8 w-8 rounded-lg justify-center",
    };
    return (
      <button
        ref={ref}
        className={cn(
          "inline-flex items-center justify-center whitespace-nowrap transition-all duration-150 disabled:opacity-40 disabled:pointer-events-none select-none cursor-pointer",
          variants[variant],
          sizes[size],
          className
        )}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export function Badge({
  children,
  variant = "neutral",
  className,
}: {
  children: React.ReactNode;
  variant?: "neutral" | "blue" | "cyan" | "amber" | "green" | "red" | "purple";
  className?: string;
}) {
  const styles: Record<string, string> = {
    neutral: "bg-white/[0.06] text-slate-300 border-white/[0.08]",
    blue: "bg-[#4DA3FF]/15 text-[#7CC0FF] border-[#4DA3FF]/30",
    cyan: "bg-[#2DD4BF]/15 text-[#5EEAD4] border-[#2DD4BF]/30",
    amber: "bg-amber-500/15 text-amber-300 border-amber-500/30",
    green: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
    red: "bg-red-500/15 text-red-300 border-red-500/30",
    purple: "bg-violet-500/15 text-violet-300 border-violet-500/30",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider rounded-full border",
        styles[variant],
        className
      )}
    >
      {children}
    </span>
  );
}

export function Input({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        "w-full h-8 px-2.5 text-xs bg-white/[0.04] border border-white/[0.09] rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#4DA3FF]/60 focus:bg-white/[0.06] transition-colors",
        className
      )}
      {...props}
    />
  );
}

export function Select({ className, children, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        "w-full h-8 px-2.5 text-xs bg-[#121620] border border-white/[0.1] rounded-lg text-slate-100 focus:outline-none focus:border-[#4DA3FF]/60 transition-colors",
        className
      )}
      {...props}
    >
      {children}
    </select>
  );
}

export function Switch({
  checked,
  onCheckedChange,
  label,
}: {
  checked: boolean;
  onCheckedChange: (val: boolean) => void;
  label?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onCheckedChange(!checked)}
      className="inline-flex items-center gap-2 cursor-pointer group"
    >
      <span
        className={cn(
          "relative inline-flex h-5 w-9 shrink-0 rounded-full border transition-colors duration-200",
          checked
            ? "bg-[#4DA3FF]/85 border-[#4DA3FF]"
            : "bg-white/[0.08] border-white/[0.12] group-hover:bg-white/[0.12]"
        )}
      >
        <span
          className={cn(
            "pointer-events-none inline-block h-3.5 w-3.5 rounded-full bg-white shadow transform transition-transform duration-200 mt-[2px]",
            checked ? "translate-x-[18px]" : "translate-x-[2px]"
          )}
        />
      </span>
      {label && <span className="text-xs text-slate-300">{label}</span>}
    </button>
  );
}

export function ProgressBar({
  value,
  color = "blue",
  className,
}: {
  value: number;
  color?: "blue" | "cyan" | "amber" | "green" | "red";
  className?: string;
}) {
  const clamped = Math.max(0, Math.min(100, value || 0));
  const bars: Record<string, string> = {
    blue: "from-[#4DA3FF] to-[#74C0FF]",
    cyan: "from-[#2DD4BF] to-[#5EEAD4]",
    amber: "from-amber-400 to-yellow-300",
    green: "from-emerald-400 to-teal-300",
    red: "from-red-500 to-rose-400",
  };
  return (
    <div className={cn("h-1.5 w-full rounded-full bg-white/[0.07] overflow-hidden", className)}>
      <div
        className={cn("h-full rounded-full bg-gradient-to-r transition-all duration-300", bars[color])}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}

export function Sparkline({ data, stroke = "#4DA3FF" }: { data: number[]; stroke?: string }) {
  const values = data.length >= 2 ? data : [0, 0];
  const width = 120;
  const height = 28;
  const max = Math.max(100, ...values);
  const points = values
    .map((v, idx) => {
      const x = (idx / Math.max(values.length - 1, 1)) * width;
      const y = height - (Math.max(0, Math.min(max, v)) / max) * (height - 4) - 2;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
  const area = `0,${height} ${points} ${width},${height}`;
  const gradId = `sp-${stroke.replace("#", "")}`;
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-7 overflow-visible">
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={stroke} stopOpacity="0.28" />
          <stop offset="100%" stopColor={stroke} stopOpacity="0.0" />
        </linearGradient>
      </defs>
      <polygon points={area} fill={`url(#${gradId})`} />
      <polyline points={points} fill="none" stroke={stroke} strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  );
}
