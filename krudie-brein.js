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
    { id: "groep", re: /\b(groep|groot gezelschap|feest|verjaardag|bedrijfsfeest|privatiseren|privé|prive|group|party|private|birthday)\b/ },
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
    { id: "verhaal", re: /\b(over kruidtuin|wat is kruidtuin|vertel (iets )?over|concept|seizoen\w*|lokaal|local|about the restaurant)\b/ }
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
      prijs: "Lunch: drie gangen 49, vier gangen 65. Diner: vijf gangen 79. Kaas en dessert samen: +14. Alles staat onderaan de kaart.",
      adres: "Je zit bij Kruidtuin, Kortrijksesteenweg 27, 9000 Gent. Op wandelafstand van het centrum, net buiten de lage-emissiezone.",
      parking: "In de buurt is veel parkeerplaats, en je staat net buiten de lage-emissiezone.",
      tuin: "Achteraan ligt een tuin. Vraag het personeel of er buiten plaats is.",
      groep: "Met een grote groep komen? Op dinsdag en woensdag kan het restaurant privé vanaf 20 personen, op vrijdag en zaterdag enkel 's middags. Vraag het personeel of bel 09 311 99 89.",
      contact: "Bel 09 311 99 89 of mail info@kruidtuingent.be.",
      toilet: "Dat zegt het personeel je in één seconde, vraag het gerust 😊",
      wifi: "Voor de wifi vraag je het best even aan het personeel.",
      betalen: "Afrekenen doe je bij het personeel. Vraag hen gerust welke betaalmanieren kunnen.",
      ober: "Steek gerust even je hand op, het personeel komt meteen naar je toe.",
      werking: { lunch: "Bij de lunch kies je per gang één gerecht: dat is het menu van 3 gangen (€49). Staat er \"en/of\", dan mag je ook allebei nemen: neem je bij gang 2 de vis én het vlees, dan heb je 4 gangen (€65). Kaas in plaats van ijs kost € 8 extra, kaas én ijs € 14 extra.",
        diner: "Bij het diner krijg je alle 5 gangen (€79), je hoeft niets te kiezen. Enkel bij de laatste gang kies je ijs of kaas: kaas kost € 8 extra, kaas én ijs samen € 14 extra." },
      wie: "Ik ben Krudie, de AI-hulp van Kruidtuin 🌿 Ik ben geen mens: ik ken de kaart, de dranken en het restaurant, en ik draai gewoon op je eigen gsm. Voor alles wat ik niet weet, is het personeel er.",
      naam: "Ik heet Krudie, naar de kruidentuin 🌿",
      kan: "Ik pas de kaart aan aan je dieet of allergie, zoek een drank die past, vertel wat er in een gerecht zit, en weet hoe laat het is en wanneer we open zijn. Probeer maar: \"Ik eet geen vis\" of \"Wat is het dessert?\"",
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
      prijs: "Lunch: three courses 49, four courses 65. Dinner: five courses 79. Cheese and dessert: +14. It's all at the bottom of the menu.",
      adres: "You're at Kruidtuin, Kortrijksesteenweg 27, 9000 Ghent. Walking distance from the centre, just outside the low-emission zone.",
      parking: "There's plenty of parking nearby, just outside the low-emission zone.",
      tuin: "There's a garden at the back. Ask the staff if there's room outside.",
      groep: "Coming with a big group? On Tuesday and Wednesday the restaurant can go private from 20 guests, on Friday and Saturday for lunch only. Ask the staff or call 09 311 99 89.",
      contact: "Call 09 311 99 89 or email info@kruidtuingent.be.",
      toilet: "The staff will point you there in a second, just ask 😊",
      wifi: "For the wifi, best ask the staff.",
      betalen: "You pay with the staff. Ask them which payment methods work.",
      ober: "Just raise your hand, the staff will come right over.",
      werking: { lunch: "At lunch you pick one dish per course: that's the 3-course menu (€49). Where it says \"and/or\", you may take both: fish and meat at course 2 makes 4 courses (€65). Cheese instead of ice cream is € 8 extra, cheese and ice cream € 14 extra.",
        diner: "At dinner you get all 5 courses (€79), no need to choose. Only at the last course you pick ice cream or cheese: cheese is € 8 extra, cheese and ice cream together € 14 extra." },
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
    const werking = /\b(hoe werkt (het|dat|dit|de kaart|het menu|de lunch|het diner)|how does (it|this|the menu|lunch|dinner) work|supplement|kaas en (dessert|ijs)|cheese and (dessert|ice cream)|wat betekent|what does .* mean)\b/.test(z)
      || (overMenu && /\b(alle|allemaal|alles|keuze\w*|kiezen|kies|samenstel\w*|samengesteld|moet ik|mag ik|moeten we|mogen we|allebei|beide|alle 3|alle drie|of is (het|dat)|choose|choice|both|all of|pick|do i have to|can i have)\b/.test(z));
    if (werking) { ids.splice(0, ids.length, ...ids.filter(i => i !== "prijs" && i !== "kan")); ids.unshift("werking"); }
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
