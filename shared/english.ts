import { simplify } from './foods.ts'

/** English ingredient names of recipe sites and the German words that find the right food. One line per food. */
const TABLE = `Mehl: flour, all purpose flour, plain flour, bread flour
Weizen Vollkornmehl: whole wheat flour
Mandelmehl: almond flour
Mais Stärke: cornstarch, corn starch, cornflour
Zucker: sugar, granulated sugar, white sugar, caster sugar
Brauner Zucker: brown sugar, light brown sugar, dark brown sugar
Puderzucker: powdered sugar, confectioners sugar, icing sugar
Honig: honey
Ahornsirup: maple syrup
Melasse: molasses
Marmelade: orange marmalade, marmalade
Konfitüre: jam, apricot jam, strawberry jam, raspberry jam
Backpulver: baking powder
Natron: baking soda
Backhefe: yeast, dry yeast, active dry yeast, instant yeast
Vanilleextrakt: vanilla, vanilla extract
Kakaopulver: cocoa powder, cocoa
Schokolade: chocolate, chocolate chips
Zartbitterschokolade: dark chocolate, semisweet chocolate
Gelatine: gelatin
Butter: butter
Margarine: margarine
Schweineschmalz: lard
Olivenöl: olive oil, extra virgin olive oil
Rapsöl: oil, vegetable oil, canola oil, cooking oil
Sesamöl: sesame oil
Kokosöl: coconut oil
Ei: egg
Eigelb: egg yolk
Hühnerei Eiklar: egg white
Milch: milk, whole milk
Buttermilch: buttermilk
Kondensmilch: evaporated milk, condensed milk, sweetened condensed milk
Schlagsahne: cream, heavy cream, whipping cream, heavy whipping cream, double cream
Sauerrahm: sour cream
Joghurt: yogurt, yoghurt, plain yogurt, greek yogurt
Frischkäse: cream cheese
Cheddar: cheddar, cheddar cheese
Mozzarella: mozzarella, mozzarella cheese
Parmesan: parmesan, parmesan cheese
Feta: feta, feta cheese
Ricotta: ricotta, ricotta cheese
Salz: salt, kosher salt, sea salt, table salt
Pfeffer: pepper, black pepper, peppercorn
Zimtpulver: cinnamon
Zimtstange: cinnamon stick
Gewürznelken: clove
Knoblauch: garlic, garlic clove
Knoblauchpulver: garlic powder
Zwiebelpulver: onion powder
Ingwer: ginger, ginger root
Muskatnuss: nutmeg
Kreuzkümmel: cumin
Korianderpulver: coriander
Koriandergrün: cilantro
Kurkumapulver: turmeric
Currypulver: curry powder
Chilipulver: chili powder
Chiliflocken: chili flakes, red pepper flakes, chilli flakes
Cayennepfeffer: cayenne, cayenne pepper
Paprikapulver: smoked paprika, sweet paprika
Oregano: oregano
Thymian: thyme
Rosmarin: rosemary
Lorbeerblatt: bay leaf, bay leaves
Petersilie: parsley
Basilikum: basil
Schnittlauch: chives
Minzblätter: mint, mint leaves
Senf: mustard, dijon mustard, yellow mustard
Ketchup: ketchup
Mayonnaise: mayonnaise, mayo
Sojasauce: soy sauce
Fischsauce: fish sauce
Austernsauce: oyster sauce
Worcestersauce: worcestershire sauce, worcestershire
Weinessig: vinegar, white vinegar, white wine vinegar, red wine vinegar, rice vinegar
Apfelessig: apple cider vinegar, cider vinegar
Balsamicoessig: balsamic vinegar, balsamic
Hühnerbrühe: chicken broth, chicken stock
Gemüsebrühe: vegetable broth, vegetable stock
Rinderbrühe: beef broth, beef stock
Wasser: water
Weißwein: white wine
Rotwein: red wine
Reis: rice, white rice, long grain rice, basmati rice, jasmine rice
Nudeln: pasta, noodle, macaroni, penne, elbow macaroni
Spaghetti: spaghetti
Haferflocken: oat, rolled oat, old fashioned oat, quick oat, oatmeal
Semmelbrösel: breadcrumbs, bread crumbs, panko, panko breadcrumbs
Weizentortilla: tortilla, flour tortilla
Quinoa: quinoa
Couscous: couscous
Schinken: ham
Frühstücksspeck: bacon
Hähnchen Brustfilet: chicken breast
Hähnchen Fleisch: chicken, chicken thigh
Rind Hackfleisch: ground beef, minced beef, beef mince
Schwein Hackfleisch: ground pork, minced pork, pork mince
Schwein Filet: pork tenderloin
Schwein Kotelett: pork chop
Pute Brust: turkey, turkey breast
Lachs: salmon, salmon fillet
Garnele: shrimp, prawn
Thunfisch: tuna
Tofu: tofu
Zwiebel: onion, yellow onion, red onion, white onion
Schalotte: shallot
Frühlingszwiebel: green onion, scallion, spring onion
Lauch roh: leek
Karotte: carrot
Bleichsellerie: celery, celery stalk
Kartoffel: potato, potatoes, russet potatoes, yukon gold potatoes
Süßkartoffel: sweet potato, sweet potatoes
Tomate: tomato, tomatoes, cherry tomatoes, roma tomatoes
Tomaten Konserve: diced tomatoes, crushed tomatoes, canned tomatoes
Tomatenmark: tomato paste
Tomaten passiert: tomato puree, tomato sauce
Paprika: bell pepper, red bell pepper, green bell pepper, yellow bell pepper, orange bell pepper
Gurke: cucumber
Gewürzgurke: pickle
Zucchini: zucchini, courgette
Aubergine: eggplant
Spinat: spinach, baby spinach
Broccoli: broccoli, broccoli florets
Blumenkohl: cauliflower
Champignon: mushroom, button mushroom, cremini mushroom
Weißkohl: cabbage
Grünkohl: kale
Kopfsalat: lettuce
Spargel: asparagus
Kürbis: pumpkin, pumpkin puree
Zuckermais: corn, sweet corn, corn kernels
Erbse: pea
Grüne Bohnen: green bean
Kidneybohne Konserve: kidney bean
Kichererbse Konserve: chickpea, garbanzo bean
Linsen: lentil
Avocado: avocado
Zitrone: lemon
Zitronensaft: lemon juice
Limette: lime
Limettensaft: lime juice
Orange: orange
Orangensaft: orange juice
Apfel: apple
Apfelmus: applesauce
Banane: banana
Ananas: pineapple
Ananas Konserve: pineapple rings, pineapple slices, pineapple chunks, crushed pineapple
Ananassaft: pineapple juice
Erdbeere: strawberry, strawberries
Heidelbeere: blueberry, blueberries
Himbeere: raspberry, raspberries
Rosine: raisin
Datteln: date, medjool date
Kokosmilch: coconut milk
Erdnussbutter: peanut butter
Erdnuss: peanut
Mandel: almond
Walnuss: walnut
Pekannuss: pecan
Cashew: cashew
Sesam: sesame seed
Chia: chia seed
Tahin: tahini`

const singular = (word: string) => (/[^s]s$/.test(word) ? word.slice(0, -1) : word)
const words = (text: string) => simplify(text).split(' ').filter(Boolean).map(singular)

const GERMAN = new Map(
  TABLE.split('\n').flatMap((line) => {
    const [german, english] = line.split(': ')
    return english.split(', ').map((name): [string, string] => [words(name).join(' '), german])
  }),
)

/** Words that say how a thing is cut, cooked or packed, not what it is. */
const DESCRIPTIONS = new Set(
  words(`a an of the fresh freshly dried dry ground grated shredded chopped minced diced sliced crushed peeled pitted cubed halved finely roughly thinly
    large medium small extra whole ripe raw cooked fully frozen canned cold warm hot melted softened unsalted salted packed lightly firmly
    organic boneless skinless bone in spiral cut lean low sodium reduced fat unsweetened toasted roasted stick optional`),
)

/** "Tablespoon", "oz" and the like: the line is English, so "paprika" is the spice. */
export const isEnglishUnit = (unit: string) => /^(cup|tablespoon|tb?sp?|teaspoon|tsp|ounce|oz|pound|lb|quart|pint|pinch|dash|can|jar|clove|slice)s?$/.test(simplify(unit))

/** "ground cloves" -> "Gewürznelken". Undefined unless every word is known, so nothing turns into a wrong food. */
export function germanName(name: string, englishUnit = false): string | undefined {
  const main = name.replace(/\(.*$/, '').split(/,|\s(?:and|or|plus|for|to taste)\b/)[0]
  const all = words(main)
  const core = all.filter((w) => !DESCRIPTIONS.has(w))
  if (englishUnit && core.join(' ') === 'paprika') return 'Paprikapulver'
  return GERMAN.get(all.join(' ')) ?? GERMAN.get(core.join(' '))
}
