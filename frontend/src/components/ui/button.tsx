import { ButtonHTMLAttributes, forwardRef } from "react";
import { VjuButtonOrnament, VjuOrnamentTone } from "@/components/shared/VjuButtonOrnament";
import { cn } from "@/lib/utils";

const variants = {
  default:
    "border border-primary-on-dark/30 bg-primary text-primary-foreground ring-1 ring-inset ring-white/15 hover:bg-primary-hover shadow-sm shadow-primary/15",
  destructive:
    "border border-primary-on-dark/30 bg-destructive text-white ring-1 ring-inset ring-white/15 hover:bg-destructive/90 shadow-sm shadow-destructive/15",
  outline:
    "border border-primary/25 bg-background text-foreground ring-1 ring-inset ring-primary/10 hover:border-primary/45 hover:bg-accent/55 hover:text-primary shadow-sm",
  secondary:
    "border border-primary/15 bg-secondary text-secondary-foreground hover:bg-secondary/80",
  ghost: "hover:bg-muted text-foreground",
} as const;

const sizes = {
  xs: "h-7 px-2.5 text-xs",
  sm: "h-8 px-3 text-xs",
  default: "h-9 px-4",
  lg: "h-10 px-5",
  icon: "size-9",
  "icon-sm": "size-8",
} as const;

const VARIANT_ORNAMENT_TONE: Partial<Record<keyof typeof variants, VjuOrnamentTone>> = {
  default: "onPrimary",
  destructive: "onPrimary",
  outline: "onLight",
  secondary: "onLight",
};

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: keyof typeof variants;
  size?: keyof typeof sizes;
  ornament?: boolean;
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className, variant = "default", size = "default", ornament, children, ...props },
  ref,
) {
  const tone = VARIANT_ORNAMENT_TONE[variant];
  const showOrnament = ornament ?? Boolean(tone);
  const ornamentVariant = size === "icon" || size === "icon-sm" ? "circle" : "pill";

  return (
    <button
      ref={ref}
      className={cn(
        "group relative inline-flex shrink-0 items-center justify-center gap-2 overflow-hidden whitespace-nowrap rounded-lg text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 [&_svg]:shrink-0",
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    >
      {showOrnament && <VjuButtonOrnament variant={ornamentVariant} tone={tone ?? "onLight"} />}
      <span className="relative z-10 inline-flex items-center justify-center gap-2">{children}</span>
    </button>
  );
});
