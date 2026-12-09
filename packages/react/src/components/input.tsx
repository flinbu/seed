import * as React from "react";
import { cn } from "../lib/cn.js";
import { renderIcon, type IconProp } from "../lib/icon.js";
import { useField } from "./field.js";
import { recipeAttr } from "../lib/recipe.js";

const SIZE = { sm: "h-control-sm px-xs body-body-3-regular", md: "h-control-md px-sm body-body-3-regular", lg: "h-control-lg px-base body-body-2-regular" } as const;
/* Recipes (Character): outlined is Seed's own. filled sits on a tinted, sunken well whose border shows only on hover,
   focus or an error. underlined keeps only a bottom border, which turns accent on focus. Hover, focus, invalid and
   disabled keep their own colors in every recipe: the recipes only change the field at rest. Filled keeps a bottom
   edge and underlined's rule is that edge, both in border-field (3:1 on the page and on the field, WCAG 1.4.11). */
export type InputRecipe = "outlined" | "filled" | "underlined";
const FIELD_RECIPES = cn(
  "input-filled:[&:not(:disabled,:has(:disabled))]:bg-tertiary",
  "input-filled:[&:not(:hover,:focus-within,[data-state=open],[aria-invalid=true],:has([aria-invalid=true]),:disabled,:has(:disabled))]:border-x-transparent",
  "input-filled:[&:not(:hover,:focus-within,[data-state=open],[aria-invalid=true],:has([aria-invalid=true]),:disabled,:has(:disabled))]:border-t-transparent",
  "input-filled:[&:not(:hover,:focus-within,[data-state=open],[aria-invalid=true],:has([aria-invalid=true]),:disabled,:has(:disabled))]:border-b-field",
  "input-filled:[&:not(:focus-within,[data-state=open],:disabled,:has(:disabled))]:shadow-inset-sunken",
  "input-underlined:rounded-none input-underlined:border-x-0 input-underlined:border-t-0 input-underlined:px-0",
  "input-underlined:[&:not(:hover,:focus-within,[data-state=open],[aria-invalid=true],:has([aria-invalid=true]),:disabled,:has(:disabled))]:border-b-field",
  "input-underlined:[&:not(:disabled,:has(:disabled))]:bg-transparent input-underlined:shadow-none!",
  "input-underlined:[&:focus-within,&[data-state=open]]:shadow-[0_var(--border-weight)_0_0_var(--border-accent-primary)]!",
  "input-underlined:[&:is([aria-invalid=true],:has([aria-invalid=true])):focus-within]:shadow-[0_var(--border-weight)_0_0_var(--border-error-primary)]!",
);
/** Shared look of Input, Textarea and Select triggers. */
export const fieldFrame = cn(
  "bg-primary text-primary border border-primary rounded-control shadow-elevation-raised",
  "transition-[border-color,box-shadow] duration-(--duration-fast)",
  "hover:border-primary-solid",
  FIELD_RECIPES,
);

export interface InputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "size"> {
  /** sm 32, md 40 (default), lg 48 px tall; follows the theme's density. */
  size?: "sm" | "md" | "lg";
  invalid?: boolean;
  leftIcon?: IconProp;
  /** An icon, or a small ghost Button for an action inside the field (clear, show password). */
  rightIcon?: IconProp | React.ReactNode;
  /** This field's recipe, over the theme root's (data-seed-recipes): outlined (Seed's own), filled or underlined. */
  recipe?: InputRecipe;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(function Input({ size = "md", invalid, leftIcon, rightIcon, recipe, className, disabled, required, id, ...rest }, ref) {
  const f = useField();
  const bad = invalid ?? f?.invalid, off = disabled ?? f?.disabled;
  const right = rightIcon && (React.isValidElement(rightIcon) || typeof rightIcon === "function" || typeof rightIcon === "object") ? renderIcon(rightIcon as IconProp, "sm") : rightIcon;
  return (
    <div {...recipeAttr(recipe)} className={cn("flex items-center gap-xs", fieldFrame, SIZE[size], "focus-within:border-accent-primary focus-within:shadow-field-focus",
      bad && "border-error-primary hover:border-error-primary focus-within:border-error-primary focus-within:shadow-field-focus-error",
      off && "bg-disabled-alt border-disabled-alt hover:border-disabled-alt text-disabled shadow-none", className)}>
      {leftIcon ? <span className={cn("inline-flex leading-none", off ? "text-icon-disabled" : "text-icon-tertiary")}>{renderIcon(leftIcon, "sm")}</span> : null}
      <input ref={ref} id={id ?? f?.id} disabled={off} required={required ?? f?.required} aria-invalid={bad || undefined} aria-describedby={f?.describedBy}
        className="h-full min-w-0 flex-1 border-0 bg-transparent p-0 font-primary text-inherit outline-none placeholder:text-placeholder disabled:cursor-not-allowed [font-size:inherit] [line-height:inherit] [font-weight:inherit]" {...rest} />
      {right ? <span className={cn("inline-flex leading-none", off ? "text-icon-disabled" : "text-icon-tertiary")}>{right}</span> : null}
    </div>
  );
});
