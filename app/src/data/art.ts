import type { Department, Recipe } from '@shared/types.ts'
import type { EmojiName } from './emoji'

/** First matching word in the name picks the picture. */
const WORDS: [RegExp, EmojiName][] = [
  [/karotte|möhre|carrot/i, 'carrot'], [/zwiebel|lauch|onion|leek/i, 'onion'], [/paprika|pepper/i, 'bell-pepper'], [/banane|banana/i, 'banana'], [/avocado/i, 'avocado'],
  [/apfel|äpfel|apple/i, 'red-apple'], [/birne/i, 'pear'], [/orange|mandarine/i, 'tangerine'], [/zitrone/i, 'lemon'], [/limette/i, 'lime'],
  [/traube/i, 'grapes'], [/erdbeer|strawberr/i, 'strawberry'], [/beere|berr/i, 'blueberries'], [/tomat|paradeis|passata/i, 'tomato'], [/gurke/i, 'cucumber'],
  [/süßkartoffel/i, 'roasted-sweet-potato'], [/kartoffel|erdäpfel|pommes|potato/i, 'potato'], [/knoblauch/i, 'garlic'], [/ingwer/i, 'ginger-root'],
  [/brokkoli|karfiol|broccoli|cauliflower/i, 'broccoli'], [/champignon|pilz/i, 'mushroom'], [/chili/i, 'hot-pepper'], [/mais|sweetcorn|\bcorn\b/i, 'ear-of-corn'], [/\bei(er)?\b|eier|\beggs?\b/i, 'egg'],
  [/hühn|huhn|pute|hendl|chicken|turkey/i, 'poultry-leg'], [/rind|faschiert|schnitzel|fleisch/i, 'cut-of-meat'], [/speck|schinken/i, 'bacon'], [/lachs|fisch|thunfisch/i, 'fish'],
  [/garnele/i, 'shrimp'], [/butter/i, 'butter'], [/honig|sirup/i, 'honey-pot'], [/schoko|kakao|nougat/i, 'chocolate-bar'], [/keks/i, 'cookie'],
  [/salz|pfeffer|gewürz|pulver/i, 'salt'], [/marmelade|pesto|hummus|senf|ketchup|sauce|öl|essig/i, 'jar'], [/spaghetti|penne|nudel|pasta|gnocchi|noodle/i, 'spaghetti'],
  [/salat|rucola|spinat/i, 'leafy-green'], [/reis|couscous|bulgur|quinoa|\brice\b/i, 'cooked-rice'], [/linse|bohne|kichererbse|erbse|lentil|bean|chickpea/i, 'beans'],
  [/milch|haferdrink|obers|milk/i, 'glass-of-milk'], [/käse|feta|mozzarella|gouda|parmesan|emmentaler|cheese/i, 'cheese-wedge'],
  [/joghurt|skyr|topfen|rahm|quark/i, 'bowl-with-spoon'], [/tortilla|wrap/i, 'flatbread'], [/semmel|kornspitz/i, 'bagel'], [/brezel/i, 'pretzel'],
  [/toast|brot|bread/i, 'bread'], [/hafer|müsli|\boats?\b|muesli/i, 'bowl-with-spoon'], [/nuss|nüsse|mandel|\bnuts?\b|walnut|almond/i, 'peanuts'], [/kokos/i, 'coconut'], [/zucchini|melanzani|sellerie/i, 'cucumber'],
  [/kürbis/i, 'roasted-sweet-potato'], [/petersilie|basilikum|schnittlauch|kräuter/i, 'herb'], [/pizza/i, 'pizza'], [/olive/i, 'olive'], [/tofu/i, 'falafel'],
  [/zucker|mehl|backpulver|germ/i, 'shortcake'], [/küchenrolle/i, 'roll-of-paper'], [/spülmittel|seife|washing-up|soap/i, 'soap'], [/saft/i, 'beverage-box'],
]

const DEPARTMENT: Record<Department, EmojiName> = {
  'obst-gemuese': 'leafy-green', brot: 'bread', feinkost: 'olive', 'fleisch-fisch': 'cut-of-meat', kuehlregal: 'cheese-wedge', eier: 'egg',
  trocken: 'cooked-rice', konserven: 'canned-food', backen: 'shortcake', fruehstueck: 'bowl-with-spoon', suesses: 'chocolate-bar', getraenke: 'beverage-box',
  tiefkuehl: 'snowflake', drogerie: 'soap', aktion: 'package', sonstiges: 'shopping-cart',
}

export const departmentEmoji = (department: Department) => DEPARTMENT[department]

export function foodEmoji(food: { name: string; department: Department }): EmojiName {
  return WORDS.find(([pattern]) => pattern.test(food.name))?.[1] ?? DEPARTMENT[food.department]
}

const DISHES: [RegExp, EmojiName][] = [
  [/curry/i, 'curry-rice'], [/chili|eintopf|suppe/i, 'pot-of-food'], [/burrito|wrap/i, 'burrito'], [/taco/i, 'taco'], [/pasta|spaghetti|nudel/i, 'spaghetti'],
  [/salat|salad/i, 'green-salad'], [/bowl/i, 'bento-box'], [/oats|porridge|müsli|topfen|skyr/i, 'bowl-with-spoon'], [/pizza/i, 'pizza'], [/shakshuka|pfanne|ofen|roast/i, 'shallow-pan-of-food'],
  [/sandwich|toast/i, 'sandwich'], [/pancake|palatschinke|schmarrn/i, 'pancakes'], [/kuchen|torte/i, 'shortcake'], [/knödel|dumpling/i, 'dumpling'],
]

export function recipeEmoji(recipe: Pick<Recipe, 'name' | 'emoji'>): EmojiName {
  return (recipe.emoji as EmojiName) ?? DISHES.find(([pattern]) => pattern.test(recipe.name))?.[1] ?? 'fork-and-knife-with-plate'
}

/** Soft card backgrounds behind dish pictures, picked by name so a recipe keeps its colour. */
export const DISH_TINTS = ['accentSoft', 'prepSoft', 'primarySoft', 'wheatSoft'] as const
export const dishTint = (name: string) => DISH_TINTS[[...name].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % DISH_TINTS.length]
