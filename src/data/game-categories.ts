export function gameCategories(game:{category:string;additionalCategories?:string[]}) {
 return [...new Set([game.category,...(game.additionalCategories??[])])];
}
