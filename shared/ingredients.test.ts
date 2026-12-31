import assert from 'node:assert/strict'
import { test } from 'node:test'
import { matchFood, parseIngredient } from './ingredients.ts'

test('parses amounts and units', () => {
  assert.deepEqual(parseIngredient('200 g Mehl'), { grams: 200, name: 'Mehl' })
  assert.deepEqual(parseIngredient('1,5 kg Kartoffeln'), { grams: 1500, name: 'Kartoffeln' })
  assert.deepEqual(parseIngredient('2 EL Olivenöl'), { grams: 30, name: 'Olivenöl' })
  assert.deepEqual(parseIngredient('1 Liter Milch'), { grams: 1000, name: 'Milch' })
  assert.deepEqual(parseIngredient('2 Eier'), { grams: 120, name: 'Eier' })
  assert.deepEqual(parseIngredient('Salz und Pfeffer'), { name: 'Salz und Pfeffer' })
})

test('reads fractions and mixed numbers', () => {
  assert.deepEqual(parseIngredient('1/2 TL Zucker'), { grams: 3, name: 'Zucker' })
  assert.deepEqual(parseIngredient('1½ EL Mehl'), { grams: 23, name: 'Mehl' })
  assert.deepEqual(parseIngredient('1 1/2 Zwiebeln'), { grams: 120, name: 'Zwiebeln' })
  assert.deepEqual(parseIngredient('1/4 Liter Milch'), { grams: 250, name: 'Milch' })
  assert.deepEqual(parseIngredient('2-3 EL Olivenöl'), { grams: 30, name: 'Olivenöl' })
})

test('reads English lines and gives them German names', () => {
  const lines: [string, string, number?][] = [
    ['1 bone-in spiral ham (fully cooked, 4.3 kg (9.5 pounds))', 'Schinken', 4300],
    ['12 ounces orange marmalade (1 jar)', 'Marmelade', 340],
    ['20 ounces pineapple rings (1 can, juice reserved)', 'Ananas Konserve', 567],
    ['ham drippings (from the pan)', 'ham drippings'],
    ['1 1/2 cups brown sugar', 'Brauner Zucker', 300],
    ['¼ cup honey', 'Honig', 83],
    ['1/2 teaspoon ground cloves', 'Gewürznelken', 3],
    ['1 teaspoon paprika', 'Paprikapulver', 5],
    ['2 tablespoon cornstarch', 'Mais Stärke', 30],
    ['2 large eggs', 'Ei', 120],
    ['salt and pepper to taste', 'Salz'],
  ]
  for (const [line, name, grams] of lines) assert.deepEqual(parseIngredient(line), grams ? { grams, name } : { name }, line)
})

test('pack sizes in brackets', () => {
  assert.equal(parseIngredient('2 (15 oz) cans kidney beans').grams, 851)
  assert.equal(parseIngredient('2 Dosen Tomaten (400 g)').grams, 800)
  assert.equal(parseIngredient('1 cup (125 g) flour').grams, 125)
  assert.equal(parseIngredient('2 lbs chicken (4 breasts, 8 oz)').grams, 907)
})

test('an English name with an unknown word stays as written', () => {
  assert.equal(parseIngredient('1 cup butter lettuce soup').name, 'butter lettuce soup')
})

test('matches foods by name', () => {
  assert.match(matchFood('1 Prise Salz'.replace(/^\S+ \S+ /, ''))?.name ?? '', /salz/i)
  assert.equal(matchFood('Xylophonbrei'), undefined)
  assert.equal(matchFood('1/2 cups brown sugar'), undefined)
})

test('an ingredient is the basic food, not a dish made of it', () => {
  const cases: [string, string][] = [
    ['rote Linsen', 'bls:H730000'], // Linse rot reif, not the Rote-Linsensuppe
    ['Linsen', 'bls:H725100'],
    ['rote Paprika', 'bls:G543100'],
    ['gelbe Paprika', 'bls:G542100'],
    ['rote Zwiebel', 'bls:G480100'],
    ['Zwiebeln, rot', 'bls:G480100'],
    ['weiße Bohnen', 'bls:H739400'],
    ['grüne Bohnen', 'bls:G710100'],
    ['frischer Spinat', 'bls:G211100'],
    ['Blattspinat', 'bls:G211100'],
    ['gehackte Tomaten', 'bls:G561100'],
    ['Tomaten', 'bls:G561100'],
    ['festkochende Kartoffeln', 'bls:K110100'],
    ['Brokkoli', 'bls:G312100'],
    ['Lauch', 'bls:G470100'],
    ['Sellerie', 'bls:G660100'],
    ['Faschiertes', 'bls:U020100'],
    ['Kidneybohnen', 'bls:H742100'],
    ['Paprika', 'bls:G543100'],
    ['Knoblauchzehe(n)', 'bls:G490100'],
    ['Hühnerbrust', 'bls:V4A6100'],
    ['Topfen', 'bls:M713700'],
    ['Haferflocken', 'bls:C133000'],
  ]
  for (const [name, id] of cases) assert.equal(matchFood(name)?.id, id, name)
})

test('an ingredient that names a dish or product still finds it', () => {
  assert.equal(matchFood('Linsensuppe')?.id, 'bls:X462513')
  assert.equal(matchFood('Pesto')?.id, 'bls:X3A7010')
  assert.equal(matchFood('Tomatensauce')?.id, 'bls:X321163')
  assert.equal(matchFood('Tomatenmark')?.id, 'bls:R160000')
})

test('raw or dry unless the ingredient says cooked or canned', () => {
  assert.equal(matchFood('Kichererbsen')?.id, 'bls:G770400')
  assert.equal(matchFood('gekochte Kichererbsen')?.id, 'bls:G770432')
  assert.equal(matchFood('Kichererbsen aus der Dose')?.id, 'bls:H720902')
})

test('the household\'s own food still comes first', () => {
  const own = { id: 'own-linsen', name: 'Rote Linsen Bio', source: 'own' as const, department: 'trocken' as const, per100: { kcal: 340, protein: 24, carbs: 50, fat: 2 } }
  assert.equal(matchFood('rote Linsen', [own])?.id, 'own-linsen')
})

test('words that change a food are never dropped: rather no food than a wrong one', () => {
  // Checked by hand against the BLS, calories included: undefined where the BLS has no such food
  const cases: [string, string | undefined][] = [
    ['grüner Tee', undefined],
    ['schwarzer Tee', undefined],
    ['geriebener Käse', undefined],
    ['getrocknete Pilze', 'bls:K718400'], // Steinpilz getrocknet, 270 kcal
    ['schwarze Bohnen', undefined],
    ['gemahlener Ingwer', undefined],
    ['vegane Butter', undefined],
    ['glutenfreies Mehl', undefined],
    ['Rindfleisch', undefined],
    ['getrocknete Tomaten', 'bls:G560400'],
    ['getrocknete Aprikosen', 'bls:F201400'],
    ['getrocknete Steinpilze', 'bls:K718400'],
    ['getrocknete Cranberries', 'bls:F414400'],
    ['gemahlene Mandeln', 'bls:H210400'],
    ['gemahlener Kümmel', undefined],
    ['gemahlener Zimt', undefined],
    ['gemahlener Pfeffer', undefined],
    ['gemahlene Haselnüsse', 'bls:H130400'],
    ['geräucherter Lachs', 'bls:T410600'],
    ['geräucherter Speck', 'bls:W411000'],
    ['geräucherter Tofu', undefined],
    ['eingelegte Gurken', undefined],
    ['eingelegte Paprika', undefined],
    ['vegane Margarine', undefined],
    ['veganer Käse', 'bls:Q590000'],
    ['laktosefreie Milch', 'bls:M114200'],
    ['glutenfreie Nudeln', 'bls:E612000'],
    ['roter Reis', undefined],
    ['schwarzer Reis', undefined],
    ['brauner Zucker', 'bls:S112000'],
    ['weißer Zucker', 'bls:S111000'],
    ['rote Bete', 'bls:G613100'],
    ['rote Rüben', 'bls:G613100'],
    ['gelbe Rüben', undefined],
    ['grüner Spargel', 'bls:G450100'],
    ['weißer Spargel', 'bls:G450100'],
    ['grüne Erbsen', 'bls:G760100'],
    ['grüne Paprika', 'bls:G541100'],
    ['rote Chili', undefined],
    ['schwarze Oliven', undefined],
    ['grüne Oliven', 'bls:H510802'],
    ['weiße Schokolade', 'bls:C532200'],
    ['rote Zwiebeln', 'bls:G480100'],
    ['rote Linsen', 'bls:H730000'],
    ['große Kartoffeln', 'bls:K110100'],
    ['kleine Zwiebeln', 'bls:G480100'],
    ['mittelgroße Karotten', 'bls:G620100'],
    ['reife Bananen', 'bls:F503100'],
    ['reife Avocado', 'bls:F502100'],
    ['frische Petersilie', 'bls:G250100'],
    ['frischer Ingwer', 'bls:R211200'],
    ['fein gehackte Zwiebeln', 'bls:G480100'],
    ['gewürfelte Tomaten', 'bls:G561100'],
    ['stückige Tomaten', 'bls:G561100'],
    ['mehlige Kartoffeln', 'bls:K110100'],
    ['Bio-Eier', undefined],
    ['Zwiebel(n), rot', 'bls:G480100'],
    ['Knoblauchzehe(n), gepresst', 'bls:G490100'],
    ['Mehl, Type 405', 'bls:C214100'],
    ['Butter, weich', 'bls:Q6A4000'],
    ['Ei(er), Größe M', 'bls:E111100'],
    ['Tomate(n), getrocknet, in Öl', 'bls:G567702'],
    ['Hähnchenbrustfilet, ohne Haut', 'bls:V416100'],
    ['Rinderhackfleisch', undefined],
    ['Lachsfilet', undefined],
    ['Räucherlachs', 'bls:T410600'],
    ['Hühnerschenkel', undefined],
    ['gelbe Linsen', undefined], // the BLS only has red lentils
  ]
  for (const [name, id] of cases) assert.equal(matchFood(name)?.id, id, name)
})

test('a dish only when the ingredient names it, preparation words before and after the noun', () => {
  const cases: [string, string | undefined][] = [
    ['zerlassene Butter', 'bls:Q6A4000'], // not "Rosenkohl gedünstet, mit zerlassener Butter"
    ['geschmolzene Butter', 'bls:Q6A4000'],
    ['grüner Salat', undefined], // not "Grüne-Bohnen-Salat"
    ['frische Kräuter', undefined], // not "Frischkäsezubereitung mit Kräutern"
    ['frische Hefe', 'bls:R459000'], // Backhefe frisch, 128 kcal, not Nährhefe
    ['Weißkraut', 'bls:G342100'],
    ['Rotkraut', 'bls:G341100'],
    ['Karotten, geraspelt', 'bls:G620100'],
    ['Karotten, gestiftelt', 'bls:G620100'],
    ['geraspelte Karotten', 'bls:G620100'],
    ['Zucchini, geraspelt', 'bls:G582100'],
    ['Gurke, gehobelt', 'bls:G520100'],
    ['Kartoffeln, gerieben', 'bls:K110100'],
    ['Zwiebeln, in Ringen', 'bls:G480100'],
    ['Zwiebel, gewürfelt', 'bls:G480100'],
    ['Tomaten, in Scheiben', 'bls:G561100'],
    ['Paprika, in Streifen', 'bls:G543100'],
    ['Kartoffeln, in Würfeln', 'bls:K110100'],
    ['Sellerie, in Würfeln', 'bls:G660100'],
    ['Lauch, in Ringe geschnitten', 'bls:G470100'],
    ['Butter, zerlassen', 'bls:Q6A4000'],
    ['Butter, geschmolzen', 'bls:Q6A4000'],
    ['Bananen, zerdrückt', 'bls:F503100'],
    ['zerdrückte Bananen', 'bls:F503100'],
    ['Avocado, zerdrückt', 'bls:F502100'],
    ['Kürbis, püriert', 'bls:G581100'],
    ['Petersilie, abgezupft', 'bls:G250100'],
    ['Knoblauch, fein gehackt', 'bls:G490100'],
    ['Schlagobers, flüssig', 'bls:M173900'],
    ['gehobelte Mandeln', 'bls:H210100'],
    ['Tomaten, getrocknet', 'bls:G560400'], // still the dried tomato, not the raw one
    ['Pilze, getrocknet', 'bls:K718400'],
    ['Lachs, geräuchert', 'bls:T410600'],
    ['Ingwer, gemahlen', undefined], // the powder is not in the BLS
    ['Joghurt, griechisch', undefined],
    ['Mais aus der Dose', 'bls:G570902'], // Zuckermais Konserve
  ]
  for (const [name, id] of cases) assert.equal(matchFood(name)?.id, id, name)
})

test('after the comma the noun is the food, the rest is preparation unless it makes another product', () => {
  const cases: [string, string | undefined][] = [
    ['Champignons, in Scheiben', 'bls:K701100'], // "champignons" and "champignon" have different stems
    ['Champignons, geviertelt', 'bls:K701100'],
    ['Zitrone, ausgepresst', 'bls:F601100'],
    ['Feta, zerbröselt', 'bls:M012200'],
    ['Spinat, tiefgekühlt', 'bls:G211100'],
    ['Erbsen, tiefgekühlt', 'bls:G760100'],
    ['Eier, hart gekocht', 'bls:E111100'],
    ['Eier, verquirlt', 'bls:E111100'],
    ['Schnittlauch, in Röllchen', 'bls:G081100'],
    ['Zwiebel, halbe', 'bls:G480100'],
    ['Knoblauch, angedrückt', 'bls:G490100'],
    ['Ingwer, daumengroß', 'bls:R211200'],
    ['Petersilie, glatte', 'bls:G250100'],
    ['Butter, kalt und in Flöckchen', 'bls:Q6A4000'],
    ['Zucchini, längs halbiert', 'bls:G582100'],
    ['Paprika, entkernt und in Würfeln', 'bls:G543100'],
    ['Kartoffeln, vorgekocht', 'bls:K110100'],
    ['Lauch, nur das Weiße', 'bls:G470100'],
    ['Basilikum, Blätter abgezupft', 'bls:G061000'],
    ['Orange, unbehandelt, Schale davon', 'bls:F603100'],
    ['Gurke, ungeschält', 'bls:G520100'],
    ['Brokkoli, in Röschen', 'bls:G312100'],
    ['Karfiol, in Röschen', 'bls:G311100'],
    ['Mozzarella, abgetropft', 'bls:M032100'],
    ['Parmesan, frisch gerieben', 'bls:M306400'],
    ['Speck, durchwachsen', 'bls:W412000'],
    ['Erdbeeren, geputzt und halbiert', 'bls:F301100'],
    ['Spinat, TK', 'bls:G211100'],
    ['Heidelbeeren, gefroren', 'bls:F304100'],
    ['tiefgefrorene Himbeeren', 'bls:F302100'], // freezing changes nothing before the noun either
    ['Hefe, frisch', 'bls:R459000'],
    // Words that make another product have to fit the food
    ['Pfeffer, frisch gemahlen', 'bls:R258100'], // ground pepper is the dried pepper
    ['Feigen, getrocknet', 'bls:F505400'],
    ['Lachs, geräuchert', 'bls:T410600'],
    ['Ingwer, kandiert', 'bls:S478100'],
    ['Milch, laktosefrei', 'bls:M114200'],
    ['Nudeln, glutenfrei', 'bls:E612000'],
    ['Zimt, gemahlen', undefined],
    ['Paprika, edelsüß, gemahlen', undefined], // no raw bell pepper for paprika powder
    ['Chili, getrocknet', undefined],
    ['Tofu, geräuchert', undefined],
    ['Gurken, eingelegt', undefined],
    ['Kokosmilch, light', undefined],
  ]
  for (const [name, id] of cases) assert.equal(matchFood(name)?.id, id, name)
})

test('the plural of nuts finds the nut, never chocolate with nuts', () => {
  const cases: [string, string][] = [
    ['Erdnüsse', 'bls:H110600'],
    ['geröstete Erdnüsse', 'bls:H110600'],
    ['Erdnüsse, gehackt', 'bls:H110600'],
    ['gesalzene Erdnüsse', 'bls:H110700'],
    ['Macadamianüsse', 'bls:H190100'],
    ['Paranüsse', 'bls:H180100'],
    ['Pekannüsse', 'bls:H160100'],
    ['Walnüsse', 'bls:H120100'],
    ['Haselnüsse', 'bls:H130100'],
    ['Cashewkerne', 'bls:H170100'],
    ['Erdnussbutter', 'bls:H880200'],
    ['Erdnussmus', 'bls:H110800'],
  ]
  for (const [name, id] of cases) assert.equal(matchFood(name)?.id, id, name)
})
