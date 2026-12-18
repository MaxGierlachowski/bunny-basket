import type { Department, Food, Recipe } from './types.ts'

/**
 * Built in catalogue: everyday foods with typical values per 100 g, sorted by department.
 * Format per line: name; kcal; protein; carbs; fat. Ids are the slug of the name, so recipes can refer to them.
 */
const TABLE: Record<Department, string> = {
  'obst-gemuese': `Äpfel;52;0.3;14;0.2
Bananen;89;1.1;23;0.3
Birnen;57;0.4;15;0.1
Orangen;47;0.9;12;0.1
Zitronen;29;1.1;9;0.3
Weintrauben;69;0.7;18;0.2
Erdbeeren;32;0.7;8;0.3
Heidelbeeren;57;0.7;14;0.3
Avocado;160;2;9;15
Tomaten;18;0.9;3.9;0.2
Cherrytomaten;18;0.9;3.9;0.2
Gurke;15;0.7;3.6;0.1
Paprika;31;1;6;0.3
Zwiebeln;40;1.1;9;0.1
Rote Zwiebeln;40;1.1;9;0.1
Knoblauch;149;6.4;33;0.5
Ingwer;80;1.8;18;0.8
Karotten;41;0.9;10;0.2
Kartoffeln;77;2;17;0.1
Süßkartoffeln;86;1.6;20;0.1
Zucchini;17;1.2;3.1;0.3
Melanzani;25;1;6;0.2
Brokkoli;34;2.8;7;0.4
Karfiol;25;1.9;5;0.3
Champignons;22;3.1;3.3;0.3
Blattspinat;23;2.9;3.6;0.4
Salat;15;1.4;2.9;0.2
Rucola;25;2.6;3.7;0.7
Jungzwiebeln;32;1.8;7;0.2
Lauch;61;1.5;14;0.3
Sellerie;16;0.7;3;0.2
Kürbis;26;1;6.5;0.1
Petersilie;36;3;6;0.8
Basilikum;23;3.2;2.7;0.6
Schnittlauch;30;3.3;4.4;0.7
Limetten;30;0.7;11;0.2`,
  brot: `Vollkornbrot;220;8;41;1.5
Mischbrot;240;7;48;1.3
Semmeln;270;9;55;1.5
Kornspitz;260;10;46;3.5
Toastbrot;265;8;49;3.5
Weizentortillas;300;8;50;7
Wraps Vollkorn;290;9;46;7
Laugenbrezel;280;8;55;2`,
  feinkost: `Hummus;250;8;14;18
Pesto;450;5;6;45
Oliven;145;1;4;15
Feta;265;14;4;21
Mozzarella;250;18;1;19`,
  'fleisch-fisch': `Hühnerbrust;110;23;0;1.5
Putenschnitzel;105;24;0;1
Faschiertes Rind;250;18;0;20
Faschiertes gemischt;260;17;0;21
Schinken;110;19;1;3.5
Speck;400;14;0;38
Lachs;208;20;0;13
Thunfisch;116;26;0;1
Garnelen;85;18;0;1`,
  kuehlregal: `Milch;64;3.4;4.8;3.5
Haferdrink;45;1;6.5;1.5
Butter;740;0.7;0.6;82
Joghurt Natur;61;3.5;4.7;3.5
Griechisches Joghurt;120;5;4;10
Skyr;63;11;4;0.2
Magertopfen;72;12;4;0.3
Hüttenkäse;100;12;3;4.5
Gouda;356;25;0;28
Parmesan;400;35;0;29
Emmentaler;380;28;0;30
Frischkäse;250;6;3.5;24
Sauerrahm;160;3;4;15
Schlagobers;300;2.4;3;31
Tofu;120;13;2;7
Gnocchi;150;4;32;0.3
Frische Pasta;270;11;48;3.5`,
  eier: `Eier;155;13;1.1;11`,
  trocken: `Spaghetti;355;13;71;1.5
Penne;355;13;71;1.5
Vollkornnudeln;345;14;64;2.5
Reis;350;7;78;0.6
Basmatireis;350;8;77;0.9
Couscous;360;12;72;1.9
Bulgur;342;12;70;1.3
Quinoa;368;14;64;6
Rote Linsen;340;24;50;2
Kichererbsen getrocknet;364;19;61;6
Haferflocken;370;13;59;7
Mehl;340;10;71;1
Semmelbrösel;360;10;73;2
Walnüsse;654;15;14;65
Mandeln;579;21;22;50
Erdnussbutter;590;25;20;50`,
  konserven: `Kidneybohnen;95;7;13;0.5
Kichererbsen;120;7;16;2.5
Mais;80;2.9;15;1.2
Gehackte Tomaten;24;1.2;4;0.2
Passierte Tomaten;33;1.5;6;0.2
Tomatenmark;82;4.3;16;0.5
Kokosmilch;180;2;3;18
Thunfisch Dose;116;26;0;1
Gemüsesuppe Würfel;0;0;0;0`,
  backen: `Zucker;400;0;100;0
Backpulver;100;0;25;0
Germ;100;12;10;2
Kakao;380;20;10;22
Vanillezucker;400;0;100;0`,
  fruehstueck: `Müsli;370;10;62;7
Honig;304;0.3;82;0
Marmelade;240;0.4;60;0.1
Nussnougatcreme;540;6;57;31
Ahornsirup;260;0;67;0`,
  suesses: `Schokolade Zartbitter;550;8;35;40
Schokolade Milch;535;7;57;30
Kekse;480;6;68;20
Chips;540;6;50;34
Nüsse gesalzen;600;20;15;50`,
  getraenke: `Orangensaft;45;0.7;10;0.2`,
  tiefkuehl: `Beeren TK;45;1;8;0.3
Erbsen TK;80;5;11;0.4
Spinat TK;23;2.9;3.6;0.4
Pizza TK;250;10;30;10
Pommes TK;150;2.5;24;5`,
  drogerie: `Küchenrolle;0;0;0;0
Spülmittel;0;0;0;0`,
  aktion: '',
  sonstiges: `Olivenöl;884;0;0;100
Rapsöl;884;0;0;100
Salz;0;0;0;0
Pfeffer;250;10;64;3
Paprikapulver;280;14;54;13
Curry Pulver;325;14;55;14
Sojasauce;53;8;5;0.6
Senf;66;4;6;3.5
Ketchup;110;1.2;25;0.2
Essig;20;0;1;0
Gemüsebrühe;5;0.2;0.5;0.2`,
}

export const slug = (name: string) =>
  name.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

export const CATALOG: Food[] = Object.entries(TABLE).flatMap(([department, lines]) =>
  lines
    .split('\n')
    .filter(Boolean)
    .map((line) => {
      const [name, kcal, protein, carbs, fat] = line.split(';')
      return { id: slug(name), name, department: department as Department, per100: { kcal: +kcal, protein: +protein, carbs: +carbs, fat: +fat } }
    }),
)

const r = (id: string, name: string, servings: number, category: Recipe['category'], minutes: number, ingredients: [string, number][], steps: string[], extra: Partial<Recipe> = {}): Recipe => ({
  id,
  name,
  servings,
  category,
  minutes,
  ingredients: ingredients.map(([foodId, grams]) => ({ foodId, grams })),
  steps,
  ...extra,
})

/** A few recipes so the book is not empty on day one. Everyone can edit or delete them. */
export const STARTER_RECIPES: Recipe[] = [
  r('overnight-oats', 'Overnight Oats mit Beeren', 1, 'fruehstueck', 5, [['haferflocken', 60], ['skyr', 150], ['beeren-tk', 100], ['honig', 10]], [
    'Haferflocken, Skyr und einen Schuss Wasser in ein Glas geben und verrühren.',
    'Beeren darauf verteilen, mit Honig beträufeln.',
    'Über Nacht in den Kühlschrank stellen.',
  ]),
  r('linsencurry', 'Rotes Linsencurry', 4, 'alltag', 30, [['rote-linsen', 250], ['kokosmilch', 400], ['zwiebeln', 150], ['gehackte-tomaten', 400], ['ingwer', 20], ['curry-pulver', 10], ['reis', 250]], [
    'Zwiebel und Ingwer fein hacken und in etwas Öl anschwitzen.',
    'Currypulver kurz mitrösten, dann Linsen, Tomaten und Kokosmilch dazugeben.',
    'Etwa 20 Minuten köcheln lassen, bis die Linsen weich sind. Mit Salz abschmecken.',
    'Währenddessen den Reis nach Packung kochen und zum Curry servieren.',
  ]),
  r('chili-sin-carne', 'Chili sin Carne', 8, 'prep', 45, [['kidneybohnen', 800], ['mais', 300], ['paprika', 400], ['zwiebeln', 300], ['passierte-tomaten', 1000], ['paprikapulver', 10], ['reis', 500]], [
    'Zwiebeln und Paprika würfeln und in einem großen Topf anbraten.',
    'Gewürze kurz mitrösten, passierte Tomaten, Bohnen und Mais dazugeben.',
    '30 Minuten köcheln lassen und abschmecken.',
    'In Portionsboxen füllen. Hält 4 Tage im Kühlschrank oder 3 Monate eingefroren.',
  ], { freezable: true }),
  r('fruehstuecksburrito', 'Frühstücksburrito', 2, 'fruehstueck', 15, [['weizentortillas', 120], ['eier', 240], ['kidneybohnen', 100], ['gouda', 40], ['paprika', 80]], [
    'Eier verquirlen und in der Pfanne zu Rührei stocken lassen.',
    'Tortillas kurz erwärmen, Rührei, Bohnen, Paprika und Käse darauf verteilen.',
    'Einrollen und in der Pfanne von beiden Seiten kurz anbraten.',
  ]),
  r('pasta-pesto', 'Pasta mit Pesto und Tomaten', 2, 'alltag', 15, [['spaghetti', 200], ['pesto', 80], ['cherrytomaten', 200], ['parmesan', 30]], [
    'Spaghetti in Salzwasser bissfest kochen.',
    'Tomaten halbieren, mit Pesto unter die abgegossene Pasta mischen.',
    'Mit Parmesan servieren.',
  ]),
  r('huehnerbowl', 'Hühner Reis Bowl', 4, 'prep', 35, [['huehnerbrust', 600], ['basmatireis', 300], ['brokkoli', 500], ['karotten', 200], ['sojasauce', 40]], [
    'Reis nach Packung kochen.',
    'Hühnerbrust in Streifen schneiden und scharf anbraten, mit Sojasauce ablöschen.',
    'Brokkoli und Karotten 5 Minuten dämpfen.',
    'Alles auf vier Boxen aufteilen. Hält 3 Tage im Kühlschrank.',
  ]),
  r('topfen-beeren', 'Topfen mit Beeren', 1, 'snack', 3, [['magertopfen', 200], ['beeren-tk', 100], ['walnuesse', 15]], ['Topfen glatt rühren, Beeren und gehackte Walnüsse darüber geben.']),
  r('ofengemuese', 'Ofengemüse mit Feta', 2, 'alltag', 40, [['kartoffeln', 500], ['zucchini', 250], ['paprika', 200], ['rote-zwiebeln', 100], ['feta', 150], ['olivenoel', 20]], [
    'Ofen auf 200 °C vorheizen.',
    'Gemüse in Stücke schneiden, mit Öl, Salz und Paprikapulver mischen.',
    'Auf dem Blech 30 Minuten rösten, Feta darüber bröseln und 5 Minuten weiter backen.',
  ]),
]
