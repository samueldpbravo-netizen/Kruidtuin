/* Kruidtuin · tab "Op maat": de gast typt een wens, de kaart past zich aan.
   - Snelle modus: trefwoorden, werkt op elk toestel, meteen.
   - Slimme modus: een klein Qwen-model (Qwen2.5 0.5B) draait IN de browser van de gast via WebGPU (WebLLM).
     Geen server, geen API-sleutel, geen kosten per vraag, en de vraag verlaat het toestel niet.
     Het model vult enkel een wens in uit vaste keuzes (zie menu-ai-engine.js). */
(function () {
  "use strict";
  const M = window.KruidtuinMenu; if (!M) return;
  const paneel = document.getElementById("p-opmaat"); if (!paneel) return;
  // q4f16 is kleiner en sneller, maar vraagt een GPU met shader-f16; anders de q4f32-versie (werkt op elke WebGPU-GPU).
  const MODELLEN = { f16: "Qwen2.5-0.5B-Instruct-q4f16_1-MLC", f32: "Qwen2.5-0.5B-Instruct-q4f32_1-MLC" };
  let MODEL = MODELLEN.f32;
  // WebLLM zit in de site zelf (vendor/), zodat de site niet afhangt van een CDN.
  const WEBLLM = new URL("vendor/web-llm-0.2.79.js", document.baseURI).href;
  const kaart = M.leesKaart(document);
  const $ = (s, el) => (el || paneel).querySelector(s);
  const form = $(".om-vraag"), invoer = $("#om-tekst"), uit = $(".om-uit"), status = $(".om-ai__status"), knop = $(".om-ai__knop"), balk = $(".om-ai__balk i");
  let wens = null, engine = null, bezig = false, laatsteVraag = "";

  const opslag = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
  const el = (tag, cls, tekst) => { const e = document.createElement(tag); if (cls) e.className = cls; if (tekst != null) e.textContent = tekst; return e; };

  /* ---------- tonen ---------- */
  function toon(res) {
    uit.replaceChildren();
    if (res.leeg) { uit.append(el("p", "om-leeg", res.t.niets)); return; }
    const t = res.t;
    if (res.chips.length) {
      const kop = el("div", "om-blok");
      kop.append(el("p", "label om-kop", t.begrepen));
      const rij = el("div", "om-chips");
      res.chips.forEach(c => {
        const b = el("button", "om-chip"); b.type = "button";
        b.append(el("span", null, c.tekst), el("span", "om-chip__x", "×"));
        b.setAttribute("aria-label", (res.taal === "en" ? "Remove: " : "Weghalen: ") + c.tekst);
        b.addEventListener("click", () => { haalWeg(c); });
        rij.append(b);
      });
      kop.append(rij); uit.append(kop);
    }
    if (res.antwoorden.length) { const b = el("div", "om-blok om-info"); res.antwoorden.forEach(a => b.append(el("p", null, a))); uit.append(b); }
    if (res.meldingen.length || res.budget) {
      const b = el("div", "om-blok om-meld");
      res.meldingen.forEach(m => b.append(el("p", null, m)));
      if (res.budget) b.append(el("p", "om-budget", res.budget));
      uit.append(b);
    }
    if (res.menu.length) {
      const b = el("div", "om-blok"); b.append(el("p", "label om-kop", t.menu));
      res.menu.forEach(m => {
        const blad = el("div", "om-blad"); blad.append(el("p", "om-moment", m.moment === "lunch" ? "Lunch" : (res.taal === "en" ? "Dinner" : "Diner")));
        const ol = el("ol", "om-gangen");
        m.gangen.forEach(g => {
          const li = el("li", "om-gang"); li.append(el("span", "gang__nr", String(g.nr)));
          const kol = el("div", "om-opties");
          g.opties.forEach(o => {
            const r = el("div", "om-gerecht om-" + o.status);
            const kopje = el("p", "om-gerecht__naam", o.naam);
            const st = el("span", "om-status", o.status === "past" ? t.past : o.status === "aanpassen" ? t.aanpassen : t.vragen);
            kopje.append(st); r.append(kopje);
            if (o.redenen.length) r.append(el("p", "om-reden", o.redenen.join(" · ")));
            kol.append(r);
          });
          li.append(kol); ol.append(li);
        });
        blad.append(ol); b.append(blad);
      });
      uit.append(b);
    }
    if (res.dranken.length || res.geenDrank) {
      const b = el("div", "om-blok"); b.append(el("p", "label om-kop", t.drank));
      if (!res.dranken.length) b.append(el("p", "om-leeg", t.geen));
      const ul = el("ul", "om-dranken");
      res.dranken.forEach(d => {
        const li = el("li"); const r = el("div", "r");
        r.append(el("b", null, d.naam));
        const prijs = d.glas != null ? `${t.glas} ${fmt(d.glas)} · ${t.fles} ${fmt(d.prijs)}` : (d.perFles ? `${t.fles} ${fmt(d.prijs)}` : fmt(d.prijs));
        r.append(el("span", "p", prijs)); li.append(r);
        if (d.oms) li.append(el("p", null, d.oms));
        ul.append(li);
      });
      b.append(ul); uit.append(b);
    }
    const voet = el("div", "om-voet");
    const a = el("a", "knop", t.reserveer); a.href = "#reserveren"; a.append(el("span", null, " →"));
    voet.append(a, el("p", "om-noot", t.noot));
    uit.append(voet);
  }
  const fmt = n => String(n).replace(".", ",");

  function haalWeg(c) {
    if (!wens) return;
    if (c.veld === "max_prijs") wens.max_prijs = null;
    else if (c.veld === "alcohol") { wens.alcohol = "onbekend"; wens.drank = wens.drank.filter(x => x !== "zonder"); }
    else wens[c.veld] = wens[c.veld].filter(x => x !== c.waarde);
    if (c.veld === "dieet" && c.waarde === "zwanger") wens.alcohol = "onbekend";
    if (c.veld === "dieet" && c.waarde === "lactosevrij") wens.vermijd = wens.vermijd.filter(x => x !== "melk");
    if (c.veld === "dieet" && c.waarde === "glutenvrij") wens.vermijd = wens.vermijd.filter(x => x !== "gluten");
    toon(M.opMaat(kaart, wens));
  }

  /* ---------- vraag verwerken ---------- */
  async function vraag(tekst) {
    tekst = String(tekst || "").slice(0, 300).trim(); laatsteVraag = tekst;
    wens = M.trefwoorden(tekst);
    toon(M.opMaat(kaart, wens));
    if (!engine || !tekst) return;
    zetStatus("denkt", wens.taal);
    try {
      const ai = await metTijdslimiet(vraagAI(tekst), window.KT_AI_TIMEOUT || 20000);
      if (laatsteVraag !== tekst) return; // er kwam al een nieuwe vraag
      if (ai) { wens = M.samen(ai, M.trefwoorden(tekst)); toon(M.opMaat(kaart, wens)); }
      zetStatus("klaar", wens.taal); // te traag = gewoon het resultaat van de snelle modus houden
    } catch (e) { console.warn("Kruidtuin AI fout:", e); if (laatsteVraag === tekst) zetStatus("klaar"); }
  }
  // Een traag toestel mag de gast nooit laten wachten: na de limiet stopt het model en blijft de snelle kaart staan.
  function metTijdslimiet(belofte, ms) {
    let klok;
    const stop = new Promise(ok => { klok = setTimeout(() => { try { engine && engine.interruptGenerate(); } catch (e) {} ok(null); }, ms); });
    return Promise.race([belofte.finally(() => clearTimeout(klok)), stop]);
  }
  async function vraagAI(tekst) {
    const r = await engine.chat.completions.create({
      messages: [{ role: "system", content: M.SYSTEEM }, ...M.VOORBEELD, { role: "user", content: tekst }],
      // Geen response_format: de JSON-grammatica van WebLLM 0.2.79 crashte in de test. We lezen de JSON zelf uit de tekst,
      // en sanitize() houdt alleen de vaste keuzes over, dus vrije tekst van het model komt nooit op het scherm.
      temperature: 0, max_tokens: 160
    });
    const txt = ((r.choices || [])[0] || {}).message ? r.choices[0].message.content : "";
    window.KT_AI_LAATSTE = txt; // voor testen: de ruwe JSON van het model
    let data = null; try { data = JSON.parse(txt); } catch (e) { const m = /\{[\s\S]*\}/.exec(txt || ""); if (m) try { data = JSON.parse(m[0]); } catch (e2) {} }
    return M.sanitize(data);
  }

  /* ---------- slimme modus (Qwen in de browser) ---------- */
  const TXT = {
    uit: "Snelle modus. De slimme AI draait op je eigen toestel: niets verlaat je gsm of computer.",
    geen: "Snelle modus. Dit toestel kan de slimme AI niet draaien (geen WebGPU), maar de snelle modus werkt gewoon.",
    laden: "Slimme AI laden",
    klaar: "Slimme AI staat aan. Ze draait op je eigen toestel.",
    denkt: "De AI denkt mee...",
    fout: "De slimme AI lukt niet op dit toestel. De snelle modus werkt wel."
  };
  function zetStatus(s, taal) { status.textContent = TXT[s] || ""; paneel.dataset.ai = s; }

  async function startAI(auto) {
    if (engine || bezig) return; bezig = true;
    knop.hidden = true; zetStatus("laden"); paneel.dataset.ai = "laden";
    try {
      const webllm = await import(WEBLLM);
      const opties = { initProgressCallback: r => { const p = Math.round((r.progress || 0) * 100); status.textContent = `${TXT.laden}: ${p}%`; if (balk) balk.style.width = p + "%"; } };
      try {
        const code = `import { WebWorkerMLCEngineHandler } from "${WEBLLM}"; const h = new WebWorkerMLCEngineHandler(); self.onmessage = m => h.onmessage(m);`;
        const w = new Worker(URL.createObjectURL(new Blob([code], { type: "text/javascript" })), { type: "module" });
        engine = await webllm.CreateWebWorkerMLCEngine(w, MODEL, opties);
      } catch (e) { engine = await webllm.CreateMLCEngine(MODEL, opties); }
      opslag.set("kt-ai", "1"); zetStatus("klaar");
      if (laatsteVraag) vraag(laatsteVraag);
    } catch (e) {
      console.warn("Kruidtuin AI kon niet laden:", e);
      engine = null; zetStatus("fout"); if (!auto) knop.hidden = false;
    } finally { bezig = false; }
  }

  async function kanAI() {
    try {
      if (!navigator.gpu) return false; const a = await navigator.gpu.requestAdapter(); if (!a) return false;
      MODEL = a.features.has("shader-f16") ? MODELLEN.f16 : MODELLEN.f32; paneel.dataset.model = MODEL; return true;
    } catch (e) { return false; }
  }

  /* ---------- koppelen ---------- */
  form.addEventListener("submit", e => { e.preventDefault(); vraag(invoer.value); });
  invoer.addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); vraag(invoer.value); } });
  paneel.querySelectorAll("[data-voorbeeld]").forEach(b => b.addEventListener("click", () => { invoer.value = b.dataset.voorbeeld; vraag(b.dataset.voorbeeld); }));
  knop.addEventListener("click", () => startAI(false));
  toon(M.opMaat(kaart, M.trefwoorden("")));
  kanAI().then(ok => {
    if (!ok) { zetStatus("geen"); knop.hidden = true; return; }
    zetStatus("uit"); knop.hidden = false;
    if (opslag.get("kt-ai") === "1") startAI(true); // eerder aangezet: model staat al in de cache van de browser
  });
})();
