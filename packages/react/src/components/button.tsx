import * as React from "react";
import { Slot } from "radix-ui";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "../lib/cn.js";
import { renderIcon, type IconProp, type IconSize } from "../lib/icon.js";
import { Spinner } from "./spinner.js";
import { recipeAttr } from "../lib/recipe.js";

/* Recipes (Character): solid is Seed's own. tactile raises the button on a lip in a darker step of its own color,
   with a light top edge; pressing sinks it by the lip's height. With reduced motion a press dims instead of moving.
   Ghost and link buttons stay flat. The lip and its colors are tokens (lip-height, button-*-lip, shadow-lip-*).
   Layout: a tactile button takes the lip's height below it (margin-bottom: var(--lip-height)), so the lip never
   covers what comes next. While pressed, a ::before fills the lip's height above the sunk button, so a press that
   started on its top edge stays on it. A disabled or loading (aria-disabled) button doesn't sink. A secondary button
   keeps its border-primary edge; its lip (button-secondary-lip) is lighter than the page in Dark. */
export type ButtonRecipe = "solid" | "tactile";
// Written out in full: Tailwind finds classes by reading the source, so they can't be put together at run time.
const TACTILE_PRESS = "button-tactile:mb-(--lip-height) button-tactile:disabled:shadow-none button-tactile:motion-safe:active:not-disabled:not-aria-disabled:translate-y-(--lip-height) button-tactile:motion-safe:active:not-disabled:not-aria-disabled:shadow-none button-tactile:motion-safe:active:not-disabled:not-aria-disabled:before:absolute button-tactile:motion-safe:active:not-disabled:not-aria-disabled:before:inset-x-0 button-tactile:motion-safe:active:not-disabled:not-aria-disabled:before:bottom-full button-tactile:motion-safe:active:not-disabled:not-aria-disabled:before:h-(--lip-height) button-tactile:motion-reduce:active:not-disabled:not-aria-disabled:brightness-90";
const TACTILE: Record<"primary" | "secondary" | "tertiary" | "ghost" | "destructive" | "success" | "link", string> = {
  primary: `${TACTILE_PRESS} button-tactile:shadow-lip-primary button-tactile:focus-visible:shadow-[var(--lip-primary),var(--button-focus-primary)]`,
  secondary: `${TACTILE_PRESS} button-tactile:shadow-lip-secondary button-tactile:focus-visible:shadow-[var(--lip-secondary),var(--button-focus-secondary)] button-tactile:disabled:shadow-none`,
  tertiary: `${TACTILE_PRESS} button-tactile:shadow-lip-secondary button-tactile:focus-visible:shadow-[var(--lip-secondary),var(--button-focus-tertiary)]`,
  ghost: "",
  destructive: `${TACTILE_PRESS} button-tactile:shadow-lip-destructive button-tactile:focus-visible:shadow-[var(--lip-destructive),var(--button-focus-destructive)]`,
  success: `${TACTILE_PRESS} button-tactile:shadow-lip-success button-tactile:focus-visible:shadow-[var(--lip-success),var(--button-focus-success)]`,
  link: "",
};

export const buttonVariants = cva(
  [
    "relative inline-flex items-center justify-center gap-xs shrink-0 whitespace-nowrap select-none cursor-pointer no-underline",
    "rounded-control border border-transparent font-primary",
    "transition-[background-color,color,border-color,box-shadow] duration-(--duration-fast) ease-out",
    "button-tactile:transition-[background-color,color,border-color,box-shadow,translate,filter]",
    "focus-visible:outline-(length:--focus-width) focus-visible:outline-offset-(--focus-offset) focus-visible:outline-accent-primary",
    "disabled:cursor-not-allowed aria-disabled:cursor-not-allowed",
  ],
  {
    variants: {
      variant: {
        primary: "bg-button-primary text-button-primary-text hover:not-disabled:bg-button-primary-hover hover:not-disabled:text-button-primary-text-hover focus-visible:shadow-button-focus-primary disabled:bg-disabled disabled:text-white",
        secondary: "bg-primary text-primary border-primary shadow-elevation-raised hover:not-disabled:bg-primary-hover focus-visible:shadow-button-focus-secondary disabled:bg-disabled-alt disabled:text-disabled disabled:border-disabled-alt disabled:shadow-none",
        tertiary: "bg-tertiary text-primary hover:not-disabled:bg-tertiary-hover focus-visible:shadow-button-focus-tertiary disabled:bg-disabled-alt disabled:text-disabled",
        ghost: "bg-button-ghost text-secondary hover:not-disabled:bg-button-ghost-hover hover:not-disabled:text-primary focus-visible:shadow-button-focus-ghost disabled:text-disabled",
        destructive: "bg-button-destructive text-button-destructive-text hover:not-disabled:bg-button-destructive-hover hover:not-disabled:text-button-destructive-text-hover focus-visible:shadow-button-focus-destructive focus-visible:outline-error-primary disabled:bg-disabled disabled:text-white",
        success: "bg-button-success text-button-success-text hover:not-disabled:bg-button-success-hover hover:not-disabled:text-button-success-text-hover focus-visible:shadow-button-focus-success focus-visible:outline-success-primary disabled:bg-disabled disabled:text-white",
        link: "h-auto! p-0! border-0 rounded-sm text-link [font:inherit] hover:not-disabled:text-link-hover hover:not-disabled:underline underline-offset-3 disabled:text-disabled",
      },
      size: {
        sm: "h-control-sm px-sm gap-xxs label-label-3-medium",
        md: "h-control-md px-base label-label-2-medium",
        lg: "h-control-lg px-lg label-label-1-medium",
      },
      iconOnly: { true: "px-0", false: "" },
      fullWidth: { true: "flex w-full", false: "" },
    },
    compoundVariants: [
      { iconOnly: true, size: "sm", className: "w-control-sm" },
      { iconOnly: true, size: "md", className: "w-control-md" },
      { iconOnly: true, size: "lg", className: "w-control-lg" },
    ],
    defaultVariants: { variant: "primary", size: "md", iconOnly: false, fullWidth: false },
  },
);

const ICON: Record<"sm" | "md" | "lg", IconSize> = { sm: "sm", md: "sm", lg: "md" };

type Base = Omit<VariantProps<typeof buttonVariants>, "iconOnly">;
export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, Base {
  /** Icon-only button: square, needs aria-label. */
  icon?: IconProp;
  leftIcon?: IconProp;
  rightIcon?: IconProp;
  /** Shows a Spinner in place of the left icon and ignores clicks. The button keeps its colors and stays focusable:
   * it's aria-busy and aria-disabled, not disabled, so its label still reads at full contrast. */
  loading?: boolean;
  /** Renders a link with the same styling. */
  href?: string;
  /** Renders your own element (for example a router Link) with the button's styling. */
  asChild?: boolean;
  /** This button's recipe, over the theme root's (data-seed-recipes). solid is Seed's own; tactile stands on a lip and sinks when pressed. */
  recipe?: ButtonRecipe;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "primary", size = "md", icon, leftIcon, rightIcon, loading = false, fullWidth, href, asChild, recipe, className, children, disabled, type, onClick, ...rest },
  ref,
) {
  const s = size ?? "md";
  const iconOnly = !!icon;
  const classes = cn(buttonVariants({ variant, size: s, iconOnly, fullWidth }), TACTILE[variant ?? "primary"], loading && "cursor-progress aria-disabled:cursor-progress", className);
  // While loading the button keeps its colors and focus but ignores clicks, including a form submit.
  const click = (blocked: boolean) => (e: React.MouseEvent<HTMLButtonElement>) => {
    if (blocked) { e.preventDefault(); return; }
    onClick?.(e);
  };
  const lead = loading ? <Spinner size={ICON[s]} label={null} /> : renderIcon(iconOnly ? icon : leftIcon, ICON[s]);
  const content = (
    <>
      {lead ? <span className="inline-flex leading-none">{lead}</span> : null}
      {iconOnly ? null : children}
      {!iconOnly && rightIcon ? <span className="inline-flex leading-none">{renderIcon(rightIcon, ICON[s])}</span> : null}
    </>
  );
  if (asChild) return <Slot.Root ref={ref} {...recipeAttr(recipe)} className={classes} onClick={onClick} {...rest}>{children}</Slot.Root>;
  if (href) {
    const off = disabled || loading;
    return (
      <a ref={ref as unknown as React.Ref<HTMLAnchorElement>} {...recipeAttr(recipe)} href={off ? undefined : href} aria-disabled={off || undefined} aria-busy={loading || undefined}
        className={classes} onClick={click(off) as unknown as React.MouseEventHandler<HTMLAnchorElement>} {...(rest as React.AnchorHTMLAttributes<HTMLAnchorElement>)}>{content}</a>
    );
  }
  return (
    <button ref={ref} {...recipeAttr(recipe)} type={type ?? "button"} disabled={disabled} aria-disabled={(loading && !disabled) || undefined} aria-busy={loading || undefined}
      className={classes} onClick={click(loading)} {...rest}>
      {content}
    </button>
  );
});
