import * as React from "react";
import { cn } from "@/lib/utils";

export interface TextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  hasError?: boolean;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, hasError = false, ...props }, ref) => {
    return (
      <textarea
        ref={ref}
        className={cn(
          "flex min-h-[112px] w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm text-[#0b1526] placeholder:text-slate-400 transition-colors leading-relaxed",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d9488]/30 focus-visible:border-[#0d9488]",
          "disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500",
          hasError
            ? "border-red-400 focus-visible:ring-red-500/20 focus-visible:border-red-500"
            : "border-slate-200 hover:border-slate-300",
          className,
        )}
        {...props}
      />
    );
  },
);

Textarea.displayName = "Textarea";
