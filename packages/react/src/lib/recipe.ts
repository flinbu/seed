/* Recipes: a few looks per component, picked by a theme root (data-seed-recipes="button:tactile tabs:pill") or per
   instance with the recipe prop. The prop sets data-recipe, which also makes the instance ignore the root's choice.
   Each recipe's classes sit behind a variant named <component>-<recipe> (defined in @flinbu/seed-tokens/tailwind.css),
   so without a recipe chosen nothing changes. */
export function recipeAttr(recipe: string | undefined): { "data-recipe": string } | undefined {
  return recipe ? { "data-recipe": recipe } : undefined;
}
