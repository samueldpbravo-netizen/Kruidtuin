/* Krudie · het brein.
   Begrijpt wat de gast vraagt (ook met tikfouten), kent de klok en de dag in Gent, de openingsuren per dag,
   de gerechten van de kaart en onthoudt waar het gesprek over ging ("en morgen?").
   Elk antwoord is een vaste zin of tekst van de kaart van de site zelf: nooit vrije tekst, dus niets om te misbruiken.
   Krudie staat op de QR-pagina: de gast zit al in het restaurant. Daarom geen reserveerknop en geen totaalprijzen. */
(function (root, maak) { const B = maak(); if (typeof module === "object" && module.exports) module.exports = B; else root.KrudieBrein = B; })(this, function () {
  "use strict";

  /* ---------- feiten van het restaurant (zelfde als de website) ---------- */
  const OPEN = { 2: 1, 3: 1, 5: 1, 6: 1 }; // 0 = zondag
  const LUNCH = { van: 720, tot: 840 };   // zoals op de kaart: lunch 12:00 - 14:00
  const DINER = { van: 1140, tot: 1290 };  // diner 19:00 - 21:30
  const DAG = { nl: ["zondag", "maandag", "dinsdag", "woensdag", "donderdag", "vrijdag", "zaterdag"], en: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] };
  const MAAND = { nl: ["januari", "februari", "maart", "april", "mei", "juni", "juli", "augustus", "september", "oktober", "november", "december"], en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"] };
  const ALLERGEEN = {
    nl: { noten: "noten", pinda: "pinda", schaaldieren: "schaaldieren", weekdieren: "weekdieren", vis: "vis", ei: "ei", melk: "melk", gluten: "gluten", sesam: "sesam", selderij: "selderij", mosterd: "mosterd", soja: "soja", lupine: "lupine", sulfiet: "sulfiet", kaas: "rauwmelkse kaas", rauw: "rauw vlees" },
    en: { noten: "nuts", pinda: "peanut", schaaldieren: "shellfish", weekdieren: "molluscs", vis: "fish", ei: "egg", melk: "milk", gluten: "gluten", sesam: "sesame", selderij: "celery", mosterd: "mustard", soja: "soy", lupine: "lupin", sulfiet: "sulphites", kaas: "raw-milk cheese", rauw: "raw meat" }
  };

  /* ---------- tijd in Gent ---------- */
  function nu(klok) {
    const d = klok ? new Date(klok) : new Date();
    try {
      const p = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Brussels", weekday: "short", day: "numeric", month: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(d);
      const g = t => (p.find(x => x.type === t) || {}).value;
      return { dag: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(g("weekday")), min: (parseInt(g("hour"), 10) % 24) * 60 + parseInt(g("minute"), 10), d: +g("day"), m: +g("month") - 1, j: +g("year") };
    } catch (e) { return { dag: d.getDay(), min: d.getHours() * 60 + d.getMinutes(), d: d.getDate(), m: d.getMonth(), j: d.getFullYear() }; }
  }
  const uu = m => String(Math.floor(m / 60) % 24).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");
  const duur = (m, taal) => { const u = Math.floor(m / 60), r = m % 60; if (taal === "en") return (u ? u + " h" : "") + (u && r ? " " : "") + (r ? r + " min" : ""); return (u ? u + " uur" : "") + (u && r ? " en " : "") + (r ? r + " minuten" : ""); };

  /* ---------- tekst begrijpen ---------- */
  const norm = s => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9€:' ]+/g, " ").replace(/\s+/g, " ").trim();
  function lev(a, b) {
    if (Math.abs(a.length - b.length) > 2) return 9;
    const v = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) { let vorig = v[0]; v[0] = i; for (let j = 1; j <= b.length; j++) { const t = v[j]; v[j] = Math.min(v[j] + 1, v[j - 1] + 1, vorig + (a[i - 1] === b[j - 1] ? 0 : 1)); vorig = t; } }
    return v[b.length];
  }
  // een woord "zit erin" als het er letterlijk staat, of met één tikfout (woorden van 5+ letters)
  function heeft(woorden, lijst) {
    return lijst.some(k => woorden.some(w => w === k || (k.length >= 5 && w.length >= 4 && (w.startsWith(k) || lev(w, k) <= (k.length >= 8 ? 2 : 1)))));
  }

  const INTENTIES = [
    { id: "tijd", re: /\b(hoe ?laat is het|hoeveel uur is het|welk uur is het|hoe laat zijn we|what time is it|whats the time|what is the time|the time now|tijd is het)\b/ },
    { id: "dag", re: /\b(welke dag|wat voor dag|welke datum|wat is de datum|de datum|datum vandaag|wat is het vandaag|what day|which day|what date|whats the date|today's date|todays date)\b/ },
    { id: "uren", re: /\b(open|opent|dicht|gesloten|sluit|sluiten|openingsuren|openingsuur|uren|wanneer.*(open|eten|lunch|diner)|tot hoe laat|vanaf hoe laat|hoe laat (open|dicht|begint|start|stopt|sluit|is de (lunch|keuken|diner))|keuken (is )?(nog )?(open|dicht|gesloten)|binnenkomen|laatste bestelling|hours|closed|closing|close|opening|last order|kitchen)\b/, kw: ["openingsuren"] },
    { id: "kinderen", re: /\b(kind|kinderen|kindje|kinder\w*|kids?|children|child|baby|peuter|kinderstoel|high ?chair|kleintjes?)\b/ },
    { id: "reserveren", re: /\b(reserv\w*|boeken|book(ing)?|tafel vastleggen)\b/ },
    { id: "prijs", re: /\b(prijs|prijzen|kost|kosten|duur|hoeveel betaal|hoeveel is het|price|prices|cost|how much|expensive)\b/ },
    { id: "adres", re: /\b(adres|waar (zijn|ligt|zit) (jullie|het restaurant|kruidtuin)|route|address|where are you|where is (it|the restaurant)|bus|tram|trein|station)\b/ },
    { id: "parking", re: /\b(parkeer\w*|parking|auto parkeren|car park)\b/ },
    { id: "tuin", re: /\b(tuin|terras|buiten (zitten|eten)|garden|terrace|outside)\b/ },
    { id: "groep", re: /\b(groep|groot gezelschap|bedrijfsfeest|privatiseren|privé|prive|group|private|met (zijn|ons) (\d+|tien|twaalf|twintig))\b/ },
    { id: "contact", re: /\b(telefoon|telefoonnummer|nummer|mail|e ?mail|contact|phone|call|email)\b/ },
    { id: "toilet", re: /\b(wc|toilet\w*|plee|restroom|bathroom|lavabo|sanitair)\b/ },
    { id: "wifi", re: /\b(wifi|wi fi|internet|wachtwoord|password|netwerk)\b/ },
    { id: "betalen", re: /\b(betalen|betaal|rekening|afrekenen|bancontact|payconiq|cash|contant|kaart betalen|pay|bill|check please|card)\b/ },
    { id: "ober", re: /\b(ober|obers|personeel|bediening|serveerster|kelner|waiter|waitress|staff|service)\b/ },
    { id: "wie", re: /\b(wie ben (je|jij)|wat ben (je|jij)|ben (je|jij) (een )?(robot|ai|mens|bot|echt|chatgpt)|who are you|what are you|are you (a )?(robot|bot|human|real|ai))\b/ },
    { id: "naam", re: /\b(hoe heet (je|jij)|je naam|jouw naam|your name)\b/ },
    { id: "kan", re: /\b(wat kan (je|jij)|wat weet (je|jij)|waarmee kan (je|jij)|help me|helpen|what can you|how can you help)\b/ },
    { id: "hoegaat", re: /\b(hoe gaat het|hoe is het met (je|jou)|alles goed|alles ok|how are you|hows it going)\b|^hoe is het$/ },
    { id: "grap", re: /\b(grap|grapje|mop|moppen|lach|joke|funny)\b/ },
    { id: "weer", re: /\b(het weer|wat voor weer|regent|regen|zonnig|weather|rain|raining)\b/ },
    { id: "chef", re: /\b(chef|kok|koks|wie kookt|keukenteam|cook)\b/ },
    { id: "leeftijd", re: /\b(hoe oud ben|how old are you)\b/ },
    { id: "verhaal", re: /\b(over kruidtuin|wat is kruidtuin|vertel (iets )?over (kruidtuin|het restaurant|jullie)|concept|seizoen\w*|lokaal|local|about the restaurant)\b/ },
    { id: "pairing", re: /\b(wijnarrangement|wijnpairing|pairing|wijn per gerecht|wijntjes per gerecht|wijnen per gerecht|aangepaste wijn\w*|wijnsuggestie\w*|wine pairing|matching wines?)\b/ },
    { id: "duur", re: /\b(hoe ?lang (duurt|zit|zitten|eten|ben je bezig)|duurt (het|de lunch|het diner|het menu|dat) lang|how long (does|will|is|do))\b/ },
    { id: "hond", re: /\b(hond|honden|hondje|dog|dogs|huisdier\w*)\b/ },
    { id: "toegang", re: /\b(rolstoel\w*|toegankelijk\w*|trappen|trap|lift|mindervalide|rollator|wheelchair|accessible|stairs)\b/ },
    { id: "bon", re: /\b(cadeaubon\w*|waardebon\w*|geschenkbon\w*|cadeau ?kaart|gift ?cards?|vouchers?)\b/ },
    { id: "afhalen", re: /\b(afhalen|afhaal|meenemen|take ?away|takeaway|leveren|levering|delivery|thuis ?bezorg\w*|doggy ?bag)\b/ },
    { id: "kleding", re: /\b(dresscode|dress code|kledij|wat (moet|zal) ik aan(doen|trekken)?|aankleden|what (to|should i) wear)\b/ },
    { id: "roken", re: /\b(roken|sigaret\w*|vapen|smoke|smoking)\b/ },
    { id: "bestellen", re: /\b(bestellen|bestelling|ik wil (graag )?(het|de|een) (menu|lunch|diner)|can i order|place an order|to order)\b/ },
    { id: "aanrader", re: /\b(wat raad (je|jij) (mij )?aan|aanrader\w*|aanraden|wat is (het )?lekker(st)?|wat moet ik nemen|wat zou (je|jij) nemen|specialiteit\w*|recommend\w*|what should i (take|order|get|have)|best dish)\b/ },
    { id: "honger", re: /\b(porties?|grote honger|veel honger|genoeg (eten|te eten)|word ik (genoeg )?vol|genoeg vol|zat worden|is het veel|portions?|very hungry|enough food)\b/ },
    { id: "vieren", re: /\b(verjaardag|jarig|verjaart|feestje|jubileum|iets te vieren|vieren|feest|party|taart|kaarsje|anniversary|birthday|celebrat\w*)\b/ },
    { id: "fooi", re: /\b(fooi|drinkgeld|tipping|do (i|we|you) tip|tip the)\b/ },
    { id: "klacht", re: /\b(duurt (zo )?lang|lang wachten|wachten al|komt niet|nog niet gekregen|klacht|klagen|vergeten|complain\w*|still waiting|taking (so )?long)\b/ },
    { id: "herkomst", re: /\b(waar komt|herkomst|afkomstig|bio|biologisch|organic|where (does|do) .* come from)\b/ },
    { id: "taal", re: /\b(spreek (je|jij)|welke talen|in het (engels|frans)|french|do you speak|parlez|spreek je engels)\b/ },
    { id: "privacy", re: /\b(onthoud (je|jij)|bewaar (je|jij)|privacy|mijn gegevens|luister (je|jij) mee|do you (store|save|remember|keep))\b/ },
    { id: "spullen", re: /\b(jas|jassen|vestiaire|garderobe|oplader|opladen|stopcontact|batterij|charger|coat|cloakroom|kinderwagen|buggy)\b/ },
    { id: "plaats", re: /\b(nog plaats|vrije tafel|plaats vrij|is het vol|volzet|walk ?in|zonder reservatie|binnenlopen|table (free|available))\b/ },
    { id: "uitlegVraag", re: /^(uitleg|meer uitleg|leg (eens |het |dat )?uit|wat bedoel (je|jij)( daarmee)?|ik snap (het|dat) niet|ik begrijp (het|dat) niet|explain|what do you mean|i don'?t understand)\??$/ }
  ];
  const GANG = [
    { id: "voorgerecht", re: /\b(voorgerecht|voorgerechten|eerste gang|starter|appetizer|entree)\b/ },
    { id: "hoofdgerecht", re: /\b(hoofdgerecht|hoofdgerechten|hoofdschotel|main( course)?)\b/ },
    { id: "dessert", re: /\b(dessert|desserts|nagerecht|nagerechten|toetje|zoet als dessert|sweet)\b/ },
    { id: "kaas", re: /\b(kaas|kazen|kaasbord|cheese)\b/ }
  ];
  const WANNEER = [
    { re: /\b(overmorgen|day after tomorrow)\b/, plus: 2 }, { re: /\b(morgen|tomorrow)\b/, plus: 1 },
    { re: /\b(vandaag|vanavond|vanmiddag|nu|straks|today|tonight|now|this evening)\b/, plus: 0 }
  ];
  const DAGWOORD = [["zondag", "sunday"], ["maandag", "monday"], ["dinsdag", "tuesday"], ["woensdag", "wednesday"], ["donderdag", "thursday"], ["vrijdag", "friday"], ["zaterdag", "saturday"]];

  function welkeDag(z, n) {
    for (let i = 0; i < 7; i++) if (DAGWOORD[i].some(w => new RegExp("\\b" + w + "s?\\b").test(z))) return { dag: i, plus: (i - n.dag + 7) % 7, genoemd: true };
    for (const w of WANNEER) if (w.re.test(z)) return { dag: (n.dag + w.plus) % 7, plus: w.plus, genoemd: true };
    return null;
  }

  /* ---------- woorden van de kaart uitgelegd (algemene kennis, geen beloftes over het restaurant) ---------- */
  const WOORD = [
    [["bearnaise"], "Béarnaise", "een warme saus van eidooier en boter, met dragon en sjalot.", "a warm sauce of egg yolk and butter, with tarragon and shallot."],
    [["frangipane"], "Frangipane", "een zachte amandelcrème, gebakken als vulling.", "a soft almond cream, baked as a filling."],
    [["viltwier"], "Viltwier", "een zacht groen zeewier met een frisse, zilte smaak.", "a soft green seaweed with a fresh, briny taste."],
    [["knolselder"], "Knolselder", "de knol van de selder: zacht en een beetje nootachtig.", "celeriac: the root of celery, soft and slightly nutty."],
    [["pommes anna"], "Pommes Anna", "dunne plakjes aardappel in laagjes met boter, krokant gebakken.", "thin slices of potato layered with butter and baked until crisp."],
    [["coquille", "coquilles", "sint jakobsschelp", "scallop"], "Coquille", "een sint-jakobsschelp: zachte, licht zoete schelpvrucht.", "a scallop: a soft, slightly sweet shellfish."],
    [["vlaswijting", "pollak"], "Vlaswijting", "een witte zeevis met stevig, mager vlees.", "pollack, a white sea fish with firm, lean flesh."],
    [["parelhoen", "guinea fowl"], "Parelhoen", "gevogelte, zoals kip maar met meer smaak.", "guinea fowl: poultry like chicken, with more flavour."],
    [["tartaar", "tartare"], "Tartaar", "fijngesneden rauw vlees, koud geserveerd.", "finely chopped raw meat, served cold."],
    [["bavette", "rundsbavette"], "Bavette", "een smaakvol, mals stuk rundvlees uit de buik.", "a flavourful, tender cut of beef from the belly (flank)."],
    [["duindoornbes", "duindoorn", "duindoornbessen"], "Duindoornbes", "kleine oranje bessen, fris en zuur.", "sea buckthorn: small orange berries, fresh and sour."],
    [["cox appel", "cox"], "Cox appel", "een zoetzure appelsoort.", "a sweet-sour apple variety."],
    [["veenbes", "veenbessen", "cranberry"], "Veenbes", "een cranberry: een kleine rode, zure bes.", "a cranberry: a small red, sour berry."],
    [["chutney"], "Chutney", "een zoetzure confituur van fruit of groenten met kruiden, lekker bij kaas.", "a sweet-sour jam of fruit or vegetables with spices, lovely with cheese."],
    [["witlof", "witloof"], "Witlof", "witloof: een licht bittere Belgische groente.", "Belgian endive: a slightly bitter vegetable."],
    [["rozemarijn"], "Rozemarijn", "een kruid met een frisse, harsige geur; hier in het ijs.", "rosemary, a herb with a fresh, piney scent; here in the ice cream."],
    [["cremant"], "Crémant", "een Franse bubbelwijn, gemaakt zoals champagne maar van buiten de Champagnestreek.", "a French sparkling wine, made like champagne but from outside the Champagne region."],
    [["sur lattes"], "Sur lattes", "de tijd dat een bubbelwijn liggend op de gist rijpt. Hoe langer, hoe fijner de bubbels.", "the time a sparkling wine ages lying on its yeast. The longer, the finer the bubbles."],
    [["dosage"], "Dosage", "het beetje suiker dat op het einde in een bubbelwijn gaat. Lage dosage = droger.", "the bit of sugar added at the end to a sparkling wine. Low dosage = drier."],
    [["brut nature", "zero dosage"], "Brut nature", "bubbels zonder toegevoegde suiker: heel droog.", "bubbles with no added sugar: very dry."],
    [["extra brut"], "Extra brut", "bubbels met heel weinig suiker: droger dan brut.", "bubbles with very little sugar: drier than brut."],
    [["brut"], "Brut", "droge bubbels.", "dry bubbles."],
    [["pet nat", "petillant naturel"], "Pet nat", "een natuurlijk licht bruisende wijn, vaak een beetje troebel.", "a naturally lightly sparkling wine, often a bit cloudy."],
    [["vermout", "vermouth"], "Vermout", "een wijn met kruiden, een beetje sterker, gedronken als aperitief.", "a wine with herbs, a bit stronger, drunk as an aperitif."],
    [["porto", "port"], "Porto", "een versterkte wijn uit Portugal. Tawny is rood en zacht-zoet, wit is droger.", "a fortified wine from Portugal. Tawny is red and mellow-sweet, white is drier."],
    [["sherry", "fino"], "Sherry fino", "een droge, lichte versterkte wijn uit Spanje.", "a dry, light fortified wine from Spain."],
    [["cynar"], "Cynar", "een bittere Italiaanse likeur met artisjok.", "a bitter Italian liqueur made with artichoke."],
    [["pastis"], "Pastis", "een anijsdrank uit Zuid-Frankrijk, je drinkt hem met water.", "an aniseed drink from the south of France, drunk with water."],
    [["picon"], "Picon vin blanc", "witte wijn met Picon, een bittere sinaasappellikeur.", "white wine with Picon, a bitter orange liqueur."],
    [["negroni"], "Negroni", "een cocktail van gin, rode vermout en Campari: bitter en sterk.", "a cocktail of gin, red vermouth and Campari: bitter and strong."],
    [["spritz", "cherry spritz"], "Cherry Spritz", "de huisgemaakte cocktail van Kruidtuin: zomerkersen, vodka en bubbels.", "Kruidtuin's homemade cocktail: summer cherries, vodka and bubbles."],
    [["kombucha"], "Kombucha", "gefermenteerde thee: licht bruisend, fris-zuur en zonder alcohol.", "fermented tea: lightly fizzy, fresh and sour, alcohol-free."],
    [["natuurwijn", "natuurwijnen", "natuurrose", "natural wine"], "Natuurwijn", "wijn gemaakt met zo weinig mogelijk toevoegingen.", "wine made with as few additions as possible."],
    [["amfoor", "amphora"], "Amfoor", "een grote kruik van klei waarin de wijn rijpt.", "a large clay jar in which the wine ages."],
    [["tannine", "tannines", "tannins"], "Tannine", "het droge, stroeve gevoel van rode wijn op je tong.", "the dry, grippy feeling red wine leaves on your tongue."],
    [["mineraal", "mineraliteit", "minerale"], "Mineraal", "een frisse, een beetje 'steenachtige' smaak in wijn.", "a fresh, slightly 'stony' taste in wine."],
    [["geuze"], "Geuze", "een Belgisch zuur bier, een mengsel van jonge en oude lambiek.", "a sour Belgian beer, a blend of young and old lambic."],
    [["sangiovese"], "Sangiovese", "de druif van de Chianti: rood fruit en frisse zuren.", "the Chianti grape: red fruit and fresh acidity."],
    [["gamay"], "Gamay", "de druif van de Beaujolais: licht, sappig en fruitig.", "the Beaujolais grape: light, juicy and fruity."],
    [["chenin"], "Chenin", "een witte druif uit de Loire: fris, met appel en honing.", "a white Loire grape: fresh, with apple and honey."],
    [["pinot noir"], "Pinot noir", "een rode druif voor lichte, elegante wijn.", "a red grape for light, elegant wine."],
    [["chardonnay"], "Chardonnay", "een witte druif, van fris tot vol en romig.", "a white grape, from fresh to full and creamy."],
    [["grenache"], "Grenache", "een rode druif uit het zuiden: zacht en fruitig.", "a red grape from the south: soft and fruity."],
    [["en of", "and or"], "En/of", "je mag één van de twee kiezen, of allebei nemen.", "you may choose one of the two, or take both."],
    [["supplement"], "Supplement", "wat je extra betaalt bovenop de menuprijs.", "what you pay extra on top of the menu price."],
    [["gang", "gangen"], "Een gang", "één gerecht in een menu. Na elke gang komt de volgende.", "one dish in a menu, served one after another."]
  ];
  const eu = p => String(p).replace(".", ",");
  function zoekWoorden(z) {
    const gevonden = [];
    WOORD.forEach(w => { if (w[0].some(k => new RegExp("\\b" + k + "\\b").test(z))) gevonden.push(w); });
    // "extra brut" en "brut nature" zijn meer specifiek dan "brut"
    return gevonden.filter(w => !(w[1] === "Brut" && gevonden.some(x => x[1] === "Extra brut" || x[1] === "Brut nature")) && !(w[1] === "Een gang" && gevonden.length > 1)).slice(0, 2);
  }

  /* ---------- zinnen ---------- */
  const kies = a => a[Math.floor(Math.random() * a.length)];
  const T = {
    nl: {
      tijd: (n) => kies([`Het is nu ${uu(n.min)}.`, `Het is ${uu(n.min)} in Gent.`]),
      dag: (n) => `Vandaag is het ${DAG.nl[n.dag]} ${n.d} ${MAAND.nl[n.m]} ${n.j}.`,
      vandaagNaam: ["vandaag", "morgen", "overmorgen"],
      dichtOp: (wanneer, volg) => `${wanneer} zijn we dicht. ${volg}`,
      volgende: (naam) => `We zijn weer open op ${naam}: lunch van 12:00 tot 14:00 en diner van 19:00 tot 21:30.`,
      openOp: (wanneer, za) => `${wanneer} zijn we open: lunch van 12:00 tot 14:00 en diner van 19:00 tot 21:30.`,
      voorLunch: m => `Over ${m} gaat de lunch open.`,
      lunchNu: (eind) => `Nu is het lunchtijd, de keuken loopt tot ${eind}.`,
      tussen: m => `De lunch is voorbij; het diner begint over ${m}, om 19:00.`,
      dinerNu: () => `Nu is het dinertijd, tot 21:30.`,
      naDiner: () => `Voor vandaag is de keuken dicht.`,
      week: "We zijn open op dinsdag, woensdag, vrijdag en zaterdag. Lunch van 12:00 tot 14:00, diner van 19:00 tot 21:30. Maandag, donderdag en zondag zijn we dicht.",
      feest: "Op feestdagen is er 's middags enkel de viergangenlunch.",
      kinderen: () => kies(["Een apart kindermenu staat niet op de kaart: de keuken werkt met een vast menu. Vraag het gerust aan het personeel, zij kijken samen met de keuken wat er kan voor de kleintjes.", "Er is geen kindermenu op de kaart, want Kruidtuin kookt een vast menu. Vraag het even aan het personeel: zij overleggen met de keuken wat er voor je kind kan."]),
      reserveren: "Je bent er al, dus je tafel is geregeld 😊 Wil je een volgende keer terugkomen? Vraag het aan het personeel of bel 09 311 99 89.",
      prijs: "Lunch: 3 gangen €49, 4 gangen €65. Diner: 5 gangen €79. Kaas in plaats van ijs: + €8, kaas én ijs: + €14.",
      adres: "Je zit bij Kruidtuin, Kortrijksesteenweg 27, 9000 Gent. Op wandelafstand van het centrum, net buiten de lage-emissiezone.",
      parking: "In de buurt is veel parkeerplaats, en je staat net buiten de lage-emissiezone.",
      tuin: "Achteraan ligt een tuin. Vraag het personeel of er buiten plaats is.",
      groep: "Met een grote groep komen? Op dinsdag en woensdag kan het restaurant privé vanaf 20 personen, op vrijdag en zaterdag enkel 's middags. Vraag het personeel of bel 09 311 99 89.",
      contact: "Bel 09 311 99 89 of mail info@kruidtuingent.be.",
      toilet: "Dat zegt het personeel je in één seconde, vraag het gerust 😊",
      wifi: "Voor de wifi vraag je het best even aan het personeel.",
      betalen: "Afrekenen doe je bij het personeel. Betalen kan contactloos, ook met Apple Pay.",
      ober: "Steek gerust even je hand op, het personeel komt meteen naar je toe.",
      werking: { lunch: "Lunch: je kiest zelf. 3 gangen (€49): bij elke gang één gerecht. 4 gangen (€65): bij gang 2 krijg je de vis én het vlees. Dessert: ijs, of kaas (+ €8), of allebei (+ €14).", diner: "Diner: je krijgt alle 5 gangen (€79) en hoeft niets te kiezen. Dessert: ijs, of kaas (+ €8), of allebei (+ €14)." },
      wie: "Ik ben Krudie, de AI-hulp van Kruidtuin 🌿 Ik ben geen mens: ik ken de kaart, de dranken en het restaurant, en ik draai gewoon op je eigen gsm. Voor alles wat ik niet weet, is het personeel er.",
      naam: "Ik heet Krudie, naar de kruidentuin 🌿",
      kan: "Ik pas de kaart aan aan je dieet of allergie, leg uit hoe het menu werkt en wat een woord op de kaart betekent, zoek een drank die past en ken de uren en prijzen. Probeer maar: \"Ik eet geen vis\", \"Wat is béarnaise?\" of \"Hoe werkt het menu?\"",
      hoegaat: () => kies(["Heel goed, dank je! Mijn blaadjes staan recht 🌿 En met jou? Waarmee kan ik helpen?", "Prima, dank je! Klaar om je te helpen met de kaart."]),
      grap: () => kies(["Waarom is basilicum nooit gestrest? Omdat het altijd thijm heeft. 🌿", "Wat zegt de ene kruid tegen de andere? \"Ik peter-selie altijd om jou!\" 🌱", "Ik zou een grap over sla maken, maar die is een beetje te slap. 🥬"]),
      weer: "Naar buiten kijken kan ik niet, maar binnen is het altijd goed weer 😊",
      chef: "De keuken kookt volgens het seizoen, met verse producten van lokale kweek. Wil je meer weten over een gerecht? Vraag het mij of het personeel.",
      leeftijd: "Ik ben net ontsproten 🌱",
      verhaal: "Kruidtuin is een lichte seizoenskeuken in Gent, met verse producten van lokale kweek. 's Middags en 's avonds is er een vast menu dat met het seizoen wisselt.",
      gerecht: (g, mo) => `${g.naam} (${mo}, gang ${g.gang}): ${g.rest || "vraag het personeel naar de bereiding"}.`,
      gerechtBeide: g => `${g.naam} staat op de lunch én het diner: ${g.rest || "vraag het personeel naar de bereiding"}.`,
      bevat: a => `Bevat vermoedelijk: ${a}.`,
      gang: (wat, mo, lijst) => `${wat} bij ${mo === "lunch" ? "de lunch" : "het diner"}: ${lijst}.`,
      gangNamen: { voorgerecht: "Het voorgerecht", hoofdgerecht: "Het hoofdgerecht", dessert: "Het dessert", kaas: "De kaas" },
      pairing: "Ja: bij de lunch serveren we aangepaste wijntjes per gerecht, bij het diner wijnsuggesties per gerecht. Vraag het personeel naar de prijs.",
      duur: "Een exacte tijd staat niet op de kaart. Moet je op een bepaald uur weg? Zeg het aan het personeel, dan houdt de keuken er rekening mee.",
      hond: "Of je hond mee mag, vraag je het best even aan het personeel.",
      toegang: "Dat vraag je het best even aan het personeel of via 09 311 99 89: zij helpen je graag binnen en aan tafel.",
      bon: "Voor een cadeaubon vraag je het personeel, of bel 09 311 99 89.",
      afhalen: "Kruidtuin kookt om hier te eten: afhalen of leveren staat niet op de kaart. Wil je iets meenemen van je bord? Vraag het gerust aan het personeel.",
      kleding: "Op de site staat geen dresscode. Twijfel je? Bel even 09 311 99 89.",
      roken: "Binnen roken mag niet in Belgische restaurants. Vraag het personeel waar je buiten even kan.",
      bestellen: "Bestellen doe je bij het personeel. Ik help je wel kiezen: vraag me wat er in een gerecht zit of welke wijn past.",
      aanrader: "Proef je graag alles? Neem bij de lunch 4 gangen: dan krijg je de vis én het parelhoen. Op de drankkaart staat de Cherry Spritz als aanrader: huisgemaakt met kersen, vodka en bubbels.",
      honger: "Het is een menu van kleinere gerechten na elkaar. Met grote honger neem je bij de lunch 4 gangen, of het diner van 5 gangen.",
      vieren: "Iets te vieren? Leuk! Zeg het aan het personeel, dan kijken zij wat er kan.",
      fooi: "Fooi is in België niet verplicht. Was het lekker, dan wordt een klein extraatje altijd gewaardeerd.",
      klacht: "Vervelend! Zeg het meteen aan het personeel, zij lossen het graag voor je op.",
      herkomst: "De keuken werkt met verse producten van lokale kweek, volgens het seizoen. Wil je weten waar iets precies vandaan komt? Vraag het personeel.",
      taal: "Ik spreek Nederlands en Engels. Schrijf gewoon in een van de twee.",
      privacy: "Ik onthoud je wensen alleen tijdens dit gesprek, op je eigen gsm. Ik stuur niets door en ik ken je naam niet.",
      spullen: "Vraag het even aan het personeel, zij helpen je graag.",
      plaats: "Of er nu nog een tafel vrij is, weet het personeel. Een volgende keer kan je reserveren via 09 311 99 89.",
      uitlegVraag: "Waarover wil je uitleg? Typ bijvoorbeeld: \"Hoe werkt het menu?\", \"Wat is béarnaise?\" of \"Wat is een crémant?\"",
      term: (woord, uitleg) => `${woord}: ${uitleg}`,
      geenKoffie: "Koffie of thee staat niet op de drankkaart van de site. Vraag het gerust aan het personeel.",
      geenWater: "Water staat niet op de drankkaart van de site. Vraag het personeel naar plat of bruisend water.",
      drankGevonden: l => `Op de drankkaart: ${l}.`,
      lunch: "lunch", diner: "diner", of: " of ", geenKaas: "Kaas staat nu niet apart op de kaart. Vraag het gerust aan het personeel."
    },
    en: {
      tijd: (n) => `It's ${uu(n.min)} in Ghent.`,
      dag: (n) => `Today is ${DAG.en[n.dag]}, ${MAAND.en[n.m]} ${n.d}, ${n.j}.`,
      vandaagNaam: ["today", "tomorrow", "the day after tomorrow"],
      dichtOp: (wanneer, volg) => `${wanneer} we're closed. ${volg}`,
      volgende: (naam) => `We're open again on ${naam}: lunch 12:00–14:00 and dinner 19:00–21:30.`,
      openOp: (wanneer, za) => `${wanneer} we're open: lunch 12:00–14:00 and dinner 19:00–21:30.`,
      voorLunch: m => `Lunch opens in ${m}.`,
      lunchNu: (eind) => `It's lunchtime now, the kitchen runs until ${eind}.`,
      tussen: m => `Lunch is over; dinner starts in ${m}, at 19:00.`,
      dinerNu: () => `It's dinner time now, open until 23:45.`,
      naDiner: () => `The kitchen is closed for today.`,
      week: "We're open Tuesday, Wednesday, Friday and Saturday. Lunch 12:00–14:00, dinner 19:00–21:30. Closed Monday, Thursday and Sunday.",
      feest: "On public holidays there's only the four-course lunch at noon.",
      kinderen: "There's no separate kids' menu: the kitchen works with a set menu. Just ask the staff, they'll check with the kitchen what's possible for little ones.",
      reserveren: "You're already here, so your table is sorted 😊 Want to come back another time? Ask the staff or call 09 311 99 89.",
      prijs: "Lunch: 3 courses €49, 4 courses €65. Dinner: 5 courses €79. Cheese instead of ice cream: + €8, cheese and ice cream: + €14.",
      adres: "You're at Kruidtuin, Kortrijksesteenweg 27, 9000 Ghent. Walking distance from the centre, just outside the low-emission zone.",
      parking: "There's plenty of parking nearby, just outside the low-emission zone.",
      tuin: "There's a garden at the back. Ask the staff if there's room outside.",
      groep: "Coming with a big group? On Tuesday and Wednesday the restaurant can go private from 20 guests, on Friday and Saturday for lunch only. Ask the staff or call 09 311 99 89.",
      contact: "Call 09 311 99 89 or email info@kruidtuingent.be.",
      toilet: "The staff will point you there in a second, just ask 😊",
      wifi: "For the wifi, best ask the staff.",
      betalen: "You pay with the staff. Contactless works, Apple Pay too.",
      ober: "Just raise your hand, the staff will come right over.",
      werking: { lunch: "Lunch: you choose. 3 courses (€49): one dish per course. 4 courses (€65): at course 2 you get both the fish and the meat. Dessert: ice cream, or cheese (+ €8), or both (+ €14).", diner: "Dinner: you get all 5 courses (€79), no need to choose. Dessert: ice cream, or cheese (+ €8), or both (+ €14)." },
      wie: "I'm Krudie, Kruidtuin's AI helper 🌿 I'm not a person: I know the menu, the drinks and the restaurant, and I run right on your own phone. For anything I don't know, the staff are here.",
      naam: "My name is Krudie, after the herb garden 🌿",
      kan: "I adapt the menu to your diet or allergy, find a drink that fits, tell you what's in a dish, and know the time and when we're open. Try: \"I don't eat fish\" or \"What's for dessert?\"",
      hoegaat: "Very well, thanks! Leaves up 🌿 And you? How can I help?",
      grap: () => kies(["Why is basil never stressed? It always has thyme. 🌿", "I'd tell you a joke about lettuce, but it's a bit limp. 🥬"]),
      weer: "I can't look outside, but in here the weather is always fine 😊",
      chef: "The kitchen cooks with the seasons, using fresh produce from local growers. Want to know about a dish? Ask me or the staff.",
      leeftijd: "I just sprouted 🌱",
      verhaal: "Kruidtuin is a light seasonal kitchen in Ghent, with fresh local produce. There's a set menu at lunch and dinner that changes with the seasons.",
      gerecht: (g, mo) => `${g.naam} (${mo}, course ${g.gang}): ${g.rest || "ask the staff how it's prepared"}.`,
      gerechtBeide: g => `${g.naam} is on both the lunch and dinner menu: ${g.rest || "ask the staff how it's prepared"}.`,
      bevat: a => `Probably contains: ${a}.`,
      gang: (wat, mo, lijst) => `${wat} at ${mo}: ${lijst}.`,
      gangNamen: { voorgerecht: "The starter", hoofdgerecht: "The main course", dessert: "Dessert", kaas: "Cheese" },
      pairing: "Yes: at lunch we serve matching wines per dish, at dinner wine suggestions per dish. Ask the staff about the price.",
      duur: "There's no exact time on the menu. Need to leave at a certain time? Tell the staff and the kitchen will keep it in mind.",
      hond: "Whether your dog can come in, best ask the staff.",
      toegang: "Best ask the staff or call 09 311 99 89: they'll gladly help you in and to your table.",
      bon: "For a gift voucher, ask the staff or call 09 311 99 89.",
      afhalen: "Kruidtuin cooks to eat here: takeaway or delivery isn't on the menu. Want to take something from your plate home? Just ask the staff.",
      kleding: "The website mentions no dress code. Not sure? Call 09 311 99 89.",
      roken: "Smoking indoors isn't allowed in Belgian restaurants. Ask the staff where you can step outside.",
      bestellen: "You order with the staff. I can help you choose: ask me what's in a dish or which wine fits.",
      aanrader: "Want to taste everything? Take 4 courses at lunch: you get both the fish and the guinea fowl. On the drinks list the Cherry Spritz is marked as a favourite: homemade with cherries, vodka and bubbles.",
      honger: "It's a menu of smaller dishes one after another. Very hungry? Take 4 courses at lunch, or the 5-course dinner.",
      vieren: "Something to celebrate? Lovely! Tell the staff and they'll see what's possible.",
      fooi: "Tipping isn't required in Belgium. If you enjoyed it, a little extra is always appreciated.",
      klacht: "Sorry about that! Tell the staff right away, they'll gladly sort it out.",
      herkomst: "The kitchen uses fresh produce from local growers, following the seasons. Want to know where something comes from exactly? Ask the staff.",
      taal: "I speak Dutch and English. Just write in either.",
      privacy: "I only remember your wishes during this chat, on your own phone. I don't send anything on and I don't know your name.",
      spullen: "Just ask the staff, they'll gladly help.",
      plaats: "Whether a table is free right now, the staff will know. Next time you can book at 09 311 99 89.",
      uitlegVraag: "What would you like explained? Try: \"How does the menu work?\", \"What is béarnaise?\" or \"What is crémant?\"",
      term: (woord, uitleg) => `${woord}: ${uitleg}`,
      geenKoffie: "Coffee or tea isn't on the website's drinks list. Just ask the staff.",
      geenWater: "Water isn't on the website's drinks list. Ask the staff for still or sparkling water.",
      drankGevonden: l => `On the drinks list: ${l}.`,
      lunch: "lunch", diner: "dinner", of: " or ", geenKaas: "Cheese isn't on the menu separately right now. Just ask the staff."
    }
  };

  /* ---------- antwoorden die de klok of de kaart nodig hebben ---------- */
  function uren(t, n, dagInfo) {
    if (!dagInfo) return [t.week];
    const en = t === T.en, dn = en ? DAG.en : DAG.nl, cap = x => x.charAt(0).toUpperCase() + x.slice(1);
    const wanneer = dagInfo.plus <= 2 ? cap(t.vandaagNaam[dagInfo.plus]) + " (" + dn[dagInfo.dag] + ")" : cap((en ? "on " : "op ") + dn[dagInfo.dag]);
    if (!OPEN[dagInfo.dag]) {
      let v = dagInfo.dag; for (let i = 1; i <= 7; i++) { v = (dagInfo.dag + i) % 7; if (OPEN[v]) break; }
      return [t.dichtOp(wanneer, t.volgende(dn[v]))];
    }
    const uit = [t.openOp(wanneer, dagInfo.dag === 6)];
    if (dagInfo.plus === 0) {
      const m = n.min;
      if (m < LUNCH.van) uit.push(t.voorLunch(duur(LUNCH.van - m, t === T.en ? "en" : "nl")));
      else if (m < LUNCH.tot) uit.push(t.lunchNu(uu(LUNCH.tot)));
      else if (m < DINER.van) uit.push(t.tussen(duur(DINER.van - m, t === T.en ? "en" : "nl")));
      else if (m < DINER.tot) uit.push(t.dinerNu());
      else uit.push(t.naDiner());
    }
    return uit;
  }
  function allergenen(g, taal) { const a = ALLERGEEN[taal]; return (g.tags || []).filter(x => a[x]).map(x => a[x]).join(", "); }
  function zoekGerecht(z, kaart) {
    const woorden = z.split(" ");
    let best = null, score = 0;
    (kaart.gerechten || []).forEach(g => {
      const naamW = norm(g.naam).split(" ").filter(w => w.length >= 4 && !["van", "met", "selectie"].includes(w));
      if (!naamW.length) return;
      const raak = naamW.filter(w => heeft(woorden, [w])).length;
      const s = raak / naamW.length;
      if (raak && s > score) { score = s; best = g; }
    });
    if (!best) return [];
    // hetzelfde gerecht kan op lunch én diner staan: geef beide
    return (kaart.gerechten || []).filter(g => norm(g.naam) === norm(best.naam));
  }
  function standaardMoment(n) { return n.min >= 16 * 60 ? "diner" : "lunch"; }
  function gangAntwoord(soort, t, taal, kaart, moment) {
    const gs = (kaart.gerechten || []).filter(g => g.moment === moment);
    if (!gs.length) return null;
    const nrs = [...new Set(gs.map(g => g.gang))].sort((a, b) => a - b);
    let kies2;
    if (soort === "voorgerecht") kies2 = gs.filter(g => g.gang === nrs[0]);
    else if (soort === "dessert") kies2 = gs.filter(g => g.gang === nrs[nrs.length - 1] && !(g.tags || []).includes("kaas"));
    else if (soort === "kaas") { kies2 = gs.filter(g => (g.tags || []).includes("kaas")); if (!kies2.length) return t.geenKaas; }
    else kies2 = gs.filter(g => g.gang === nrs[nrs.length - 2]);
    if (!kies2.length) return null;
    const lijst = kies2.map(g => g.naam + (g.rest ? " (" + g.rest + ")" : "")).join(t.of);
    return t.gang(t.gangNamen[soort], moment === "lunch" ? t.lunch : t.diner, lijst);
  }

  /* ---------- hoofdfunctie ---------- */
  // ctx: { vorige: id van het vorige onderwerp } — wordt bijgewerkt
  function begrijp(tekst, opties) {
    const o = opties || {}, taal = o.taal === "en" ? "en" : "nl", t = T[taal], kaart = o.kaart || { gerechten: [] }, ctx = o.ctx || {};
    const n = nu(o.klok), z = norm(tekst), woorden = z.split(" ");
    const ids = INTENTIES.filter(i => i.re.test(z) || (i.kw && heeft(woorden, i.kw))).map(i => i.id);
    // geen dag genoemd: "openingsuren" = de hele week, "tot hoe laat is de keuken open" = vandaag (de gast zit al aan tafel)
    const genoemd = welkeDag(z, n);
    const dagInfo = genoemd || (/\b(openingsuren|openingsuur|uren|hours|opening times|welke dagen|which days|wanneer|when)\b/.test(z) ? null : { dag: n.dag, plus: 0 });
    // "en morgen?" / "en zaterdag?" na een vraag over de uren
    if (!ids.length && genoemd && ctx.vorige === "uren" && woorden.length <= 4) ids.push("uren");
    // "is het vandaag open" zonder het woord open: "zijn jullie er morgen?"
    if (ids.includes("tijd") && ids.includes("uren") && !/\b(hoe ?laat is het|what time is it)\b/.test(z)) ids.splice(ids.indexOf("tijd"), 1);
    if (ids.includes("dag") && ids.includes("uren")) ids.splice(ids.indexOf("dag"), 1);
    if (ids.includes("weer") && ids.includes("hoegaat")) ids.splice(ids.indexOf("hoegaat"), 1);
    // hoe het menu werkt: alles kiezen of één per gang? wat betekent +8 en +14?
    const overMenu = /\b(menu|menus|gang|gangen|lunch|diner|dinner|gerecht\w*|en of|courses?|course|kaart|keuzes?)\b/.test(z);
    let werking = /\b(hoe werkt (het|dat|dit|de kaart|het menu|de lunch|het diner)|how does (it|this|the menu|lunch|dinner) work|supplement|kaas en (dessert|ijs)|cheese and (dessert|ice cream)|wat betekent|what does .* mean)\b/.test(z)
      || (overMenu && /\b(alle|allemaal|alles|keuze\w*|kiezen|kies|samenstel\w*|samengesteld|moet ik|mag ik|moeten we|mogen we|allebei|beide|alle 3|alle drie|of is (het|dat)|choose|choice|both|all of|pick|do i have to|can i have)\b/.test(z));
    // een woord van de kaart uitleggen: "wat is béarnaise", "wat betekent sur lattes", of enkel het woord
    const vraagtUitleg = /\b(wat is|wat zijn|wat betekent|betekenis|wat wil zeggen|wat bedoel\w*|leg uit|leg \w+ uit|uitleg|uitleggen|what is|what are|what does|meaning|explain)\b/.test(z);
    const MENUWOORD = ["En/of", "Supplement", "Een gang"];
    let ws0 = (vraagtUitleg || woorden.length <= 3) ? zoekWoorden(z) : [];
    if (!vraagtUitleg) ws0 = ws0.filter(w => !MENUWOORD.includes(w[1]));
    if (ws0.some(w => !MENUWOORD.includes(w[1]))) { werking = false; ws0 = ws0.filter(w => !MENUWOORD.includes(w[1])); }
    else if (werking) ws0 = [];
    if (ids.includes("aanrader") && /\b(wijn\w*|drank\w*|drink\w*|wine|bier|beer|cocktail\w*|aperitief)\b/.test(z)) ids.splice(ids.indexOf("aanrader"), 1);
    if (werking) { ids.splice(0, ids.length, ...ids.filter(i => i !== "prijs" && i !== "kan")); ids.unshift("werking"); }
    if (ids.includes("plaats")) ids.splice(0, ids.length, ...ids.filter(i => i !== "reserveren"));
    const uit = [];
    ids.forEach(id => {
      if (id === "tijd") uit.push(t.tijd(n));
      else if (id === "dag") { uit.push(t.dag(n)); uit.push(...uren(t, n, { dag: n.dag, plus: 0 }).slice(0, 1)); }
      else if (id === "werking") {
        const mo = /\b(lunch|middag|noon)\b/.test(z) ? "lunch" : /\b(diner|dinner|avond|vanavond|tonight)\b/.test(z) ? "diner" : null;
        if (mo) uit.push(t.werking[mo]); else uit.push(t.werking.lunch, t.werking.diner);
      }
      else if (id === "uren") { uit.push(...uren(t, n, dagInfo)); if (!dagInfo && /feestdag|holiday|kerst|christmas|nieuwjaar|new year/.test(z)) uit.push(t.feest); }
      else if (t[id]) uit.push(typeof t[id] === "function" ? t[id](n) : t[id]);
    });
    // vragen over een gerecht of een gang
    const moment = /\b(lunch|middag|noon)\b/.test(z) ? "lunch" : /\b(diner|dinner|avond|vanavond|tonight)\b/.test(z) ? "diner" : standaardMoment(n);
    const gang = GANG.find(g => g.re.test(z));
    const wilWeten = /\b(wat is|wat zit|wat zijn|wat eten|wat hebben|wat krijg|hoe is|vertel|bevat|zit er|ingredient|allergeen|allergenen|what is|whats|what's|tell me|contains|in the|what do you|is er)\b/.test(z) || /\?$/.test(String(tekst).trim());
    // een woord van de kaart uitleggen: "wat is béarnaise", "wat betekent sur lattes", of enkel het woord
    if (ws0.length && !ids.includes("uitlegVraag")) {
      const ws = ws0;
      if (ws.length) { ws.forEach(w => uit.unshift(t.term(w[1], taal === "en" ? w[3] : w[2]))); ids.push("woord"); }
    }
    // koffie, thee, water: staat het op de drankkaart?
    if (/\b(koffie|thee|espresso|cappuccino|latte|coffee|tea)\b/.test(z) && !werking) {
      const d = (kaart.dranken || []).filter(x => /koffie|thee|espresso|cappuccino|coffee|tea\b/i.test(x.naam)).slice(0, 4);
      uit.push(d.length ? t.drankGevonden(d.map(x => x.naam + " €" + eu(x.prijs)).join(", ")) : t.geenKoffie); ids.push("koffie");
    } else if (/\b(water|plat water|bruiswater|spuitwater|kraantjeswater)\b/.test(z) && !werking) {
      const d = (kaart.dranken || []).filter(x => /\bwater\b/i.test(x.naam)).slice(0, 3);
      uit.push(d.length ? t.drankGevonden(d.map(x => x.naam + " €" + eu(x.prijs)).join(", ")) : t.geenWater); ids.push("water");
    }
    // een drank op naam ("hebben jullie Negroni?", "hoeveel kost de Grey Goose")
    if (!o.geenGerecht && !werking && !ids.includes("koffie") && !ids.includes("water")) {
      const generiek = ["domaine", "chateau", "wijn", "wine", "rood", "wit", "rose", "glas", "fles", "gin", "vodka", "tonic", "porto", "champagne", "vermouth", "witte", "rode", "reserve", "extra", "sherry", "fino"];
      const raak = (kaart.dranken || []).filter(d => norm(d.naam.split(/,\s+/)[0]).split(" ").filter(w => w.length >= 5 && !generiek.includes(w)).some(w => woorden.includes(w)));
      if (raak.length && raak.length <= 3) { uit.push(t.drankGevonden(raak.map(d => d.naam.split(/,\s+/)[0] + (d.glas != null ? " (glas €" + eu(d.glas) + ", fles €" + eu(d.prijs) + ")" : " €" + eu(d.prijs)) + (d.oms ? ": " + d.oms : "")).join(" · "))); ids.push("drank"); }
    }
    if (werking) { if (ids.length) ctx.vorige = ids[0]; return { ids, antwoorden: uit, moment: standaardMoment(n), nu: n }; }
    if (gang && !ids.length) { const a = gangAntwoord(gang.id, t, taal, kaart, moment); if (a) { uit.push(a); ids.push("gang"); } }
    if (!o.geenGerecht && (!ids.length || wilWeten)) {
      const gs = zoekGerecht(z, kaart);
      if (gs.length && (wilWeten || woorden.length <= 3)) {
        const g = gs.find(x => x.moment === moment) || gs[0];
        if (gs.length > 1) uit.push(t.gerechtBeide(g));
        else uit.push(t.gerecht(g, g.moment === "lunch" ? t.lunch : t.diner));
        const a = allergenen(g, taal); if (a) uit.push(t.bevat(a));
        ids.push("gerecht");
      }
    }
    if (ids.length) ctx.vorige = ids[0];
    return { ids, antwoorden: uit, moment: standaardMoment(n), nu: n };
  }

  return { begrijp, nu, norm, standaardMoment, _T: T };
});
