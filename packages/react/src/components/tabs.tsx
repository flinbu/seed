import * as React from "react";
import { Tabs as T } from "radix-ui";
import { cn } from "../lib/cn.js";
import { renderIcon, type IconProp } from "../lib/icon.js";
import { recipeAttr } from "../lib/recipe.js";

/* Recipes (Character): line is an underline under the page's sections (Seed's own), pill a filled track with the
   active tab raised, segmented a bordered group of joined buttons. A TabsList with a variant uses it; without one it
   follows the theme root (data-seed-recipes="tabs:pill") and falls back to line. */
type Variant = "line" | "pill" | "segmented";
export type TabsRecipe = Variant;
const VariantCtx = React.createContext<Variant | "auto">("auto");
const LIST: Record<Variant | "auto", string> = {
  line: "gap-lg border-b border-secondary",
  pill: "gap-xxxs self-start rounded-lg bg-tertiary p-xxxs",
  segmented: "gap-0 self-start overflow-hidden rounded-control border border-primary",
  auto: "gap-lg border-b border-secondary tabs-pill:gap-xxxs tabs-pill:self-start tabs-pill:rounded-lg tabs-pill:bg-tertiary tabs-pill:p-xxxs tabs-pill:border-b-0 tabs-segmented:gap-0 tabs-segmented:self-start tabs-segmented:overflow-hidden tabs-segmented:rounded-control tabs-segmented:border tabs-segmented:border-primary",
};
const TRIGGER: Record<Variant | "auto", string> = {
  line: "-mb-px h-control-md border-b-2 border-solid border-transparent px-0 data-[state=active]:border-current focus-visible:rounded-sm",
  pill: "h-control-sm rounded-md px-sm data-[state=active]:bg-primary data-[state=active]:shadow-elevation-sm",
  segmented: "h-control-sm rounded-none border-l border-solid border-primary px-sm first:border-l-0 data-[state=active]:bg-tertiary focus-visible:-outline-offset-(--focus-width)",
  auto: "-mb-px h-control-md border-b-2 border-solid border-transparent px-0 data-[state=active]:border-current focus-visible:rounded-sm"
    + " tabs-pill:mb-0 tabs-pill:h-control-sm tabs-pill:border-b-0 tabs-pill:rounded-md tabs-pill:px-sm tabs-pill:focus-visible:rounded-md tabs-pill:data-[state=active]:bg-primary tabs-pill:data-[state=active]:shadow-elevation-sm"
    + " tabs-segmented:mb-0 tabs-segmented:h-control-sm tabs-segmented:border-b-0 tabs-segmented:rounded-none tabs-segmented:border-l tabs-segmented:border-primary tabs-segmented:px-sm tabs-segmented:first:border-l-0 tabs-segmented:focus-visible:rounded-none tabs-segmented:focus-visible:-outline-offset-(--focus-width) tabs-segmented:data-[state=active]:border-primary tabs-segmented:data-[state=active]:bg-tertiary",
};

/** Switches between views of the same thing. Use links for pages and a ToggleGroup for filters. */
export const Tabs = React.forwardRef<HTMLDivElement, React.ComponentPropsWithoutRef<typeof T.Root>>(function Tabs({ className, ...rest }, ref) {
  return <T.Root ref={ref} className={cn("flex min-w-0 flex-col gap-base", className)} {...rest} />;
});

export interface TabsListProps extends React.ComponentPropsWithoutRef<typeof T.List> {
  /** line: an underline under the page's sections. pill: a filled track for small views. segmented: a bordered group of
   * joined buttons. Without it the list follows the theme root's recipe (data-seed-recipes), else line. */
  variant?: Variant;
  /** Tabs share the full width. */
  fullWidth?: boolean;
}
export const TabsList = React.forwardRef<HTMLDivElement, TabsListProps>(function TabsList({ variant, fullWidth, className, ...rest }, ref) {
  const v = variant ?? "auto";
  return (
    <VariantCtx.Provider value={v}>
      <T.List ref={ref} {...recipeAttr(variant)} className={cn("flex items-center", LIST[v],
        fullWidth && "self-stretch *:flex-1 *:justify-center", fullWidth && v === "auto" && "tabs-pill:self-stretch tabs-segmented:self-stretch", className)} {...rest} />
    </VariantCtx.Provider>
  );
});

export interface TabsTriggerProps extends React.ComponentPropsWithoutRef<typeof T.Trigger> {
  icon?: IconProp;
  /** A count shown after the label, like the number of tokens in that view. */
  count?: React.ReactNode;
}
export const TabsTrigger = React.forwardRef<HTMLButtonElement, TabsTriggerProps>(function TabsTrigger({ icon, count, className, children, ...rest }, ref) {
  const v = React.useContext(VariantCtx);
  return (
    <T.Trigger ref={ref} className={cn("inline-flex cursor-pointer items-center gap-xs whitespace-nowrap border-0 bg-transparent font-primary text-secondary label-label-2-medium",
      "transition-[color,background-color,box-shadow] duration-(--duration-fast) hover:not-disabled:text-primary data-[state=active]:text-primary",
      "focus-visible:outline-(length:--focus-width) focus-visible:outline-offset-(--focus-offset) focus-visible:outline-accent-primary disabled:cursor-not-allowed disabled:text-disabled",
      TRIGGER[v], className)} {...rest}>
      {icon ? <span className="inline-flex leading-none">{renderIcon(icon, "sm")}</span> : null}
      {children}
      {count != null ? <span className="inline-flex h-(--size-xl) min-w-(--size-xl) items-center justify-center rounded-full bg-tertiary px-xxs text-secondary label-label-3-medium">{count}</span> : null}
    </T.Trigger>
  );
});

export const TabsContent = React.forwardRef<HTMLDivElement, React.ComponentPropsWithoutRef<typeof T.Content>>(function TabsContent({ className, ...rest }, ref) {
  return <T.Content ref={ref} className={cn("min-w-0 outline-none focus-visible:rounded-md focus-visible:outline-(length:--focus-width) focus-visible:outline-offset-(--focus-offset) focus-visible:outline-accent-primary", className)} {...rest} />;
});
