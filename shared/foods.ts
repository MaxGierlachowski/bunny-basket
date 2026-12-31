import { BLS_TABLE } from './bls-data.ts'
import type { Department, Food } from './types.ts'

/**
 * The food database: the Bundeslebensmittelschlüssel (generic foods, drinks and dishes, German) plus whatever the
 * household added (scanned or own products). Open Food Facts brand products come from the server on top.
 */

export const simplify = (text: string) =>
  text.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim()

/** Department from the BLS main group (first letter of the code) and a few words of the name. */
function blsDepartment(code: string, name: string): Department {
  const n = name.toLowerCase()
  if (/tiefgefroren|tk\b/.test(n)) return 'tiefkuehl'
  if (/konserve|in dose/.test(n)) return 'konserven'
  switch (code[0]) {
    case 'B':
      return 'brot'
    case 'C':
      return /flocke|müsli/.test(n) ? 'fruehstueck' : /mehl|grieß/.test(n) ? 'backen' : 'trocken'
    case 'D':
      return /keks|waffel|lebkuchen|praline|kuchen|torte/.test(n) ? 'suesses' : 'brot'
    case 'E':
      return /teigwaren/.test(n) ? 'trocken' : 'eier'
    case 'F':
    case 'G':
    case 'K':
      return /stärke|mehl|püree|pulver/.test(n) ? 'trocken' : 'obst-gemuese'
    case 'H':
      return /tofu/.test(n) ? 'kuehlregal' : /sprossen|keimlinge/.test(n) ? 'obst-gemuese' : 'trocken'
    case 'M':
      return 'kuehlregal'
    case 'N':
    case 'P':
      return 'getraenke'
    case 'Q':
      return /butter|margarine/.test(n) ? 'kuehlregal' : 'sonstiges'
    case 'R':
      return /senf|ketchup|mayonnaise|sauce|soße/.test(n) ? 'feinkost' : 'sonstiges'
    case 'S':
      return /zucker|backpulver/.test(n) ? 'backen' : /honig|konfitüre|marmelade/.test(n) ? 'fruehstueck' : /eis\b|eis$/.test(n) ? 'tiefkuehl' : 'suesses'
    case 'T':
    case 'U':
    case 'V':
    case 'W':
      return 'fleisch-fisch'
    default:
      return 'sonstiges'
  }
}

/** Drinks and milk are measured in ml. */
const isLiquid = (code: string, name: string) => code[0] === 'N' || code[0] === 'P' || /^(kuhmilch|milch|buttermilch|kefir|.*drink\b|.*saft\b|.*brühe\b)/i.test(name)

/** Water is Bunny Sip's job, it stays out of the search. */
const SKIP = /^(trinkwasser|mineralwasser|tafelwasser|leitungswasser|quellwasser|heilwasser)/i

/** Water in any form: not a food here, Bunny Sip tracks drinking. */
export const isWater = (name: string) => SKIP.test(simplify(name)) || /^(wasser|water)\b/.test(simplify(name))

export const BLS_FOODS: Food[] = BLS_TABLE.split('\n').flatMap((line) => {
  const [code, name, kcal, protein, carbs, fat] = line.split(';')
  if (SKIP.test(name)) return []
  const food: Food = { id: `bls:${code}`, name, source: 'bls', department: blsDepartment(code, name), per100: { kcal: +kcal, protein: +protein, carbs: +carbs, fat: +fat } }
  if (isLiquid(code, name)) food.unit = 'ml'
  return [food]
})

const BY_ID = new Map(BLS_FOODS.map((f) => [f.id, f]))
export const blsFood = (id: string) => BY_ID.get(id)

/** Austrian and everyday words to the words the BLS uses. */
const SYNONYMS: Record<string, string> = {
  topfen: 'speisequark', paradeiser: 'tomate', karfiol: 'blumenkohl', erdaepfel: 'kartoffel', faschiertes: 'hackfleisch', obers: 'sahne',
  schlagobers: 'schlagsahne', marille: 'aprikose', marillen: 'aprikose', melanzani: 'aubergine', kren: 'meerrettich', fisolen: 'gruene bohnen',
  ribisel: 'johannisbeere', hendl: 'haehnchen', huhn: 'haehnchen', huehnerbrust: 'haehnchen brust', semmel: 'broetchen', semmeln: 'broetchen',
  kohlsprossen: 'rosenkohl', zwetschke: 'pflaume', kukuruz: 'mais', eierschwammerl: 'pfifferling', ei: 'huehnerei', eier: 'huehnerei',
  karotte: 'moehre', karotten: 'moehre', rahm: 'sauerrahm', vogerlsalat: 'feldsalat', jungzwiebel: 'lauchzwiebel', porree: 'lauch',
  nudeln: 'teigwaren', spaghetti: 'teigwaren', pasta: 'teigwaren', penne: 'teigwaren', haferflocken: 'hafer flocken',
  knoblauchzehe: 'knoblauch', knoblauchzehen: 'knoblauch', lauchstange: 'lauch', lauchstangen: 'lauch', paprikaschote: 'paprika', paprikaschoten: 'paprika',
  chilischote: 'chili', chilischoten: 'chili', fruehlingszwiebel: 'lauchzwiebel', fruehlingszwiebeln: 'lauchzwiebel', haehnchenbrustfilet: 'haehnchen brustfilet',
  haehnchenbrustfilets: 'haehnchen brust', huehnerbrustfilet: 'haehnchen brust', zwiebel: 'speisezwiebel', zwiebeln: 'speisezwiebel',
  milch: 'vollmilch frisch', schinken: 'schwein kochschinken', mehl: 'weizen mehl', zucker: 'zucker weiss', salz: 'speisesalz', paprika: 'gemuesepaprika rot',
  moehre: 'karotte moehre', moehren: 'karotte moehre', pfeffer: 'pfeffer schwarz', oel: 'rapsoel', sahne: 'schlagsahne', creme: 'sauerrahm', haehnchenbrust: 'haehnchen brustfilet',
  pflanzenoel: 'rapsoel', speiseoel: 'rapsoel', walnusskerne: 'walnuss', granatapfelkerne: 'granatapfel',
  brokkoli: 'broccoli', blattspinat: 'spinat', dose: 'konserve', dosen: 'konserve', 'weisse bohnen': 'gartenbohne',
  weisskraut: 'weisskohl', rotkraut: 'rotkohl', raeucherlachs: 'lachs geraeuchert', petersilie: 'petersilienblatt',
}

/** Name of the food shown in lists: "Kaffee (Getränk) mit Milch" stays, but "Feta mind. 45 % Fett i. Tr." becomes "Feta". */
export function shortName(food: Pick<Food, 'name' | 'source'>, plain = false) {
  if (food.source !== 'bls') return food.name
  // plain (shopping list): also without fat levels, "Gouda 48 % Fett i. Tr." becomes "Gouda"
  return food.name
    .replace(plain ? /\s+(mind\.|<|\d+(,\d+)?\s*%).*$/ : /\s+mind\..*$/, '')
    .replace(/\s+i\. Tr\.$/, '')
    .replace(/,\s*$/, '').replace(/,\s*(roh|frisch)$/, '').replace(/\s+roh$/, '').trim()
}

/** Synonyms of two words. */
const PHRASES = Object.entries(SYNONYMS).filter(([from]) => from.includes(' ')).map(([from, to]) => [new RegExp(` ${from} `, 'g'), ` ${to} `] as const)

/** "Linsen" and "Linse", "rote" and "rot" have the same stem. "Reis" stays, it is no "rei" of "reif". */
const stemOf = (word: string) => (word.length > 4 ? word.replace(/(innen|chen|en|er|n|e|s)$/, '') : word.length === 4 ? word.replace(/e$/, '') : word)

/** A name word fits a search stem when it starts with it or, for longer stems, has it inside ("Gemüsepaprika"). */
const fitsWord = (nameWord: string, stem: string) => nameWord.startsWith(stem) || (stem.length > 4 && nameWord.includes(stem))

/**
 * The name word is the word itself or, from four letters on, ends with it as a compound: "Backhefe" is a Hefe,
 * "Speisezwiebel" a Zwiebel, but "Roggenmischbrot" is no "rot".
 */
function isWord(nameWord: string, word: string) {
  const stem = stemOf(word)
  if (nameWord === word || stemOf(nameWord) === stem) return true
  // "Champignons" has the stem "champignon", the name word "Champignon" the stem "champigno": compare both
  return (word.length > 3 && nameWord.endsWith(word)) || (stem.length > 3 && (nameWord.endsWith(stem) || stemOf(nameWord).endsWith(stem)))
}

/** The words of a search, once as typed and once with the BLS words for Austrian and everyday names ("weiße Bohnen" too). */
function variantsOf(query: string) {
  const typed = simplify(query).split(' ').filter(Boolean)
  const phrases = PHRASES.reduce((text, [from, to]) => text.replace(from, to), ` ${typed.join(' ')} `)
  // The plural of nuts has an umlaut the stem does not: "Erdnüsse" is Erdnuss, "Walnüsse" Walnuss
  const mapped = phrases.trim().split(' ').flatMap((w) => (SYNONYMS[w] ?? w.replace(/nuess(e|en)$/, 'nuss')).split(' '))
  return mapped.join(' ') === typed.join(' ') ? [typed] : [typed, mapped]
}

/**
 * Score of a food for a search: every query word has to appear in the name (as a word start), names that start with
 * the first word, plain ("roh") and short names win. 0 means no match.
 */
export function scoreFood(food: Food, words: string[]) {
  if (!words.length) return 0
  const name = simplify(food.name)
  const nameWords = name.split(' ')
  let score = 0
  for (const [i, word] of words.entries()) {
    const stem = stemOf(word)
    const at = nameWords.findIndex((w) => w.startsWith(stem))
    if (at < 0) {
      // Inside a compound word ("Gemüsepaprika", "Backhefe"): still a match, but a weaker one.
      if (nameWords.some((w) => fitsWord(w, stem) || isWord(w, word))) score += 12
      else return 0
      continue
    }
    score += at === 0 ? 30 : at < 2 ? 15 : 8
    if (stemOf(nameWords[at]) === stem) score += 10
    else if (nameWords[at].length > word.length + 3) score -= 8 // "Paprikaspeckwurst" for "Paprika"
    if (i === 0 && at === 0) score += 20
  }
  if (/\broh\b|\bgetraenk\b/.test(name)) score += 6
  // Basic foods before dishes made of them ("Paprika roh" before "Paprika-Tomaten-Gemüse gedünstet").
  if (food.source === 'bls' && /^bls:[XYD]/.test(food.id)) score -= 16
  if (/\p{L}-\p{L}/u.test(food.name)) score -= 8 // "Schinken-Käsepastete", "Möhren-Nuss-Kuchen"
  if (/\b(geduenstet|gegart|gebacken|gebraten|frittiert|zubereitet|gekocht|mit)\b/.test(name)) score -= 8
  if (food.source !== 'bls') score += 25 // the household's own products first
  return score - nameWords.length * 2
}

/** Best matches for a search in the household's foods and the BLS. */
export function searchFoods(query: string, own: Iterable<Food> = [], limit = 20): Food[] {
  const variants = variantsOf(query)
  if (!variants[0].length) return []
  const seen = new Set<string>()
  const scored: { food: Food; score: number }[] = []
  for (const food of [...own, ...BLS_FOODS]) {
    if (seen.has(food.id)) continue
    seen.add(food.id)
    // The BLS words for a synonym ("Topfen" for "Speisequark") count a bit more than the words as typed.
    const score = Math.max(...variants.map((words, i) => scoreFood(food, words) && scoreFood(food, words) + (i ? 15 : 0)))
    if (score > 0) scored.push({ food, score })
  }
  return scored.sort((a, b) => b.score - a.score).slice(0, limit).map((s) => s.food)
}

/** Cooked, fried or canned: then the recipe means the prepared food, else the raw or dry one it weighs. */
const PREPARED = /\b(gekocht|gegart|gebraten|gegrillt|geduenstet|gebacken|geroestet|dose|dosen|konserve|abgetropft|eingelegt|in oel)/

/**
 * Words before the noun that describe a food without changing what it is. Only these may go there, an unknown word
 * before the noun is more often part of the product ("Trockenhefe", "griechischer Joghurt"). Freezing changes nothing.
 */
const KEEPS_FOOD = new RegExp(`^(${[
  'frisch', 'fein', 'grob', 'gross', 'mittelgross', 'klein', 'reif', 'bio', 'festkochend', 'mehlig', 'vorwiegend', 'ganz', 'weich', 'fluessig', 'zimmerwarm', 'kalt',
  'gehackt', 'gewuerfelt', 'stueckig', 'geschaelt', 'gewaschen', 'geputzt', 'halbiert', 'geviertelt', 'gerieben', 'gepresst', 'geschnitten', 'geraspelt',
  'gehobelt', 'gestiftelt', 'zerkleinert', 'zerdrueckt', 'pueriert', 'zerlassen', 'geschmolzen', 'entkernt', 'abgezupft', 'gezupft',
  'tiefgekuehlt', 'tiefgefroren', 'gefroren', 'aufgetaut', 'tk', 'in', 'scheibe', 'wuerfel', 'streifen', 'ring', 'stueck', 'spalte', 'type', 'groesse', 'ohne', 'haut', 'knochen', 'schale', 'aus', 'der', 'die', 'das', 'dem', 'den',
].join('|')}|\\d+|[sml]|xl)(e|er|es|en|em|n)?$`)

/**
 * Words that make another product. After the comma everything else is preparation and may go ("Feta, zerbröselt",
 * "Schnittlauch, in Röllchen"), these have to fit the food or there is no match ("Ingwer, gemahlen" is no raw ginger).
 */
const OTHER_PRODUCT = new RegExp(`^(${[
  'getrocknet', 'gemahlen', 'geraeuchert', 'eingelegt', 'mariniert', 'gesaeuert', 'fermentiert', 'kandiert', 'gezuckert', 'gesuesst', 'gesalzen',
  'geroestet', 'vegan', 'glutenfrei', 'laktosefrei', 'zuckerfrei', 'alkoholfrei', 'light', 'fettarm', 'mager', 'griechisch', 'instant', 'pulver',
  'granulat', 'konzentrat',
].join('|')})(e|er|es|en|em|n)?$`)

/**
 * A colour may go too, but only for fruit and vegetables (BLS F, G, K), where it names a variety ("rote Zwiebel"), and
 * only when the BLS does not tell the food apart by it ("Bohne grün", "Linse rot"). Red rice or green tea are other products.
 */
const COLOUR = /^(rot|gelb|gruen|weiss|schwarz|braun|blau|lila|violett)/

/** Words of a food name, a hyphenated one is one word ("Schinken-Käse-Sülze" is no Käse). */
const nameWordsOf = (food: Food) => simplify(food.name.replace(/-/g, '')).split(' ')
const isDish = (food: Food) => food.source === 'bls' && /^bls:[XYD]/.test(food.id)
const isCanned = (food: Food) => /\bkonserve\b/.test(simplify(food.name))

/** No dish or cake (X, Y, D), not prepared (6th code letter not 0) and not canned, unless the ingredient says so. */
function isUnprepared(food: Food, prepared: boolean) {
  if (food.source !== 'bls') return true
  return !isDish(food) && (prepared || (food.id[9] === '0' && !isCanned(food)))
}

/**
 * The food itself, not one made of it: every word is a whole word of the name or the end of a compound ("Zwiebel" is a
 * Speisezwiebel, "Tee" no Teewurst), and one of them is in the first two ("Hering in Tomatensauce" is no Tomatensauce).
 */
function isItself(food: Food, variants: string[][]) {
  if (food.source !== 'bls') return true
  const name = nameWordsOf(food)
  return variants.some((words) => words.every((word) => name.some((w) => isWord(w, word))) && words.some((word) => name.slice(0, 2).some((w) => isWord(w, word))))
}

/**
 * The unprepared foods that are the food itself, best first. Empty when the best unprepared match is not: then the words
 * do not tell which food it is ("Petersilie" is the Petersilienblatt, no Wurzelpetersilie).
 */
function itself(found: Food[], variants: string[][], prepared: boolean) {
  const unprepared = found.filter((food) => isUnprepared(food, prepared))
  return unprepared[0] && isItself(unprepared[0], variants) ? unprepared.filter((food) => isItself(food, variants)) : []
}

/** Dried, ground and powder are one dry form: ground pepper is "Pfeffer schwarz, getrocknet". */
const DRY = /^(getrocknet|gemahlen|pulver)/

/** A word that makes another product fits the food when its name says the same ("Lachs geräuchert"). */
const fitsProduct = (food: Food, word: string) =>
  food.source !== 'bls' || nameWordsOf(food).some((w) => isWord(w, word) || (DRY.test(word) && DRY.test(w)))

/** The food for fewer words of the ingredient (the dropped ones only describe it), or undefined. Never a dish. */
function withoutWords(query: string, dropped: string[], own: Iterable<Food>, prepared: boolean) {
  const products = dropped.filter((w) => OTHER_PRODUCT.test(w))
  const fitting = itself(searchFoods(query, own, 40), variantsOf(query), prepared).filter((food) => products.every((w) => fitsProduct(food, w)))
  const colours = dropped.filter((w) => COLOUR.test(w)).map((w) => COLOUR.exec(w)![1])
  if (colours.length && !fitting[0]?.id.match(/^bls:[FGK]/)) return undefined
  if (!colours.length || !fitting.some((food) => nameWordsOf(food).some((w) => COLOUR.test(w)))) return fitting[0]
  return fitting.find((food) => colours.every((colour) => nameWordsOf(food).some((w) => w.startsWith(colour))))
}

/**
 * The single best food for an ingredient name from a recipe ("Zwiebel(n), rote"), or undefined. A plain food wins over
 * a dish whenever one fits. Words that only describe it may go ("frischer Spinat" is Spinat), words that change it may
 * not ("getrocknete Pilze", "vegane Butter"): then rather no food than a wrong one. Only when no plain food fits does
 * the ingredient name a dish or product ("Linsensuppe", "Pesto").
 */
export function bestFood(name: string, own: Iterable<Food> = []) {
  // "Salz und Pfeffer" is the salt: the first of two things is the one that weighs
  const cleaned = name.replace(/\((?:n|s|e|en|er)\)/g, (m) => m.slice(1, -1)).replace(/[()]/g, ' ').split(/\s+(?:und|oder)\s+/)[0].trim()
  // The "1" of "1/2 ..." is no name, it would match any food with a 1 in it
  if (!/\p{L}/u.test(cleaned)) return undefined
  const prepared = PREPARED.test(simplify(name))
  const found = searchFoods(cleaned, own, 40)
  const plain = itself(found, variantsOf(cleaned), prepared)
  if (plain.length) return plain[0]

  // German nouns are capitalised, the rest describes them ("Kichererbsen aus der Dose"); the last one is the thing itself
  const first = cleaned.split(/[,/]/)[0].trim()
  const nouns = first.split(/\s+/).filter((w) => /^\p{Lu}/u.test(w)).join(' ')
  const last = (nouns || first).split(/\s+/).filter((w) => !PREPARED.test(simplify(w))).at(-1) ?? ''
  const all = simplify(cleaned).split(' ')
  // After the comma the noun before it is the food, the rest is how to prepare it ("Karotten, geraspelt")
  const afterComma = new Set(simplify(cleaned.slice(first.length)).split(' '))
  const mayGo = (w: string) => afterComma.has(w) || KEEPS_FOOD.test(w) || COLOUR.test(w)
  for (const query of new Set([first, nouns, last])) {
    const kept = simplify(query).split(' ')
    const dropped = all.filter((w) => !kept.includes(w))
    if (!/\p{L}/u.test(query) || !dropped.length || !dropped.every(mayGo)) continue
    const food = withoutWords(query, dropped, own, prepared)
    if (food) return food
  }

  // A dish or product the ingredient names ("Linsensuppe", "Pesto"): its noun starts the name, not just in passing
  // ("zerlassene Butter" is no "Rosenkohl mit zerlassener Butter"), and no can it did not ask for
  const named = found[0]
  const noun = variantsOf(last).flat()
  const starts = named && nameWordsOf(named).slice(0, 2).some((w) => noun.some((word) => w.startsWith(stemOf(word))))
  return starts && (prepared || !isCanned(named)) ? named : undefined
}

/** Typical weight of one piece, for recipes that say "2 Zwiebeln". */
const PIECES: [RegExp, number][] = [
  [/knoblauch/, 4], [/\bei(er)?\b|eigelb|eiweiss/, 60], [/zwiebel/, 80], [/schalotte/, 30], [/fruehlingszwiebel|lauchzwiebel|jungzwiebel/, 20],
  [/paprika/, 150], [/tomate|paradeis/, 100], [/kartoffel|erdaepfel/, 120], [/karotte|moehre/, 80], [/zucchini/, 250], [/aubergine|melanzani/, 300],
  [/gurke/, 400], [/apfel/, 150], [/banane/, 120], [/zitrone|limette/, 80], [/orange/, 180], [/avocado/, 170], [/lauch|porree/, 200],
  [/chili/, 10], [/vanilleschote/, 3], [/lorbeer/, 0.2], [/semmel|broetchen/, 60], [/tortilla|wrap/, 60], [/haehnchenbrust|huehnerbrust/, 150],
  [/dose/, 400], [/brokkoli|blumenkohl|karfiol/, 500], [/kohlrabi/, 300], [/mozzarella/, 125], [/feta/, 200], [/salat|kopfsalat/, 300], [/ingwer/, 20],
]

const UNITS: Record<string, number> = {
  g: 1, gr: 1, gramm: 1, kg: 1000, mg: 0.001, ml: 1, cl: 10, dl: 100, l: 1000, liter: 1000, el: 15, essloeffel: 15, tl: 5, teeloeffel: 5,
  msp: 0.5, messerspitze: 0.5, prise: 0.5, prisen: 0.5, schuss: 10, spritzer: 2, tasse: 240, tassen: 240, cup: 240, becher: 200, dose: 400,
  dosen: 400, pkg: 250, pck: 250, packung: 250, paeckchen: 10, bund: 50, handvoll: 30, scheibe: 25, scheiben: 25, stange: 100, stangen: 100,
  zehe: 4, zehen: 4, glas: 300, schaelchen: 125, schale: 125, beutel: 125, wuerfel: 42, blatt: 2, blaetter: 2, zweig: 2, stiel: 2,
  cups: 240, tablespoon: 15, tablespoons: 15, tbsp: 15, tbsps: 15, tbs: 15, teaspoon: 5, teaspoons: 5, tsp: 5, tsps: 5,
  ounce: 28.35, ounces: 28.35, oz: 28.35, pound: 453.6, pounds: 453.6, lb: 453.6, lbs: 453.6, pint: 473, pints: 473, quart: 946, quarts: 946,
  pinch: 0.5, dash: 0.5, can: 400, cans: 400, jar: 300, jars: 300, clove: 4, cloves: 4, slice: 25, slices: 25, handful: 30, bunch: 50, sprig: 2, sprigs: 2,
}

/** Grams of one cup (240 ml) of things that are much lighter or heavier than water. */
const CUPS: [RegExp, number][] = [
  [/puderzucker|staerke/, 120], [/zucker/, 200], [/mehl/, 125], [/honig|sirup|melasse|marmelade|konfituere/, 330], [/kakao|semmelbroesel/, 100],
  [/haferflocken/, 90], [/reis|linsen|quinoa/, 190], [/spinat|salat|petersilie|basilikum|koriandergruen/, 30], [/cheddar|mozzarella|parmesan|gouda/, 110],
  [/^(erdnuss|walnuss|pekannuss|mandel|cashew)$/, 120], [/schokolade|rosine/, 170], [/zwiebel|karotte|paprika|beere/, 150], [/champignon|broccoli/, 80],
]

/** Grams per unit word ("EL", "Liter", "Prise"), or undefined when it is not a unit. */
export const unitGrams = (unit: string) => UNITS[simplify(unit).split(' ')[0] ?? '']

/** Grams per unit word for a named thing: a cup of flour weighs less than a cup of milk. */
export const measureGrams = (unit: string, name: string) =>
  (/^(cups?|tassen?)$/.test(simplify(unit)) && CUPS.find(([pattern]) => pattern.test(simplify(name)))?.[1]) || unitGrams(unit)

/** Grams of one piece of the named thing ("Zwiebel(n)"), or undefined. */
export const pieceGrams = (name: string) => PIECES.find(([pattern]) => pattern.test(simplify(name)))?.[1]

/** Grams for an amount with a unit ("2", "EL, gehäuft") of a named thing. Undefined when it cannot be told. */
export function gramsFor(amount: number, unit: string, name: string): number | undefined {
  if (!amount) return undefined
  const piece = /^(stk|stueck|st)\b/.test(simplify(unit)) || !unit.trim()
  const each = piece ? (pieceGrams(name) ?? (unit.trim() ? 100 : undefined)) : (unitGrams(unit) ?? pieceGrams(name))
  return each === undefined ? undefined : Math.max(1, Math.round(amount * each))
}
