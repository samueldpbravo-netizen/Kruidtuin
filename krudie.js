/* Krudie · de hulp van Kruidtuin.
   Elk antwoord komt uit vaste teksten of uit de kaart van de site zelf (index.html), nooit uit vrije tekst van een AI.
   Begrijpen gebeurt met trefwoorden (elk toestel) en, als de gast het aanzet, met Qwen in de eigen browser (kruidtuin-ai.js).
   Alles wordt getoond met textContent. */
(function () {
  "use strict";
  const M = window.KruidtuinMenu, AI = window.KruidtuinAI;
  const $ = s => document.querySelector(s);
  const lijst = $(".berichten"), snel = $(".snel"), form = $(".invoer"), invoer = $("#kr-tekst"), status = $(".kop__status");
  const planten = () => document.querySelectorAll(".app .kr");
  const sessie = { get(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} } };
  const rustig = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const wacht = ms => new Promise(ok => setTimeout(ok, rustig ? 0 : ms));
  const el = (tag, cls, tekst) => { const e = document.createElement(tag); if (cls) e.className = cls; if (tekst != null) e.textContent = tekst; return e; };
  sessie.set("kt-krudie-gezien", "1");

  /* ---------- teksten ---------- */
  const Z = {
    nl: {
      intro: "Hallo! Ik ben Krudie, jouw hulp vandaag.",
      welkom: ["Ik ben de hulp van Kruidtuin. Zeg wat je niet mag of niet wil, en ik maak de kaart op maat.", "Ik weet ook alles over de openingsuren, de prijzen, de weg en reserveren. Vraag maar!"],
      terug: "Welkom terug! Wat wil je nog weten?",
      denkt: "Krudie denkt na", begrepen: "Ik heb begrepen", menu: "Jouw menu", drank: "Drank voor jou", kaart: "De kaart nu",
      past: "Past", aanpassen: "Wordt aangepast", vragen: "Vraag het personeel",
      geenMenuWens: "Hier is de kaart van nu. Zeg gerust wat je niet mag of niet wil, dan pas ik ze aan.",
      menuKlaar: n => n ? `Klaar! Bij ${n} gerecht${n > 1 ? "en" : ""} moet je even opletten, de rest past.` : "Goed nieuws: alles op de kaart past bij jouw wens.",
      drankKlaar: "Deze dranken passen erbij:", geenDrank: "Daar vind ik geen drank voor op de kaart. Vraag het gerust aan het personeel.",
      noot: "Allergenen zijn een inschatting. Zeg het altijd bij je reservatie.",
      toon: "Toon dit op de website", reserveer: "Reserveer een tafel", site: "Naar de website",
      hallo: "Hallo! Waarmee kan ik je helpen? Het menu, een allergie, wijn of de openingsuren?",
      dank: "Graag gedaan! Nog iets? Of zeg \"klaar\" en ik breng je naar de website.",
      dag: "Smakelijk! Ik breng je naar de website. Klik rechtsonder op mij als je nog iets wil weten.",
      onbekend: "Daar weet ik het antwoord niet op. Ik help met het menu, allergieën, wijn, openingsuren, prijzen en de weg. Voor iets anders: bel 09 311 99 89.",
      opnieuw: "Oké, we beginnen opnieuw. Wat wil je weten?",
      tafelgenoot: "Jij drinkt geen alcohol, dus deze wijn is voor je tafelgenoot. Voor jou: vraag gerust naar de alcoholvrije dranken.",
      slimUit: "Slimme modus staat uit. Ik begrijp je ook zo.", slimGeen: "", slimLaden: "Slimme modus laden", slimAan: "✦ Slimme modus staat aan, op je eigen toestel.", slimFout: "De slimme modus lukt niet op dit toestel. Ik begrijp je ook zo.",
      online: "Online · hulp van Kruidtuin", onlineSlim: "Online · ✦ slimme modus",
      snel: ["Wat staat er op het menu?", "Ik ben zwanger", "Ik eet vegetarisch", "Ik heb een notenallergie", "Witte wijn onder €50", "Geen alcohol, ik rijd", "Wanneer zijn jullie open?", "Waar zijn jullie?", "Wat kost het?", "Ik ben klaar"],
      begin: "Opnieuw beginnen", lunch: "Lunch", diner: "Diner"
    },
    en: {
      intro: "Hi! I'm Krudie, your helper today.",
      welkom: ["I'm Kruidtuin's helper. Tell me what you can't or don't want to eat, and I'll tailor the menu.", "I also know the opening hours, prices, the way here and booking. Just ask!"],
      terug: "Welcome back! What else would you like to know?",
      denkt: "Krudie is thinking", begrepen: "What I understood", menu: "Your menu", drank: "Drinks for you", kaart: "Today's menu",
      past: "Fits", aanpassen: "Will be adapted", vragen: "Ask the staff",
      geenMenuWens: "Here's the menu right now. Tell me what you can't or don't want to eat and I'll adapt it.",
      menuKlaar: n => n ? `Done! Watch out with ${n} dish${n > 1 ? "es" : ""}, the rest fits.` : "Good news: everything on the menu fits your wish.",
      drankKlaar: "These drinks go with it:", geenDrank: "I can't find a drink for that on the list. Please ask the staff.",
      noot: "Allergens are an estimate. Always mention them when you book.",
      toon: "Show this on the website", reserveer: "Book a table", site: "To the website",
      hallo: "Hi! How can I help? The menu, an allergy, wine or the opening hours?",
      dank: "You're welcome! Anything else? Or say \"done\" and I'll take you to the website.",
      dag: "Enjoy your meal! I'll take you to the website. Click me at the bottom right if you need anything else.",
      onbekend: "I don't know the answer to that. I can help with the menu, allergies, wine, opening hours, prices and directions. For anything else: call 09 311 99 89.",
      opnieuw: "Okay, let's start over. What would you like to know?",
      tafelgenoot: "You don't drink alcohol, so this wine is for your companion. For you: just ask for the alcohol-free drinks.",
      slimUit: "Smart mode is off. I understand you anyway.", slimGeen: "", slimLaden: "Loading smart mode", slimAan: "✦ Smart mode is on, on your own device.", slimFout: "Smart mode doesn't work on this device. I understand you anyway.",
      online: "Online · Kruidtuin's helper", onlineSlim: "Online · ✦ smart mode",
      snel: ["What's on the menu?", "I'm pregnant", "I'm vegetarian", "Nut allergy", "White wine under €50", "No alcohol, I'm driving", "When are you open?", "Where are you?", "How much is it?", "I'm done"],
      begin: "Start over", lunch: "Lunch", diner: "Dinner"
    }
  };
  let taal = "nl"; // de site is Nederlandstalig; Krudie schakelt naar Engels zodra de gast Engels schrijft
  const t = () => Z[taal];

  /* ---------- de kaart lezen uit de website zelf ---------- */
  let kaart = { gerechten: [], dranken: [], menus: [] };
  const kaartKlaar = fetch("index.html").then(r => r.text()).then(html => {
    kaart = M.leesKaart(new DOMParser().parseFromString(html, "text/html"));
  }).catch(() => {});

  /* ---------- plant-toestanden ---------- */
  function plant(toestand) {
    planten().forEach(p => { p.classList.remove("kr--denkt", "kr--praat", "kr--zwaai"); if (toestand) { void p.offsetWidth; p.classList.add("kr--" + toestand); } });
    status.textContent = toestand === "denkt" ? t().denkt + "..." : (AI && AI.actief() ? t().onlineSlim : t().online);
  }
  const avatar = () => { const a = el("span", "msg__av kr"); a.innerHTML = '<svg viewBox="0 0 120 150" aria-hidden="true"><use href="#krudie"/></svg>'; return a; };
  const naarOnder = () => { lijst.scrollTop = lijst.scrollHeight; };

  /* ---------- berichten ---------- */
  function gast(tekst) { const li = el("li", "msg msg--gast", tekst); lijst.append(li); naarOnder(); }
  function denkBericht() {
    const li = el("li", "msg msg--krudie"); const d = el("div", "denkt"); d.append(el("i"), el("i"), el("i"), el("span", "denkt__tekst", t().denkt));
    li.append(avatar(), d); lijst.append(li); naarOnder(); plant("denkt"); return li;
  }
  async function typ(node, tekst) {
    if (rustig) { node.textContent = tekst; return; }
    const stap = Math.max(1, Math.ceil(tekst.length / 60));
    for (let i = 0; i <= tekst.length; i += stap) { node.textContent = tekst.slice(0, i); naarOnder(); await wacht(14); }
    node.textContent = tekst;
  }
  // delen: [{ballon:"..."}, {meld:"..."}, {knoop: Node}, {acties:[...]}]
  async function krudie(delen, plek) {
    const li = plek || el("li", "msg msg--krudie"); li.replaceChildren(avatar());
    const inhoud = el("div", "msg__inhoud"); li.append(inhoud); if (!plek) lijst.append(li);
    plant("praat");
    for (const d of delen) {
      if (d.ballon || d.meld) { const b = el("div", d.meld ? "ballon ballon--meld" : "ballon"); const p = el("p"); b.append(p); inhoud.append(b); await typ(p, d.ballon || d.meld); }
      else if (d.knoop) { inhoud.append(d.knoop); naarOnder(); await wacht(220); }
      else if (d.acties) { const r = el("div", "acties"); d.acties.forEach(a => r.append(a)); inhoud.append(r); }
      naarOnder();
    }
    setTimeout(() => plant(null), 900);
  }

  /* ---------- kaartjes ---------- */
  const st = s => el("span", "st st--" + s, s === "past" ? t().past : s === "aanpassen" ? t().aanpassen : t().vragen);
  function menuKaartje(m, metStatus) {
    const k = el("div", "kaartje"); const kop = el("div", "kaartje__kop");
    const prijzen = kaart.menus.filter(x => x.moment === m.moment && !x.extra).map(x => "€" + x.bedrag).join(" / ");
    kop.append(el("b", null, m.moment === "lunch" ? t().lunch : t().diner), el("span", null, prijzen)); k.append(kop);
    const ol = el("ol");
    m.gangen.forEach(g => {
      const li = el("li"); li.append(el("span", "nr", String(g.nr))); const kol = el("div");
      g.opties.forEach(o => {
        const r = el("div", "gerecht-r"); r.append(el("b", null, o.naam));
        if (metStatus) { r.append(st(o.status)); if (o.redenen && o.redenen.length) r.append(el("small", null, o.redenen.join(" · "))); }
        else if (o.rest) r.append(el("small", null, o.rest));
        kol.append(r);
      });
      li.append(kol); ol.append(li);
    });
    k.append(ol); return k;
  }
  function drankKaartje(dranken) {
    const k = el("div", "kaartje"); const kop = el("div", "kaartje__kop"); kop.append(el("b", null, t().drank)); k.append(kop);
    const ul = el("ul");
    dranken.slice(0, 4).forEach(d => { const li = el("li", "drank"); li.append(el("b", null, d.naam), el("span", null, "€" + String(d.glas != null ? d.glas : d.prijs).replace(".", ",") + (d.glas != null ? (taal === "en" ? " glass" : " glas") : ""))); ul.append(li); });
    k.append(ul); return k;
  }
  function knop(tekst, doe, licht) { const b = el("button", "actie" + (licht ? " actie--licht" : ""), tekst); b.type = "button"; b.addEventListener("click", doe); return b; }

  /* ---------- naar de website ---------- */
  let meeTekst = [];
  function naarSite(hash) {
    if (meeTekst.length) sessie.set("kt-vraag", meeTekst.join(". ").slice(0, 300));
    document.body.classList.add("is-weg");
    setTimeout(() => { location.href = "index.html" + (hash || ""); }, rustig ? 0 : 650);
  }

  /* ---------- vraag beantwoorden ---------- */
  let geheugen = null; // wat Krudie onthoudt in dit gesprek: dieet, allergieën, alcohol
  const R = {
    hallo: /^(hallo|hoi|hey|hi|hello|goeiedag|goedendag|dag|yo|bonjour)\b/,
    dank: /\b(dank|merci|thanks|thank you|bedankt|top|super|perfect)\b/,
    klaar: /\b(klaar|dat is alles|dat was het|niets meer|nee dank|done|that'?s all|bye|doei|tot ziens|daag)\b/,
    menu: /\b(menu|kaart|eten|gerechten|gerecht|wat (is|zit|staat) er|wat serveren|what'?s on|food|dishes|eat)\b/,
    opnieuw: /\b(opnieuw|reset|start over)\b/
  };
  async function beantwoord(tekst) {
    tekst = String(tekst || "").slice(0, 300).trim(); if (!tekst) return;
    gast(tekst); invoer.value = "";
    const plek = denkBericht();
    const begin = performance.now();
    await kaartKlaar;
    const zin = M.norm ? M.norm(tekst) : tekst.toLowerCase();
    let w = M.trefwoorden(tekst);
    if (AI && AI.actief()) { const ai = await AI.wens(tekst); if (ai) w = M.samen(ai, w); }
    taal = w.taal;
    // nadenken mag even duren: zo voelt het als een gesprek
    const denktijd = 650 + Math.min(900, tekst.length * 18) + Math.random() * 400;
    await wacht(Math.max(0, denktijd - (performance.now() - begin)));
    tekenSnel();

    if (R.opnieuw.test(zin)) { geheugen = null; meeTekst = []; return krudie([{ ballon: t().opnieuw }], plek); }
    const etenWens = w.dieet.length || w.vermijd.length || w.alcohol !== "onbekend";
    if (etenWens) { geheugen = M.samen(w, geheugen || M.trefwoorden("")); meeTekst.push(tekst); }
    if (R.klaar.test(zin) && M.isLeeg(w)) {
      await krudie([{ ballon: t().dag }], plek); plant("zwaai"); await wacht(1500); return naarSite(meeTekst.length ? "#opmaat" : "");
    }
    // de wens van nu, aangevuld met wat Krudie al weet (allergieën blijven gelden)
    const nu = geheugen ? M.samen(w, Object.assign({}, geheugen, { drank: [], koppel: [], smaak: [], vraag: [], max_prijs: null, moment: [] })) : w;
    nu.taal = w.taal;
    if (!etenWens && (w.drank.length || w.max_prijs != null || w.koppel.length || w.smaak.length)) meeTekst.push(tekst);
    const res = M.opMaat(kaart, nu);
    const delen = [];
    // Vraagt de gast zelf naar wijn of bier terwijl Krudie "geen alcohol" onthoudt (bv. zwanger)? Dan is die drank voor een tafelgenoot.
    const vraagtAlcohol = w.drank.some(d => ["wijn", "rood", "wit", "rose", "schuim", "bier", "aperitief"].includes(d)) && w.alcohol !== "nee";
    let tafelgenoot = false;
    if (vraagtAlcohol && nu.alcohol === "nee") {
      const voorAnder = M.opMaat(kaart, Object.assign({}, w, { dieet: [], vermijd: [], alcohol: "onbekend" }));
      res.dranken = voorAnder.dranken; res.geenDrank = voorAnder.geenDrank; tafelgenoot = true;
    }
    const nieuwEten = !!(w.dieet.length || w.vermijd.length || w.moment.length);

    if (res.leeg || (!w.dieet.length && !w.vermijd.length && !w.drank.length && !w.koppel.length && !w.smaak.length && w.max_prijs == null && !w.vraag.length && w.alcohol === "onbekend")) {
      if (R.menu.test(zin)) {
        delen.push({ ballon: t().geenMenuWens });
        ["lunch", "diner"].forEach(m => { const g = {}; kaart.gerechten.filter(x => x.moment === m).forEach(x => (g[x.gang] = g[x.gang] || []).push(x)); delen.push({ knoop: menuKaartje({ moment: m, gangen: Object.keys(g).sort((a, b) => a - b).map(k => ({ nr: Number(k), opties: g[k] })) }, false) }); });
        delen.push({ acties: [knop(t().reserveer + " →", () => naarSite("#reserveren"), true)] });
      } else if (R.dank.test(zin)) delen.push({ ballon: t().dank });
      else if (R.hallo.test(zin)) delen.push({ ballon: t().hallo });
      else delen.push({ ballon: t().onbekend });
      return krudie(delen, plek);
    }

    if (res.chips.length && (w.dieet.length || w.vermijd.length || w.alcohol !== "onbekend")) delen.push({ ballon: t().begrepen + ": " + res.chips.map(c => c.tekst).join(", ") + "." });
    res.antwoorden.forEach(a => delen.push({ ballon: a }));
    if (nieuwEten) res.meldingen.forEach(m => delen.push({ meld: m }));
    if (tafelgenoot) delen.push({ meld: t().tafelgenoot });
    if (res.menu.length && nieuwEten) {
      const opletten = res.menu.reduce((n, m) => n + m.gangen.reduce((k, g) => k + g.opties.filter(o => o.status !== "past").length, 0), 0);
      delen.push({ ballon: t().menuKlaar(opletten) });
      res.menu.forEach(m => delen.push({ knoop: menuKaartje(m, true) }));
    }
    if (res.budget && !w.drank.length) delen.push({ ballon: res.budget });
    const vraagtDrank = !!(w.drank.length || w.koppel.length || w.smaak.length);
    if (!vraagtDrank) { res.dranken = []; res.geenDrank = false; }
    if (res.dranken.length) { delen.push({ ballon: t().drankKlaar }); delen.push({ knoop: drankKaartje(res.dranken) }); }
    else if (res.geenDrank) delen.push({ ballon: t().geenDrank });
    const acties = [];
    if ((res.menu.length && nieuwEten) || res.dranken.length) acties.push(knop(t().toon + " →", () => naarSite("#opmaat")));
    if (w.vraag.includes("reserveren") || (res.menu.length && nieuwEten)) acties.push(knop(t().reserveer + " →", () => naarSite("#reserveren"), true));
    if (acties.length) delen.push({ acties });
    if (res.menu.length && nieuwEten) { const n = el("p", "kaartje__noot", t().noot); delen.push({ knoop: n }); }
    return krudie(delen, plek);
  }

  /* ---------- snelle vragen ---------- */
  function tekenSnel() {
    snel.replaceChildren();
    t().snel.forEach(v => { const b = el("button", null, v); b.type = "button"; b.addEventListener("click", () => beantwoord(v)); snel.append(b); });
    if (geheugen) { const b = el("button", null, "↺ " + t().begin); b.type = "button"; b.addEventListener("click", () => beantwoord(taal === "en" ? "start over" : "opnieuw")); snel.append(b); }
  }

  /* ---------- slimme modus ---------- */
  const slimKnop = $(".slim__knop"), slimStatus = $(".slim__status"), slimBalk = $(".slim__balk"), slimBalkI = $(".slim__balk i");
  async function zetSlimAan(auto) {
    if (!AI || AI.actief() || AI.bezig()) return;
    slimKnop.hidden = true; slimBalk.hidden = false; slimStatus.textContent = t().slimLaden + "...";
    const ok = await AI.start(p => { slimStatus.textContent = `${t().slimLaden}: ${p}%`; slimBalkI.style.width = p + "%"; });
    slimBalk.hidden = true;
    if (ok) { slimStatus.textContent = t().slimAan; plant(null); }
    else { slimStatus.textContent = t().slimFout; if (!auto) slimKnop.hidden = false; }
  }
  slimKnop.addEventListener("click", () => zetSlimAan(false));
  (AI ? AI.kan() : Promise.resolve(false)).then(ok => {
    if (!ok) { slimStatus.textContent = ""; return; }
    slimKnop.hidden = false; slimStatus.textContent = "";
    if (AI.eerderAan()) zetSlimAan(true);
  });

  /* ---------- koppelen ---------- */
  form.addEventListener("submit", e => { e.preventDefault(); beantwoord(invoer.value); });
  const weg = el("div", "weg"); weg.setAttribute("aria-hidden", "true"); document.body.append(weg);

  /* ---------- intro ---------- */
  const intro = $(".intro"), introTekst = $(".intro__tekst"), ballon = $(".intro__ballon");
  let introKlaar = false;
  async function start(terug) {
    if (introKlaar) return; introKlaar = true;
    document.body.classList.remove("is-intro");
    $(".app").removeAttribute("aria-hidden");
    tekenSnel();
    await wacht(250);
    if (terug) await krudie([{ ballon: t().terug }]);
    else await krudie([{ ballon: t().intro }, { ballon: t().welkom[0] }, { ballon: t().welkom[1] }]);
    plant("zwaai");
    if (matchMedia("(pointer:fine)").matches) invoer.focus();
  }
  $(".intro__skip").addEventListener("click", () => start(false));
  intro.addEventListener("click", e => { if (e.target === intro) start(false); });
  document.addEventListener("keydown", e => { if (!introKlaar && (e.key === "Escape" || e.key === "Enter")) start(false); });

  (async () => {
    if (sessie.get("kt-krudie-intro") === "1" || rustig) return start(sessie.get("kt-krudie-intro") === "1");
    sessie.set("kt-krudie-intro", "1");
    await wacht(1500);                      // de pot komt op, de plant groeit
    ballon.classList.add("is-zichtbaar");
    const zin = t().intro;
    for (let i = 0; i <= zin.length && !introKlaar; i++) { introTekst.textContent = zin.slice(0, i); await wacht(38); }
    await wacht(1300);
    start(false);
  })();
})();
