/* Krudie · de hulp van Kruidtuin (gsm-ontwerp).
   Boven: wensen, de kaart (op maat) en dranken. Onder: de chat op 1/3 van het scherm, uitklapbaar.
   Elk antwoord komt uit vaste teksten of uit de kaart van de site zelf (index.html), nooit uit vrije tekst van een AI.
   Begrijpen gebeurt met trefwoorden (elk toestel) en, als de gast het aanzet, met Qwen in de eigen browser (kruidtuin-ai.js).
   Alles wordt getoond met textContent. */
(function () {
  "use strict";
  const M = window.KruidtuinMenu, AI = window.KruidtuinAI, B = window.KrudieBrein;
  const kies = a => Array.isArray(a) ? a[Math.floor(Math.random() * a.length)] : a;
  const $ = s => document.querySelector(s);
  const lijst = $(".berichten"), snel = $(".snel"), form = $(".invoer"), invoer = $("#kr-tekst"), status = $(".kop__status");
  const blad = $(".blad"), greep = $(".blad__greep"), podium = $(".podium");
  const sessie = { get(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} } };
  const rustig = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const wacht = ms => new Promise(ok => setTimeout(ok, rustig ? 0 : ms));
  const el = (tag, cls, tekst) => { const e = document.createElement(tag); if (cls) e.className = cls; if (tekst != null) e.textContent = tekst; return e; };
  sessie.set("kt-krudie-gezien", "1");

  /* ---------- het figuurtje (vaste tekening, geen gebruikerstekst) ---------- */
  const KR = '<svg viewBox="0 0 100 112" aria-hidden="true">' +
    '<ellipse cx="50" cy="106" rx="22" ry="4" fill="#0B0F0D" opacity=".12"/>' +
    '<g class="kr-lijf">' +
      '<path d="M50 98c0 5 3 8 8 9" stroke="#3F8A66" stroke-width="4" stroke-linecap="round" fill="none"/>' +
      '<g class="kr-arm kr-arm--l"><ellipse cx="13" cy="70" rx="7" ry="11" transform="rotate(35 13 70)" fill="#4FA27C"/></g>' +
      '<g class="kr-arm kr-arm--r"><ellipse cx="87" cy="70" rx="7" ry="11" transform="rotate(-35 87 70)" fill="#4FA27C"/></g>' +
      '<path d="M50 6C76 14 92 38 89 62 86 86 68 99 50 99S14 86 11 62C8 38 24 14 50 6z" fill="#6CBA96"/>' +
      '<path d="M50 6C32 14 18 34 18 56c0 10 3 19 9 26C16 74 11 62 11 62 8 38 24 14 50 6z" fill="#8FD0B1" opacity=".7"/>' +
      '<path d="M50 10v30M50 24l-9-7M50 30l9-7" stroke="#3F8A66" stroke-width="2.4" stroke-linecap="round" opacity=".55" fill="none"/>' +
      '<ellipse cx="29" cy="68" rx="6" ry="3.6" fill="#F3A26B" opacity=".6"/><ellipse cx="71" cy="68" rx="6" ry="3.6" fill="#F3A26B" opacity=".6"/>' +
      '<g class="kr-ogen"><ellipse cx="38" cy="57" rx="6" ry="7.6" fill="#0B0F0D"/><ellipse cx="62" cy="57" rx="6" ry="7.6" fill="#0B0F0D"/>' +
        '<circle cx="40.3" cy="54" r="2.3" fill="#fff"/><circle cx="64.3" cy="54" r="2.3" fill="#fff"/></g>' +
      '<path class="kr-mond" d="M44 70q6 5 12 0" stroke="#0B0F0D" stroke-width="2.8" stroke-linecap="round" fill="none"/>' +
      '<ellipse class="kr-mond-open" cx="50" cy="71.5" rx="4.2" ry="3.6" fill="#0B0F0D"/>' +
    '</g></svg>';
  document.querySelectorAll("[data-krudie]").forEach(n => { n.innerHTML = KR; });
  const kopAv = $(".kop__av");

  /* ---------- teksten ---------- */
  const Z = {
    nl: {
      intro: "Hallo! Ik ben Krudie, jouw hulp vandaag.",
      welkom: ["Hallo! Ik ben Krudie 🌿 Zeg wat je niet mag of niet wil, dan pas ik de kaart hierboven aan.", "Vraag me ook wat er in een gerecht zit, welke wijn past, hoe laat het is of wanneer we open zijn."],
      terug: "Welkom terug! Wat wil je nog weten?",
      denkt: "denkt na…", status: "Hulp van Kruidtuin", statusSlim: "✦ Slimme modus aan",
      titel: "Wat eten we vandaag?", titelOpMaat: "Jouw kaart op maat", kaartNu: "De kaart", kaartJij: "Jouw kaart",
      past: "Past", aanpassen: "Wordt aangepast", vragen: "Vraag het personeel",
      menuWens: "Hierboven staat de kaart. Zeg wat je niet mag of niet wil, dan pas ik ze aan.",
      samen: (wens, mo) => `Kaart aangepast voor ${wens}, ${mo === "lunch" ? "bij de lunch" : "bij het diner"}:`,
      pastZo: l => `✓ Past zo: ${l}.`, alles: "✓ Alles op de kaart past.",
      pastAan: l => `↻ De keuken maakt een aangepaste versie van: ${l}.`,
      navragen: l => `⚠ Eerst navragen: ${l}.`,
      en: " en ", weg: w => `Oké, "${w}" is eraf. De kaart is aangepast.`, leegNu: "Oké, alle wensen zijn eraf. Je ziet weer de gewone kaart.",
      tagAan: r => "↻ keuken past aan" + (r.length ? ": zonder " + r.join(", ") : ""), tagVraag: r => "⚠ " + r.join(" · "), weghalen: w => `${w} weghalen`,
      drankKlaar: "Ik zette een paar dranken voor je op de kaart, onder Drank.", drankTitel: "Drank", drank: "Dranken voor jou", geenDrank: "Daar vind ik geen drank voor op de kaart. Vraag het gerust aan het personeel.",
      noot: "Allergenen zijn een inschatting. Zeg ze altijd aan het personeel.",
      toon: "Toon op de website", reserveer: "Reserveer een tafel", bekijk: "Bekijk de kaart ↑",
      hallo: "Hallo! Waarmee kan ik helpen? Het menu, een allergie, wijn of de uren?",
      dank: "Graag gedaan! Nog iets? Of tik rechtsboven op Klaar.",
      dag: "Smakelijk! Ik breng je naar de website.",
      onbekend: ["Hmm, dat weet ik niet zeker. Ik ken de kaart, allergieën, de wijn en het restaurant. Voor de rest helpt het personeel je graag.", "Daar moet ik je het antwoord op schuldig blijven 🌿 Vraag het gerust aan het personeel, of vraag mij iets over de gerechten of de wijn.", "Dat is niet mijn blaadje. Ik help je met de kaart, allergieën en drank; voor iets anders is het personeel er."],
      opnieuw: "Oké, we beginnen opnieuw. Wat wil je weten?",
      tafelgenoot: "Jij drinkt geen alcohol, dus de wijn is voor je tafelgenoot. Vraag gerust naar de alcoholvrije dranken.",
      slimLaden: "Slimme modus laden", slimAan: "✦ Slimme modus staat aan, op je eigen toestel.", slimFout: "De slimme modus lukt niet op dit toestel. Ik begrijp je ook zo.",
      snel: ["Wat staat er op het menu?", "Ik ben zwanger", "Ik eet vegetarisch", "Notenallergie", "Witte wijn onder €50", "Geen alcohol, ik rijd", "Wat is het dessert?", "Hebben jullie een kindermenu?", "Tot hoe laat is de keuken open?"],
      begin: "Opnieuw", lunch: "Lunch", diner: "Diner", groter: "Chat groter maken", kleiner: "Chat kleiner maken", glas: " glas"
    },
    en: {
      intro: "Hi! I'm Krudie, your helper today.",
      welkom: ["Hi! I'm Krudie 🌿 Tell me what you can't or don't want to eat, and I'll adapt the menu above.", "Ask me what's in a dish, which wine fits, what time it is or when we're open."],
      terug: "Welcome back! What else would you like to know?",
      denkt: "thinking…", status: "Kruidtuin's helper", statusSlim: "✦ Smart mode on",
      titel: "What are we eating today?", titelOpMaat: "Your menu, tailored", kaartNu: "The menu", kaartJij: "Your menu",
      past: "Fits", aanpassen: "Will be adapted", vragen: "Ask the staff",
      menuWens: "The menu is up top. Tell me what you can't or don't want to eat and I'll adapt it.",
      samen: (wens, mo) => `Menu adapted for ${wens}, ${mo === "lunch" ? "at lunch" : "at dinner"}:`,
      pastZo: l => `✓ Fits as is: ${l}.`, alles: "✓ Everything on the menu fits.",
      pastAan: l => `↻ The kitchen makes an adapted version of: ${l}.`,
      navragen: l => `⚠ Check with the staff first: ${l}.`,
      en: " and ", weg: w => `Okay, "${w}" is removed. The menu is updated.`, leegNu: "Okay, all wishes are removed. You see the normal menu again.",
      tagAan: r => "↻ kitchen adapts" + (r.length ? ": without " + r.join(", ") : ""), tagVraag: r => "⚠ " + r.join(" · "), weghalen: w => `Remove ${w}`,
      drankKlaar: "I put a few drinks on the menu for you, under Drinks.", drankTitel: "Drinks", drank: "Drinks for you", geenDrank: "I can't find a drink for that on the list. Please ask the staff.",
      noot: "Allergens are an estimate. Always tell the staff.",
      toon: "Show on the website", reserveer: "Book a table", bekijk: "See the menu ↑",
      hallo: "Hi! How can I help? The menu, an allergy, wine or the hours?",
      dank: "You're welcome! Anything else? Or tap Done at the top right.",
      dag: "Enjoy your meal! I'll take you to the website.",
      onbekend: ["Hmm, I'm not sure about that. I know the menu, allergies, the wine and the restaurant. For anything else, the staff will gladly help.", "I'll have to pass on that one 🌿 Ask the staff, or ask me about the dishes or the wine."],
      opnieuw: "Okay, let's start over. What would you like to know?",
      tafelgenoot: "You don't drink alcohol, so the wine is for your companion. Just ask for the alcohol-free drinks.",
      slimLaden: "Loading smart mode", slimAan: "✦ Smart mode is on, on your own device.", slimFout: "Smart mode doesn't work on this device. I understand you anyway.",
      snel: ["What's on the menu?", "I'm pregnant", "I'm vegetarian", "Nut allergy", "White wine under €50", "No alcohol, I'm driving", "What's for dessert?", "Is there a kids' menu?", "Until when is the kitchen open?"],
      begin: "Start over", lunch: "Lunch", diner: "Dinner", groter: "Make chat bigger", kleiner: "Make chat smaller", glas: " glass"
    }
  };
  let taal = "nl"; // de site is Nederlandstalig; Krudie schakelt naar Engels zodra de gast Engels schrijft
  const t = () => Z[taal];

  /* ---------- de kaart lezen uit de website zelf ---------- */
  let kaart = { gerechten: [], dranken: [], menus: [] };
  const kaartKlaar = fetch("index.html").then(r => r.text()).then(html => {
    kaart = M.leesKaart(new DOMParser().parseFromString(html, "text/html"));
  }).catch(() => {});

  /* ---------- Krudie-toestanden ---------- */
  function plant(toestand) {
    document.querySelectorAll(".kr").forEach(p => { p.classList.remove("kr--denkt", "kr--praat", "kr--zwaai"); if (toestand) { void p.offsetWidth; p.classList.add("kr--" + toestand); } });
    status.textContent = toestand === "denkt" ? t().denkt : (AI && AI.actief() ? t().statusSlim : t().status);
    status.classList.toggle("is-denkt", toestand === "denkt");
  }

  /* ---------- het blad (chat) ---------- */
  function zetBlad(open) {
    blad.classList.toggle("is-open", open);
    greep.setAttribute("aria-expanded", String(open));
    greep.setAttribute("aria-label", open ? t().kleiner : t().groter);
    setTimeout(naarOnder, 460);
  }
  greep.addEventListener("click", () => { if (!gesleept) zetBlad(!blad.classList.contains("is-open")); });
  // vegen op het handvat: omhoog = groot, omlaag = klein
  let sleepY = null, sleepH = 0, gesleept = false;
  greep.addEventListener("pointerdown", e => { sleepY = e.clientY; sleepH = blad.getBoundingClientRect().height; gesleept = false; greep.setPointerCapture(e.pointerId); });
  greep.addEventListener("pointermove", e => {
    if (sleepY == null) return; const dy = e.clientY - sleepY;
    if (Math.abs(dy) > 6) { gesleept = true; blad.classList.add("sleept"); const max = $(".app").getBoundingClientRect().height - 80; blad.style.height = Math.min(max, Math.max(200, sleepH - dy)) + "px"; }
  });
  const loslaten = e => {
    if (sleepY == null) return; const dy = e.clientY - sleepY; sleepY = null;
    blad.classList.remove("sleept"); blad.style.height = "";
    if (gesleept) zetBlad(dy < -30 ? true : dy > 30 ? false : blad.classList.contains("is-open"));
    setTimeout(() => { gesleept = false; }, 0);
  };
  greep.addEventListener("pointerup", loslaten); greep.addEventListener("pointercancel", loslaten);

  /* ---------- chatberichten (kort) ---------- */
  const naarOnder = () => { lijst.scrollTop = lijst.scrollHeight; };
  function gast(tekst) { lijst.append(el("li", "msg msg--gast", tekst)); naarOnder(); }
  function typBericht() {
    const li = el("li", "msg msg--krudie"); const d = el("span", "typt"); d.append(el("i"), el("i"), el("i"));
    d.setAttribute("aria-label", "Krudie " + t().denkt); li.append(d); lijst.append(li); naarOnder(); plant("denkt"); return li;
  }
  async function typ(node, tekst) {
    if (rustig) { node.textContent = tekst; return; }
    const stap = Math.max(1, Math.ceil(tekst.length / 50));
    for (let i = 0; i <= tekst.length; i += stap) { node.textContent = tekst.slice(0, i); naarOnder(); await wacht(16); }
    node.textContent = tekst;
  }
  // regels: [{tekst}, {meld}, {knop:[label, fn]}]; de eerste regel komt in de plek van het typ-bericht
  async function zeg(regels, plek) {
    plant("praat");
    for (let i = 0; i < regels.length; i++) {
      const r = regels[i];
      let li = i === 0 && plek ? plek : null;
      if (r.knop) {
        if (li) li.remove();
        const k = el("li", "msg msg--knop"); const b = el("button", null, r.knop[0]); b.type = "button"; b.addEventListener("click", r.knop[1]); k.append(b); lijst.append(k); naarOnder(); continue;
      }
      if (!li) { li = el("li", "msg msg--krudie"); lijst.append(li); if (i) await wacht(260); }
      li.className = "msg msg--krudie" + (r.meld ? " msg--meld" : "");
      await typ(li, r.tekst || r.meld);
    }
    setTimeout(() => plant(null), 700);
  }

  /* ---------- podium: wensen, kaart, dranken ---------- */
  const podiumStaat = { chips: [], menu: null, moment: B ? B.standaardMoment(B.nu()) : "diner", dranken: [], tafelgenoot: false, geenDrank: false, drankGroep: null };
  const st = s => el("span", "st st--" + s, s === "past" ? t().past : s === "aanpassen" ? t().aanpassen : t().vragen);
  function neutraleKaart() {
    return ["lunch", "diner"].map(m => { const g = {}; kaart.gerechten.filter(x => x.moment === m).forEach(x => (g[x.gang] = g[x.gang] || []).push(x)); return { moment: m, gangen: Object.keys(g).sort((a, b) => a - b).map(k => ({ nr: Number(k), opties: g[k] })) }; });
  }
  const lijstje = a => a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + t().en + a[a.length - 1];
  function tekenKaart(nieuw) {
    const sec = $(".kaart"); sec.replaceChildren();
    const metStatus = !!podiumStaat.menu;
    const menus = (podiumStaat.menu || neutraleKaart()).filter(m => m.gangen.length);
    if (!menus.length) return;
    const metDrank = kaart.dranken.length > 0; // de drank staat altijd op de kaart
    if (!(metDrank && podiumStaat.moment === "drank") && !menus.some(m => m.moment === podiumStaat.moment)) podiumStaat.moment = menus[0].moment;
    sec.classList.toggle("is-op-maat", metStatus);
    // kop zoals de gedrukte kaart: grote K links, adres en uren rechts
    const kop = el("div", "kaart__kop");
    const titelRij = el("div", "kaart__titels");
    kop.append(titelRij, el("span", "kaart__k", "K"));
    const info = el("p", "kaart__info"); ["Kortrijksesteenweg 27", "B-9000 Gent", "09 311 99 89", "Lunch 12:00 - 14:00", "Diner 19:00 - 21:30"].forEach((r, i) => { if (i) info.append(document.createElement("br")); info.append(r); });
    kop.append(info); sec.append(kop);
    menus.forEach(m => {
      const b = el("button", "kaart__titel", m.moment === "lunch" ? t().lunch : t().diner); b.type = "button";
      b.setAttribute("aria-pressed", String(m.moment === podiumStaat.moment));
      b.addEventListener("click", () => { podiumStaat.moment = m.moment; tekenKaart(false); });
      titelRij.append(b);
    });
    if (metDrank) {
      const b = el("button", "kaart__titel", t().drankTitel); b.type = "button"; b.setAttribute("aria-pressed", String(podiumStaat.moment === "drank"));
      b.addEventListener("click", () => { podiumStaat.moment = "drank"; tekenKaart(false); }); titelRij.append(b);
    }
    if (podiumStaat.moment === "drank" && metDrank) {
      // groepen zoals op de drankkaart; "Voor jou" = wat Krudie voorstelde
      const GROEPEN = [["aperitief", "Aperitief"], ["zonder", taal === "en" ? "No alcohol" : "Zonder alcohol"], ["bier", taal === "en" ? "Beer" : "Bier"], ["fris", taal === "en" ? "Soft drinks" : "Fris"], ["schuim", taal === "en" ? "Bubbles" : "Schuim"], ["rose", "Rosé"], ["wit", taal === "en" ? "White" : "Wit"], ["rood", taal === "en" ? "Red" : "Rood"]];
      const voorJou = podiumStaat.dranken.length > 0;
      const groep = podiumStaat.drankGroep || (voorJou ? "voor" : "aperitief");
      const rij = el("div", "kaart__groepen");
      (voorJou ? [["voor", taal === "en" ? "For you" : "Voor jou"]] : []).concat(GROEPEN).forEach(([id, naam]) => {
        const b = el("button", "kaart__groep", naam); b.type = "button"; b.setAttribute("aria-pressed", String(id === groep));
        b.addEventListener("click", () => { podiumStaat.drankGroep = id; tekenKaart(false); }); rij.append(b);
      });
      sec.append(rij);
      const lijst = groep === "voor" ? podiumStaat.dranken.slice(0, 4) : kaart.dranken.filter(d => d.groep === groep);
      const kort = lijst.length > 12;
      const ul = el("ol", "kaart__drank");
      lijst.forEach(d => {
        const li = el("li"); const prijs = el("span", "nr", (d.glas != null ? d.glas + "/" + d.prijs : String(d.prijs)).replace(/\./g, ","));
        const kol = el("div", "gerecht"); kol.append(el("b", null, d.naam)); if (d.oms && !kort) kol.append(el("small", null, d.oms.split(/(?<=[.!])\s/)[0]));
        li.append(kol, prijs); ul.append(li);
      });
      sec.append(ul);
      if (podiumStaat.tafelgenoot && groep === "voor") sec.append(el("p", "kaart__noot", t().tafelgenoot));
      if (nieuw) { sec.classList.remove("is-nieuw"); void sec.offsetWidth; sec.classList.add("is-nieuw"); }
      pas(); return;
    }
    const m = menus.find(x => x.moment === podiumStaat.moment);
    const ol = el("ol");
    ol.className = "kaart__gangen";
    m.gangen.forEach(g => {
      const li = el("li"); const kol = el("div");
      g.opties.forEach((o, i) => {
        if (i) kol.append(el("p", "kaart__of", taal === "en" ? "and/or" : "en/of"));
        const d = el("div", "gerecht" + (metStatus ? " is-" + o.status : ""));
        const ex = (kaart.gerechten.find(x => x.naam === o.naam && x.moment === m.moment) || {}).extra;
        d.append(el("b", null, o.naam + (o.rest ? ", " + o.rest : "") + (ex ? " +" + String(ex.toFixed(1)).replace(".", ",") : "")));
        if (metStatus && o.status === "past") d.append(el("span", "tag tag--past", taal === "en" ? "✓ fits" : "✓ past"));
        if (metStatus && o.status === "aanpassen") d.append(el("span", "tag tag--aan", t().tagAan(o.redenen || [])));
        if (metStatus && o.status === "vragen") d.append(el("span", "tag tag--vraag", t().tagVraag(o.redenen || [])));
        kol.append(d);
      });
      li.append(kol); ol.append(li);
    });
    sec.append(ol);
    const voet = el("div", "kaart__voet");
    kaart.menus.filter(x => x.moment === m.moment).forEach(x => {
      const r = el("p", "kaart__prijs"); r.append(el("span", null, (x.extra ? "+" : "") + x.bedrag.toFixed(1).replace(".", ",")), el("b", null, x.label)); voet.append(r);
    });
    sec.append(voet);
    if (metStatus) sec.append(el("p", "kaart__noot", t().noot));
    if (nieuw) { sec.classList.remove("is-nieuw"); void sec.offsetWidth; sec.classList.add("is-nieuw"); }
    pas();
  }
  // de kaart is een vaste pagina: alles past erop, de letters worden kleiner tot het past (nooit scrollen)
  function pas() {
    const sec = $(".kaart"); if (!sec || !sec.clientHeight) return;
    let s = 1; sec.style.setProperty("--s", s);
    while (sec.scrollHeight > sec.clientHeight + 1 && s > 0.5) { s = Math.round((s - 0.04) * 100) / 100; sec.style.setProperty("--s", s); }
  }
  addEventListener("resize", () => pas());
  // wat er past, in woorden, voor het moment dat op de kaart staat
  function samenvatting(menu) {
    const m = menu.find(x => x.moment === podiumStaat.moment) || menu[0]; if (!m) return [];
    const past = [], aan = [], vraag = [];
    m.gangen.forEach(g => g.opties.forEach(o => {
      if (o.status === "past") past.push(o.naam);
      else if (o.status === "aanpassen") aan.push(o.naam);
      else vraag.push(o.naam + (o.redenen && o.redenen.length ? " (" + o.redenen.join(", ") + ")" : ""));
    }));
    const wens = enkel(podiumStaat.chips).map(c => c.tekst).join(" + ");
    const uit = [t().samen(wens || "jou", m.moment)];
    if (!aan.length && !vraag.length) uit.push(t().alles);
    else {
      if (past.length) uit.push(t().pastZo(lijstje(past)));
      if (aan.length) uit.push(t().pastAan(lijstje(aan)));
      if (vraag.length) uit.push(t().navragen(lijstje(vraag)));
    }
    return [uit.join("\n")];
  }
  // een wens wegtikken: de rest blijft gelden
  function haalWeg(chip) {
    if (!geheugen) return;
    const g = JSON.parse(JSON.stringify(geheugen));
    if (chip.veld === "alcohol") g.alcohol = "onbekend";
    else if (Array.isArray(g[chip.veld])) g[chip.veld] = g[chip.veld].filter(x => x !== chip.waarde);
    if (chip.veld === "dieet" && chip.waarde === "zwanger") g.alcohol = "onbekend";
    if (chip.veld === "dieet" && chip.waarde === "glutenvrij") g.vermijd = g.vermijd.filter(x => x !== "gluten");
    if (chip.veld === "dieet" && chip.waarde === "lactosevrij") g.vermijd = g.vermijd.filter(x => x !== "melk");
    if (chip.veld === "vermijd" && chip.waarde === "gluten") g.dieet = g.dieet.filter(x => x !== "glutenvrij");
    if (chip.veld === "vermijd" && chip.waarde === "melk") g.dieet = g.dieet.filter(x => x !== "lactosevrij");
    geheugen = M.sanitize(g); geheugen.taal = taal;
    const leeg = !geheugen.dieet.length && !geheugen.vermijd.length && geheugen.alcohol === "onbekend";
    if (leeg) { geheugen = null; Object.assign(podiumStaat, { chips: [], menu: null }); }
    else { const res = M.opMaat(kaart, Object.assign({}, geheugen, { drank: [], koppel: [], smaak: [], vraag: [], max_prijs: null, moment: [] })); podiumStaat.chips = res.chips.filter(c => ["dieet", "vermijd", "alcohol"].includes(c.veld)); podiumStaat.menu = res.menu.length ? res.menu : null; }
    tekenPodium(true); tekenSnel();
    rij = rij.then(() => zeg([{ tekst: leeg ? t().leegNu : t().weg(chip.tekst) }])).catch(() => {});
  }
  // "glutenvrij" en "geen gluten" zijn dezelfde wens: toon er één
  const enkel = chips => chips.filter(c => !(c.veld === "vermijd" && ((c.waarde === "gluten" && chips.some(x => x.waarde === "glutenvrij")) || (c.waarde === "melk" && chips.some(x => x.waarde === "lactosevrij")))));
  function tekenPodium(nieuw) {
    podiumStaat.chips = enkel(podiumStaat.chips);
    const w = $(".wensen"); w.replaceChildren();
    podiumStaat.chips.forEach(c => { const b = el("button", null, c.tekst + " ×"); b.type = "button"; b.setAttribute("aria-label", t().weghalen(c.tekst)); b.addEventListener("click", () => haalWeg(c)); w.append(b); });
    w.hidden = !podiumStaat.chips.length;
    tekenKaart(nieuw);
  }
  function toonPodium() { zetBlad(false); setTimeout(pas, 480); }

  /* ---------- naar de website ---------- */
  let meeTekst = [];
  function naarSite(hash) {
    if (meeTekst.length) sessie.set("kt-vraag", meeTekst.join(". ").slice(0, 300));
    document.body.classList.add("is-weg");
    setTimeout(() => { location.href = "index.html" + (hash || ""); }, rustig ? 0 : 560);
  }
  $(".klaar").addEventListener("click", () => naarSite(meeTekst.length ? "#opmaat" : ""));

  /* ---------- vraag beantwoorden ---------- */
  let geheugen = null; // wat Krudie onthoudt in dit gesprek: dieet, allergieën, alcohol
  const R = {
    hallo: /^(hallo|hoi|hey|hi|hello|goeiedag|goedendag|dag|yo|bonjour)\b/,
    dank: /\b(dank|merci|thanks|thank you|bedankt|top|super|perfect)\b/,
    klaar: /\b(klaar|dat is alles|dat was het|niets meer|nee dank|done|that'?s all|bye|doei|tot ziens|daag)\b/,
    menu: /\b(menu|kaart|eten|gerechten|gerecht|wat (is|zit|staat) er|wat serveren|what'?s on|food|dishes|eat)\b/,
    opnieuw: /\b(opnieuw|reset|start over)\b/
  };
  let rij = Promise.resolve(); // vragen na elkaar beantwoorden, er gaat er geen verloren
  function beantwoord(tekst) {
    tekst = String(tekst || "").slice(0, 300).trim(); if (!tekst) return;
    invoer.value = "";
    rij = rij.then(() => antwoord(tekst)).catch(() => {});
  }
  // de gast zit al in het restaurant: niet "bij je reservatie" maar "aan het personeel"
  const terPlekke = m => m.replace(/laat het weten bij je reservatie/g, "zeg het aan het personeel").replace(/zeg het bij je reservatie/g, "zeg het aan het personeel")
    .replace(/Bel even, dan/g, "Vraag het personeel, dan").replace(/mention it when you book and/g, "tell the staff and").replace(/mention it when you book/g, "tell the staff")
    .replace(/Give them a call to see what is possible/g, "Ask the staff what is possible");
  const ctx = {}; // waar het gesprek over ging, voor vragen als "en morgen?"
  async function antwoord(tekst) {
    gast(tekst);
    const plek = typBericht();
    const begin = performance.now();
    await kaartKlaar;
    const schoon = M.spreek ? M.spreek(tekst) : tekst; // "wa is er vo veggi" -> "wat is er voor veggie"
    const zin = M.norm ? M.norm(schoon) : schoon.toLowerCase();
    let w = M.trefwoorden(tekst);
    if (AI && AI.actief()) { const ai = await AI.wens(tekst); if (ai) w = M.samen(ai, w); }
    const andereTaal = w.taal !== taal; taal = w.taal;
    // het brein: klok, dag, uren, gerechten, kleine praat
    const brein = B ? B.begrijp(schoon, { taal, kaart, ctx, geenGerecht: !!(w.drank.length || w.koppel.length || w.smaak.length) }) : { ids: [], antwoorden: [] };
    // nadenken mag even duren: zo voelt het als een gesprek
    const denktijd = 650 + Math.min(900, tekst.length * 18) + Math.random() * 400;
    await wacht(Math.max(0, denktijd - (performance.now() - begin)));
    if (andereTaal) { tekenSnel(); tekenPodium(false); }

    if (R.opnieuw.test(zin)) {
      geheugen = null; meeTekst = []; Object.assign(podiumStaat, { chips: [], menu: null, dranken: [], tafelgenoot: false });
      tekenPodium(true); tekenSnel(); return zeg([{ tekst: t().opnieuw }], plek);
    }
    // wat over eten of drinken gaat (niet: "kindermenu", "tafel", "open")
    const etenWens = !!(w.dieet.length || w.vermijd.length || w.alcohol !== "onbekend");
    const drankWens = !!(w.drank.length || w.koppel.length || w.smaak.length);
    if (etenWens) { geheugen = M.samen(w, geheugen || M.trefwoorden("")); meeTekst.push(tekst); }
    if (R.klaar.test(zin) && !etenWens && !drankWens && !brein.ids.length) {
      await zeg([{ tekst: t().dag }], plek); plant("zwaai"); await wacht(1200); return naarSite(meeTekst.length ? "#opmaat" : "");
    }
    const regels = brein.antwoorden.map(a => ({ tekst: a }));

    if (etenWens || drankWens) {
      // de wens van nu, aangevuld met wat Krudie al weet (allergieën blijven gelden)
      const w2 = Object.assign({}, w, { vraag: [], max_prijs: drankWens ? w.max_prijs : null, moment: etenWens ? w.moment : [] });
      const nu = geheugen ? M.samen(w2, Object.assign({}, geheugen, { drank: [], koppel: [], smaak: [], vraag: [], max_prijs: null, moment: [] })) : w2;
      nu.taal = w.taal;
      if (!etenWens) meeTekst.push(tekst);
      const res = M.opMaat(kaart, nu);
      // Vraagt de gast zelf naar wijn of bier terwijl Krudie "geen alcohol" onthoudt (bv. zwanger)? Dan is die drank voor een tafelgenoot.
      const vraagtAlcohol = w.drank.some(d => ["wijn", "rood", "wit", "rose", "schuim", "bier", "aperitief"].includes(d)) && w.alcohol !== "nee";
      let tafelgenoot = false;
      if (vraagtAlcohol && nu.alcohol === "nee") {
        const voorAnder = M.opMaat(kaart, Object.assign({}, w2, { dieet: [], vermijd: [], alcohol: "onbekend" }));
        res.dranken = voorAnder.dranken; res.geenDrank = voorAnder.geenDrank; tafelgenoot = true;
      }
      if (geheugen) podiumStaat.chips = res.chips.filter(c => ["dieet", "vermijd", "alcohol"].includes(c.veld));
      if (etenWens && res.menu.length) { podiumStaat.menu = res.menu; if (w.moment.length === 1) podiumStaat.moment = w.moment[0]; }
      if (drankWens) { podiumStaat.drankGroep = null; podiumStaat.dranken = res.dranken; podiumStaat.tafelgenoot = tafelgenoot && res.dranken.length > 0; if (!etenWens && res.dranken.length) podiumStaat.moment = "drank"; }
      if (etenWens && podiumStaat.moment === "drank") podiumStaat.moment = w.moment.length === 1 ? w.moment[0] : B.standaardMoment(B.nu());
      tekenPodium(true); toonPodium();
      // enkel de meldingen over wat de gast NU zegt (niet elke keer opnieuw "vegetarisch kan")
      if (etenWens) M.opMaat(kaart, Object.assign({}, w2, { drank: [], koppel: [], smaak: [] })).meldingen.forEach(m => regels.push({ meld: terPlekke(m) }));
      if (etenWens && res.menu.length) samenvatting(res.menu).forEach(x => regels.push({ tekst: x }));
      if (drankWens) regels.push({ tekst: res.dranken.length ? t().drankKlaar : t().geenDrank });
      return zeg(regels, plek);
    }

    if (!regels.length) {
      if (R.menu.test(zin)) { toonPodium(); if (podiumStaat.menu) samenvatting(podiumStaat.menu).forEach(x => regels.push({ tekst: x })); else regels.push({ tekst: t().menuWens }); }
      else if (R.dank.test(zin)) regels.push({ tekst: t().dank });
      else if (R.hallo.test(zin)) regels.push({ tekst: t().hallo });
      else regels.push({ tekst: kies(t().onbekend) });
    }
    return zeg(regels, plek);
  }

  /* ---------- snelle vragen ---------- */
  function tekenSnel() {
    snel.replaceChildren();
    if (geheugen) { const b = el("button", null, "↺ " + t().begin); b.type = "button"; b.addEventListener("click", () => beantwoord(taal === "en" ? "start over" : "opnieuw")); snel.append(b); }
    t().snel.forEach(v => { const b = el("button", null, v); b.type = "button"; b.addEventListener("click", () => beantwoord(v)); snel.append(b); });
  }

  /* ---------- slimme modus ---------- */
  const slim = $(".slim"), slimKnop = $(".slim__knop"), slimStatus = $(".slim__status"), slimBalk = $(".slim__balk"), slimBalkI = $(".slim__balk i");
  async function zetSlimAan(auto) {
    if (!AI || AI.actief() || AI.bezig()) return;
    slimKnop.hidden = true; slimBalk.hidden = false; slimStatus.textContent = t().slimLaden + "…";
    const ok = await AI.start(p => { slimStatus.textContent = `${t().slimLaden}: ${p}%`; slimBalkI.style.width = p + "%"; });
    slimBalk.hidden = true;
    if (ok) { slimStatus.textContent = t().slimAan; plant(null); }
    else { slimStatus.textContent = t().slimFout; if (!auto) slimKnop.hidden = false; }
  }
  slimKnop.addEventListener("click", () => zetSlimAan(false));
  (AI ? AI.kan() : Promise.resolve(false)).then(ok => {
    if (!ok) return;
    slim.hidden = false;
    if (AI.eerderAan()) zetSlimAan(true);
  });

  /* ---------- koppelen ---------- */
  form.addEventListener("submit", e => { e.preventDefault(); beantwoord(invoer.value); });
  const weg = el("div", "weg"); weg.setAttribute("aria-hidden", "true"); document.body.append(weg);
  kaartKlaar.then(() => tekenPodium(false));
  tekenSnel();

  /* ---------- intro ---------- */
  const intro = $(".intro"), introKr = $(".intro__kr"), introTekst = $(".intro__tekst"), ballon = $(".intro__ballon");
  let binnen = false;
  async function naarBinnen(terug, vliegen) {
    if (binnen) return; binnen = true;
    document.body.classList.add("is-binnen");
    $(".app").removeAttribute("aria-hidden");
    if (vliegen && !rustig && introKr.animate) {
      // Krudie vliegt van het midden naar het rondje in de kop
      intro.classList.add("is-weg");
      const van = introKr.getBoundingClientRect(), naar = kopAv.getBoundingClientRect();
      kopAv.style.visibility = "hidden";
      const dx = (naar.left + naar.width / 2) - (van.left + van.width / 2), dy = (naar.top + naar.height / 2) - (van.top + van.height / 2), s = (naar.width - 8) / van.width;
      const vlucht = introKr.animate([
        { transform: "none" },
        { transform: `translate(${dx * .35}px, ${dy * .2 - 40}px) scale(${(1 + s) / 2}) rotate(-8deg)`, offset: .45 },
        { transform: `translate(${dx}px, ${dy}px) scale(${s})` }
      ], { duration: 750, easing: "cubic-bezier(.5,0,.2,1)", fill: "forwards" });
      await vlucht.finished.catch(() => {});
      kopAv.style.visibility = "";
    }
    document.body.classList.remove("is-intro");
    intro.classList.add("is-klaar");
    await wacht(350);
    if (terug) await zeg([{ tekst: t().terug }]);
    else await zeg([{ tekst: t().welkom[0] }, { tekst: t().welkom[1] }]);
    plant("zwaai");
    if (matchMedia("(pointer:fine)").matches) invoer.focus();
  }
  $(".intro__skip").addEventListener("click", () => naarBinnen(false, false));
  document.addEventListener("keydown", e => { if (!binnen && (e.key === "Escape" || e.key === "Enter")) naarBinnen(false, false); });

  (async () => {
    const terug = sessie.get("kt-krudie-intro") === "1";
    if (terug || rustig) { naarBinnen(terug, false); return; }
    sessie.set("kt-krudie-intro", "1");
    intro.classList.add("speelt");
    await wacht(2050);                       // cirkel opent, Krudie groeit, ogen gaan open
    if (binnen) return;
    introKr.classList.add("kr--zwaai");
    ballon.classList.add("is-zichtbaar");
    const zin = t().intro;
    for (let i = 0; i <= zin.length && !binnen; i++) { introTekst.textContent = zin.slice(0, i); await wacht(36); }
    await wacht(1100);
    naarBinnen(false, true);
  })();
})();
