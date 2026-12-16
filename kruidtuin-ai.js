/* Kruidtuin · de slimme modus: een klein Qwen-model (Qwen2.5 0.5B) dat IN de browser van de gast draait (WebGPU + WebLLM).
   Geen server, geen API-sleutel, geen kosten per vraag; de vraag verlaat het toestel niet.
   Het model zet een vraag enkel om in een "wens" uit vaste keuzes (menu-ai-engine.js: sanitize). Het schrijft nooit tekst voor de gast.
   Gedeeld door de tab "Op maat" (menu-ai.js) en Krudie (krudie.js). */
(function () {
  "use strict";
  const M = window.KruidtuinMenu; if (!M) return;
  // q4f16 is kleiner en sneller, maar vraagt een GPU met shader-f16; anders de q4f32-versie (werkt op elke WebGPU-GPU).
  const MODELLEN = { f16: "Qwen2.5-0.5B-Instruct-q4f16_1-MLC", f32: "Qwen2.5-0.5B-Instruct-q4f32_1-MLC" };
  // WebLLM zit in de site zelf (vendor/), zodat de site niet afhangt van een CDN.
  const WEBLLM = new URL("vendor/web-llm-0.2.79.js", document.baseURI).href;
  const TIJDSLIMIET = () => window.KT_AI_TIMEOUT || 20000;
  let model = MODELLEN.f32, engine = null, laden = null, kan = null;
  const opslag = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };

  async function kanAI() {
    if (kan !== null) return kan;
    try {
      if (!navigator.gpu) return (kan = false);
      const a = await navigator.gpu.requestAdapter(); if (!a) return (kan = false);
      model = a.features.has("shader-f16") ? MODELLEN.f16 : MODELLEN.f32; return (kan = true);
    } catch (e) { return (kan = false); }
  }

  // Start het model (eenmalig). onVoortgang(0..100). Geeft true als het draait.
  function start(onVoortgang) {
    if (engine) return Promise.resolve(true);
    if (laden) return laden;
    laden = (async () => {
      if (!(await kanAI())) return false;
      try {
        const webllm = await import(WEBLLM);
        const opties = { initProgressCallback: r => { if (onVoortgang) onVoortgang(Math.round((r.progress || 0) * 100)); } };
        try {
          const code = `import { WebWorkerMLCEngineHandler } from "${WEBLLM}"; const h = new WebWorkerMLCEngineHandler(); self.onmessage = m => h.onmessage(m);`;
          const w = new Worker(URL.createObjectURL(new Blob([code], { type: "text/javascript" })), { type: "module" });
          engine = await webllm.CreateWebWorkerMLCEngine(w, model, opties);
        } catch (e) { engine = await webllm.CreateMLCEngine(model, opties); }
        opslag.set("kt-ai", "1");
        return true;
      } catch (e) { console.warn("Kruidtuin AI kon niet laden:", e); engine = null; return false; }
      finally { laden = null; }
    })();
    return laden;
  }

  // Zet een vraag om in een wens. Geeft null als het model er niet is, te traag is of iets misloopt.
  async function wens(tekst) {
    if (!engine) return null;
    let klok;
    const stop = new Promise(ok => { klok = setTimeout(() => { try { engine.interruptGenerate(); } catch (e) {} ok(null); }, TIJDSLIMIET()); });
    const werk = (async () => {
      try {
        // Geen response_format: de JSON-grammatica van WebLLM 0.2.79 crashte in de test. We lezen de JSON zelf uit de tekst,
        // en sanitize() houdt alleen de vaste keuzes over, dus vrije tekst van het model komt nooit op het scherm.
        const r = await engine.chat.completions.create({
          messages: [{ role: "system", content: M.SYSTEEM }, ...M.VOORBEELD, { role: "user", content: String(tekst).slice(0, 300) }],
          temperature: 0, max_tokens: 160
        });
        const txt = ((r.choices || [])[0] || {}).message ? r.choices[0].message.content : "";
        window.KT_AI_LAATSTE = txt; // voor testen: de ruwe uitvoer van het model
        let data = null; try { data = JSON.parse(txt); } catch (e) { const m = /\{[\s\S]*\}/.exec(txt || ""); if (m) try { data = JSON.parse(m[0]); } catch (e2) {} }
        return data ? M.sanitize(data) : null;
      } catch (e) { console.warn("Kruidtuin AI fout:", e); return null; }
    })();
    return Promise.race([werk.finally(() => clearTimeout(klok)), stop]);
  }

  window.KruidtuinAI = {
    kan: kanAI, start, wens,
    actief: () => !!engine,
    bezig: () => !!laden,
    eerderAan: () => opslag.get("kt-ai") === "1"
  };
})();
