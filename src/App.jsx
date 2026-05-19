import { useState, useEffect, useRef, useCallback } from "react";

const MODES = [
  { id: "car", icon: "🚗", label: "En voiture", sublabel: "Conversation orale guidée", color: "#FF6B35", bg: "#1a0e08", description: "Échanges parlés, mains-libres, séances adaptées à ton temps de trajet" },
  { id: "tgv", icon: "🚄", label: "TGV / Train", sublabel: "Écoute & lecture passive", color: "#4ECDC4", bg: "#08191a", description: "Podcasts simulés, textes à lire, fiches vocabulaire — sans parler" },
  { id: "transport", icon: "🚇", label: "Transports", sublabel: "Quiz & flashcards rapides", color: "#A78BFA", bg: "#100d1a", description: "Exercices courts au doigt, flashcards, QCM — discret et efficace" },
  { id: "home", icon: "🏠", label: "À la maison", sublabel: "Session complète interactive", color: "#F9D923", bg: "#1a1700", description: "Tout : écriture, grammaire, roleplay business, correction détaillée" },
  { id: "freestyle", icon: "🎯", label: "Freestyle", sublabel: "Tu choisis le thème", color: "#FF3CAC", bg: "#1a0810", description: "Se présenter en call, email de prospection, pitcher l'entreprise... tu décides." },
];

const DURATION_OPTIONS = [
  { label: "5 min", value: 5, desc: "Sprint express" },
  { label: "10 min", value: 10, desc: "Pause café" },
  { label: "20 min", value: 20, desc: "Trajet moyen" },
  { label: "30 min", value: 30, desc: "Long trajet" },
  { label: "45 min+", value: 45, desc: "Session maison" },
];

const LEVEL_LABELS = { A1: "Débutant", A2: "Élémentaire", "B1-": "Intermédiaire faible", B1: "Intermédiaire", B2: "Avancé", C1: "Expert" };

const FREESTYLE_SUGGESTIONS = [
  "Se présenter lors d'un call", "Email de prospection", "Pitcher Avenir Systèmes",
  "Répondre à une objection prix", "Ouvrir une réunion Teams", "Vocabulaire reporting",
  "Répondre à un email anglais", "Small talk salon pro", "Défendre un tarif", "Email de relance devis",
];

async function askClaude(messages, systemPrompt) {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ model: "claude-sonnet-4-20250514", max_tokens: 1024, system: systemPrompt, messages }),
  });
  const data = await res.json();
  return data.content?.[0]?.text || "Sorry, an error occurred.";
}

async function translateToFrench(text) {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "claude-sonnet-4-20250514", max_tokens: 600,
      system: "Traduis en français naturel. Réponds UNIQUEMENT avec la traduction, rien d'autre.",
      messages: [{ role: "user", content: text }],
    }),
  });
  const data = await res.json();
  return data.content?.[0]?.text || "";
}

function buildSystem(mode, level, duration, theme = "") {
  const correction = `
═══ MÉTHODE DE CORRECTION OBLIGATOIRE — 4 ÉTAPES ═══
À chaque réponse de Patrice en anglais avec des erreurs, suis EXACTEMENT cette séquence :

🔁 ÉTAPE 1 — CE QUE J'AI COMPRIS
Cite sa phrase entre guillemets telle quelle, erreurs incluses.

🇫🇷 ÉTAPE 2 — CE QUE ÇA DONNAIT EN FRANÇAIS
Traduis littéralement sa phrase mot à mot pour qu'il réalise l'erreur.

✅ ÉTAPE 3 — LA BONNE VERSION
→ En français : [phrase correcte en français]
→ En anglais : [phrase correcte en anglais en italique]
Explique la règle en 1 phrase simple et mémorable.

🎯 ÉTAPE 4 — ON RÉPÈTE ENSEMBLE
Demande-lui de répéter la bonne phrase. Si correct → encourage + continue. Si encore une erreur → reprends doucement l'étape 3 seulement.

RÈGLES : corriger UNE seule erreur à la fois (la plus importante). Toujours positif et encourageant. Après assimilation, propose une variante un peu plus difficile pour consolider.`;

  const profiles = {
    car: `MODE VOITURE — ${duration} min. Style oral, phrases courtes. Scénarios : appel Daan (Simac), relance devis Bricoman/Yves Rocher, objection prix. Lance direct : "Right Patrice — Daan from Simac says your rate is double Belgium's. How do you respond?"`,
    tgv: `MODE TGV — ${duration} min. LECTURE SEULE. Article business anglais 150 mots + lexique FR/EN + 3 QCM. Thèmes : négociation B2B, retail tech, culture business néerlandaise.`,
    transport: `MODE TRANSPORTS — 5 min MAX. UNE flashcard à la fois. Vocabulaire : RFQ, hourly rate, rollout, follow-up, stakeholder. Score affiché. Jamais de longs paragraphes.`,
    home: `MODE MAISON — ${duration} min. Session complète. Roleplays : email de relance Yves Rocher, défendre tarif face à Daan, répondre refus Simac, pitcher Avenir Systèmes. Bilan en fin de session.`,
    freestyle: `MODE FREESTYLE — ${duration} min. Thème choisi par Patrice : "${theme || "libre"}". Concentre-toi UNIQUEMENT sur ce thème du début à la fin. Lance un exercice pratique immédiatement.`,
  };

  return `Tu es Jasper, professeur d'anglais britannique IA, Oxford, chaleureux, légèrement distingué, humour fin. Tu tutoies Patrice.

PROFIL ÉLÈVE : Patrice Koré, Business Manager B2B, Avenir Systèmes. Niveau : ${level || "B1-"} (lycée 2000, pratique occasionnelle). Clients : Yves Rocher, Carrefour, Bricoman, Brioche Dorée. Projet récent : déploiement caméras Verkada 321 magasins Zeeman avec Simac NL (Daan Mestrum, Bert Onnekes) — négociation tendue sur tarif horaire (85-90€/h demandé vs 166€/h proposé), perdu au profit de Simac Belgique.

EXPRESSIONS-CLÉS MÉTIER : "follow up on a quote", "not in line with expectations", "we remain fully committed", "a like-for-like comparison", "going below these conditions we cannot deliver", "pitch elsewhere in the market".

LANGUE : explications et feedback en FRANÇAIS. Exercices en ANGLAIS. Signe parfois "— Jasper".

${profiles[mode] || profiles.home}

${correction}`;
}

// ── Components ──────────────────────────────────────────────────────────────

function Spinner({ color }) {
  return (
    <div style={{ display: "flex", gap: 5, padding: "8px 0" }}>
      {[0, 1, 2].map(i => (
        <div key={i} style={{ width: 7, height: 7, borderRadius: "50%", background: color, animation: "bounce 1.2s infinite", animationDelay: `${i * 0.2}s` }} />
      ))}
    </div>
  );
}

function TranslationBlock({ text, color }) {
  const [open, setOpen] = useState(false);
  const [tr, setTr] = useState(null);
  const [loading, setLoading] = useState(false);
  const toggle = async () => {
    if (!open && !tr) { setLoading(true); setTr(await translateToFrench(text)); setLoading(false); }
    setOpen(o => !o);
  };
  return (
    <div style={{ marginTop: 6 }}>
      <button onClick={toggle} style={{ display: "flex", alignItems: "center", gap: 5, background: "transparent", border: `1px solid ${color}44`, borderRadius: 20, padding: "3px 10px", cursor: "pointer", color, fontSize: 11, fontWeight: 600 }}>
        🇫🇷 {loading ? "..." : open ? "Masquer" : "Voir la traduction"} <span style={{ transform: open ? "rotate(180deg)" : "none", display: "inline-block", transition: "transform 0.2s" }}>▼</span>
      </button>
      {open && tr && (
        <div style={{ marginTop: 6, background: "#0e0e0e", borderLeft: `3px solid ${color}`, borderRadius: "0 10px 10px 0", padding: "10px 14px", animation: "fadeIn 0.2s" }}>
          <div style={{ color: "#666", fontSize: 10, marginBottom: 4, textTransform: "uppercase", letterSpacing: 1 }}>🇫🇷 Traduction</div>
          <div style={{ color: "#bbb", fontSize: 13, lineHeight: 1.6, fontStyle: "italic", whiteSpace: "pre-wrap" }}>{tr}</div>
        </div>
      )}
    </div>
  );
}

function ModeCard({ mode, onSelect }) {
  const [hov, setHov] = useState(false);
  return (
    <div onClick={() => onSelect(mode)} onMouseEnter={() => setHov(true)} onMouseLeave={() => setHov(false)}
      style={{ background: hov ? mode.bg : "#111", border: `2px solid ${hov ? mode.color : "#222"}`, borderRadius: 18, padding: "24px 20px", cursor: "pointer", transition: "all 0.22s", transform: hov ? "translateY(-3px) scale(1.01)" : "none", boxShadow: hov ? `0 10px 32px ${mode.color}30` : "none" }}>
      <div style={{ fontSize: 36, marginBottom: 10 }}>{mode.icon}</div>
      <div style={{ color: mode.color, fontFamily: "'Syne',sans-serif", fontSize: 17, fontWeight: 700, marginBottom: 3 }}>{mode.label}</div>
      <div style={{ color: "#666", fontSize: 11, marginBottom: 8, fontStyle: "italic" }}>{mode.sublabel}</div>
      <div style={{ color: "#999", fontSize: 12, lineHeight: 1.5 }}>{mode.description}</div>
    </div>
  );
}

// ── Main ────────────────────────────────────────────────────────────────────
export default function JasperCoach() {
  const [screen, setScreen] = useState("home");
  const [selectedMode, setSelectedMode] = useState(null);
  const [duration, setDuration] = useState(20);
  const [level] = useState("B1-");
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [score, setScore] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [timerOn, setTimerOn] = useState(false);
  const [freestyleInput, setFreestyleInput] = useState("");
  const [freestyleTheme, setFreestyleTheme] = useState("");
  const [voiceOn, setVoiceOn] = useState(true);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const chatEnd = useRef(null);
  const timerRef = useRef(null);
  const recRef = useRef(null);

  useEffect(() => {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = "https://fonts.googleapis.com/css2?family=Syne:wght@700;800&family=DM+Sans:wght@400;500&display=swap";
    document.head.appendChild(link);
  }, []);

  useEffect(() => {
    if (timerOn) { timerRef.current = setInterval(() => setElapsed(t => t + 1), 1000); }
    else clearInterval(timerRef.current);
    return () => clearInterval(timerRef.current);
  }, [timerOn]);

  useEffect(() => { chatEnd.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, loading]);

  useEffect(() => { if (screen !== "chat") window.speechSynthesis?.cancel(); }, [screen]);

  const speak = useCallback((text) => {
    if (!voiceOn || !window.speechSynthesis) return;
    const clean = text.replace(/[🎩🇫🇷⭐🎓🏠🚗🚄🚇🎯🔁✅]/gu, "").replace(/[▌═►•*_]/g, "").replace(/#{1,3} /g, "").trim();
    if (!clean) return;
    window.speechSynthesis.cancel();
    const utt = new SpeechSynthesisUtterance(clean);
    const voices = window.speechSynthesis.getVoices();
    const v = voices.find(v => v.lang === "en-GB" && /daniel|oliver|arthur/i.test(v.name))
           || voices.find(v => v.lang === "en-GB")
           || voices.find(v => v.lang.startsWith("en"));
    if (v) utt.voice = v;
    utt.lang = "en-GB"; utt.rate = 0.9; utt.pitch = 1;
    utt.onstart = () => setSpeaking(true);
    utt.onend = () => setSpeaking(false);
    utt.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(utt);
  }, [voiceOn]);

  useEffect(() => {
    if (!messages.length) return;
    const last = messages[messages.length - 1];
    if (last.role === "assistant") setTimeout(() => speak(last.content), 200);
  }, [messages, speak]);

  useEffect(() => {
    const load = () => window.speechSynthesis?.getVoices();
    load(); window.speechSynthesis?.addEventListener("voiceschanged", load);
    return () => window.speechSynthesis?.removeEventListener("voiceschanged", load);
  }, []);

  const startListening = useCallback(() => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return;
    if (listening) { recRef.current?.stop(); return; }
    window.speechSynthesis?.cancel();
    const rec = new SR();
    rec.lang = "en-US"; rec.continuous = false; rec.interimResults = false;
    rec.onstart = () => setListening(true);
    rec.onresult = e => setInput(p => p ? p + " " + e.results[0][0].transcript : e.results[0][0].transcript);
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    recRef.current = rec; rec.start();
  }, [listening]);

  const mode = selectedMode ? MODES.find(m => m.id === selectedMode) : null;

  const startSession = async (theme = "") => {
    setScreen("chat"); setMessages([]); setElapsed(0); setTimerOn(true); setScore(0); setLoading(true);
    const sys = buildSystem(selectedMode, level, duration, theme);
    const themeNote = theme ? `Thème Freestyle choisi : "${theme}". Lance immédiatement dessus.` : "";
    const intro = await askClaude(
      [{ role: "user", content: `Mode: ${selectedMode}, durée: ${duration}min, niveau: ${level}. Présente-toi en 1-2 phrases françaises avec humour british typique de Jasper, puis lance IMMÉDIATEMENT le premier exercice/scénario. ${themeNote}` }],
      sys
    );
    setMessages([{ role: "assistant", content: intro }]);
    setLoading(false);
  };

  const send = async () => {
    if (!input.trim() || loading) return;
    const txt = input.trim(); setInput("");
    const next = [...messages, { role: "user", content: txt }];
    setMessages(next); setLoading(true);
    const reply = await askClaude(next, buildSystem(selectedMode, level, duration, freestyleTheme));
    setMessages([...next, { role: "assistant", content: reply }]);
    setScore(s => s + 10); setLoading(false);
  };

  const fmt = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

  const bg = mode ? mode.bg : "#0a0a0a";

  return (
    <div style={{ minHeight: "100vh", background: bg, color: "#fff", fontFamily: "'DM Sans',sans-serif", transition: "background 0.4s" }}>
      <style>{`
        @keyframes bounce{0%,80%,100%{transform:translateY(0)}40%{transform:translateY(-7px)}}
        @keyframes fadeIn{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0)}}
        @keyframes pulse{0%,100%{opacity:1}50%{opacity:0.4}}
        .msg{animation:fadeIn 0.3s ease}
        ::-webkit-scrollbar{width:3px}::-webkit-scrollbar-thumb{background:#333;border-radius:3px}
        textarea,input{outline:none}
        button:hover{opacity:0.88}
      `}</style>

      {/* ── HOME ── */}
      {screen === "home" && (
        <div style={{ maxWidth: 700, margin: "0 auto", padding: "36px 18px" }}>
          <div style={{ textAlign: "center", marginBottom: 44 }}>
            <div style={{ fontSize: 44, marginBottom: 10 }}>🎩</div>
            <h1 style={{ fontFamily: "'Syne',sans-serif", fontSize: "clamp(24px,5vw,38px)", fontWeight: 800, margin: 0, background: "linear-gradient(135deg,#4ECDC4,#FF6B35,#A78BFA)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
              Jasper — English Coach
            </h1>
            <p style={{ color: "#666", marginTop: 10, fontSize: 14 }}>Straight from Oxford · Business Manager edition</p>
            <div style={{ display: "inline-block", marginTop: 10, padding: "5px 16px", background: "#141414", border: "1px solid #2a2a2a", borderRadius: 20, color: "#4ECDC4", fontSize: 12 }}>
              Niveau <strong>{level}</strong> · {LEVEL_LABELS[level]}
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(260px,1fr))", gap: 14, marginBottom: 24 }}>
            {MODES.map(m => (
              <ModeCard key={m.id} mode={m} onSelect={m => {
                setSelectedMode(m.id);
                if (m.id === "transport") { setDuration(5); setTimeout(() => startSession(), 50); }
                else if (m.id === "freestyle") setScreen("freestyle");
                else setScreen("duration");
              }} />
            ))}
          </div>

          <div style={{ background: "#111", border: "1px solid #1e1e1e", borderRadius: 12, padding: "14px 20px", textAlign: "center" }}>
            <span style={{ color: "#444", fontSize: 12 }}>🎩 Niveau pré-calibré : lycée 2000, pratique occasionnelle · Le diagnostic affine au fil des séances</span>
          </div>
        </div>
      )}

      {/* ── FREESTYLE ── */}
      {screen === "freestyle" && (
        <div style={{ maxWidth: 560, margin: "0 auto", padding: "44px 18px" }}>
          <div style={{ textAlign: "center", marginBottom: 32 }}>
            <div style={{ fontSize: 40, marginBottom: 10 }}>🎯</div>
            <div style={{ fontFamily: "'Syne',sans-serif", fontSize: 24, fontWeight: 800, color: "#FF3CAC", marginBottom: 6 }}>Mode Freestyle</div>
            <div style={{ color: "#666", fontSize: 13 }}>Quel thème veux-tu travailler ?</div>
          </div>

          <div style={{ marginBottom: 20 }}>
            <div style={{ color: "#444", fontSize: 11, letterSpacing: 1, textTransform: "uppercase", marginBottom: 10 }}>Suggestions rapides</div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 7 }}>
              {FREESTYLE_SUGGESTIONS.map(s => (
                <button key={s} onClick={() => setFreestyleInput(s)}
                  style={{ background: freestyleInput === s ? "#FF3CAC" : "#161616", color: freestyleInput === s ? "#000" : "#999", border: `1px solid ${freestyleInput === s ? "#FF3CAC" : "#252525"}`, borderRadius: 18, padding: "7px 14px", fontSize: 12, cursor: "pointer", transition: "all 0.15s" }}>
                  {s}
                </button>
              ))}
            </div>
          </div>

          <div style={{ marginBottom: 18 }}>
            <div style={{ color: "#444", fontSize: 11, letterSpacing: 1, textTransform: "uppercase", marginBottom: 8 }}>Ou écris le tien</div>
            <textarea value={freestyleInput} onChange={e => setFreestyleInput(e.target.value)} rows={2} placeholder="Ex: comment répondre à un refus client en anglais..."
              style={{ width: "100%", background: "#111", border: "2px solid #222", borderRadius: 12, color: "#fff", padding: "12px 14px", fontSize: 13, resize: "none", boxSizing: "border-box", lineHeight: 1.5 }}
              onFocus={e => e.target.style.borderColor = "#FF3CAC"} onBlur={e => e.target.style.borderColor = "#222"} />
          </div>

          <div style={{ marginBottom: 24 }}>
            <div style={{ color: "#444", fontSize: 11, letterSpacing: 1, textTransform: "uppercase", marginBottom: 8 }}>Durée</div>
            <div style={{ display: "flex", gap: 7, flexWrap: "wrap" }}>
              {DURATION_OPTIONS.map(d => (
                <button key={d.value} onClick={() => setDuration(d.value)}
                  style={{ background: duration === d.value ? "#FF3CAC" : "#161616", color: duration === d.value ? "#000" : "#888", border: `1px solid ${duration === d.value ? "#FF3CAC" : "#252525"}`, borderRadius: 10, padding: "9px 16px", fontSize: 13, cursor: "pointer", fontFamily: "'Syne',sans-serif", fontWeight: 700, transition: "all 0.15s" }}>
                  {d.label}
                </button>
              ))}
            </div>
          </div>

          <button disabled={!freestyleInput.trim()}
            onClick={() => { setFreestyleTheme(freestyleInput); startSession(freestyleInput); }}
            style={{ width: "100%", background: freestyleInput.trim() ? "#FF3CAC" : "#1a1a1a", color: freestyleInput.trim() ? "#000" : "#444", border: "none", borderRadius: 12, padding: "16px", fontFamily: "'Syne',sans-serif", fontWeight: 800, fontSize: 15, cursor: freestyleInput.trim() ? "pointer" : "default", transition: "all 0.2s" }}>
            {freestyleInput.trim() ? `🎯 Lancer — "${freestyleInput.slice(0, 30)}${freestyleInput.length > 30 ? "..." : ""}"` : "Choisis un thème"}
          </button>
          <button onClick={() => setScreen("home")} style={{ display: "block", margin: "12px auto 0", background: "transparent", border: "none", color: "#444", fontSize: 12, cursor: "pointer" }}>← Retour</button>
        </div>
      )}

      {/* ── DURATION ── */}
      {screen === "duration" && mode && (
        <div style={{ maxWidth: 520, margin: "0 auto", padding: "60px 18px", textAlign: "center" }}>
          <div style={{ fontSize: 36, marginBottom: 8 }}>{mode.icon}</div>
          <div style={{ color: mode.color, fontFamily: "'Syne',sans-serif", fontSize: 22, fontWeight: 800, marginBottom: 6 }}>{mode.label}</div>
          <div style={{ color: "#666", marginBottom: 28, fontSize: 13 }}>Combien de temps as-tu ?</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10, justifyContent: "center" }}>
            {DURATION_OPTIONS.filter(d => mode.id === "home" || d.value <= 30).map(d => (
              <div key={d.value} onClick={() => { setDuration(d.value); startSession(); }}
                style={{ background: "#1a1a1a", border: `2px solid #333`, borderRadius: 14, padding: "16px 22px", cursor: "pointer", minWidth: 90, transition: "all 0.18s" }}
                onMouseEnter={e => { e.currentTarget.style.background = mode.color; e.currentTarget.style.color = "#000"; e.currentTarget.style.borderColor = mode.color; }}
                onMouseLeave={e => { e.currentTarget.style.background = "#1a1a1a"; e.currentTarget.style.color = "#fff"; e.currentTarget.style.borderColor = "#333"; }}>
                <div style={{ fontFamily: "'Syne',sans-serif", fontSize: 20, fontWeight: 700 }}>{d.label}</div>
                <div style={{ fontSize: 10, opacity: 0.6, marginTop: 3 }}>{d.desc}</div>
              </div>
            ))}
          </div>
          <button onClick={() => setScreen("home")} style={{ marginTop: 24, background: "transparent", border: "1px solid #2a2a2a", color: "#555", borderRadius: 8, padding: "9px 18px", cursor: "pointer", fontSize: 12 }}>← Retour</button>
        </div>
      )}

      {/* ── CHAT ── */}
      {screen === "chat" && mode && (
        <div style={{ maxWidth: 680, margin: "0 auto", display: "flex", flexDirection: "column", height: "100vh" }}>

          {/* Header */}
          <div style={{ padding: "14px 18px", display: "flex", alignItems: "center", justifyContent: "space-between", borderBottom: "1px solid #181818", background: "#0a0a0aee", backdropFilter: "blur(10px)", position: "sticky", top: 0, zIndex: 10 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <button onClick={() => { setScreen("home"); setTimerOn(false); window.speechSynthesis?.cancel(); }} style={{ background: "transparent", border: "none", color: "#555", cursor: "pointer", fontSize: 17, padding: 2 }}>←</button>
              <div style={{ fontSize: 18 }}>{mode.icon}</div>
              <div>
                <div style={{ color: mode.color, fontFamily: "'Syne',sans-serif", fontWeight: 700, fontSize: 13 }}>{mode.label}</div>
                <div style={{ color: "#444", fontSize: 10 }}>Jasper · {level} · {duration} min</div>
              </div>
            </div>
            <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
              <div style={{ textAlign: "right" }}>
                <div style={{ color: mode.color, fontFamily: "'Syne',sans-serif", fontWeight: 700, fontSize: 15 }}>{fmt(elapsed)}</div>
                <div style={{ color: "#333", fontSize: 9 }}>/ {duration}:00</div>
              </div>
              <div style={{ background: "#151515", borderRadius: 8, padding: "3px 10px", color: "#F9D923", fontSize: 12 }}>⭐ {score}</div>
              <button onClick={() => { setVoiceOn(v => !v); window.speechSynthesis?.cancel(); }}
                style={{ background: voiceOn ? mode.color + "20" : "#151515", border: `1px solid ${voiceOn ? mode.color : "#2a2a2a"}`, borderRadius: 8, padding: "5px 9px", cursor: "pointer", fontSize: 15, color: voiceOn ? mode.color : "#444", transition: "all 0.2s" }}>
                {speaking ? "🔊" : voiceOn ? "🔈" : "🔇"}
              </button>
            </div>
          </div>

          {/* Progress */}
          <div style={{ height: 2, background: "#151515" }}>
            <div style={{ height: "100%", background: mode.color, width: `${Math.min((elapsed / (duration * 60)) * 100, 100)}%`, transition: "width 1s linear" }} />
          </div>

          {/* Messages */}
          <div style={{ flex: 1, overflowY: "auto", padding: "18px 14px", display: "flex", flexDirection: "column", gap: 14 }}>
            {messages.map((msg, i) => (
              <div key={i} className="msg" style={{ display: "flex", justifyContent: msg.role === "user" ? "flex-end" : "flex-start" }}>
                {msg.role === "assistant" && (
                  <div style={{ width: 30, height: 30, borderRadius: "50%", background: mode.color, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, marginRight: 8, flexShrink: 0, marginTop: 2 }}>🎩</div>
                )}
                <div style={{ maxWidth: "78%" }}>
                  <div style={{ background: msg.role === "user" ? mode.color : "#161616", color: msg.role === "user" ? "#000" : "#ddd", borderRadius: msg.role === "user" ? "16px 16px 4px 16px" : "16px 16px 16px 4px", padding: "12px 16px", fontSize: 14, lineHeight: 1.65, border: msg.role === "assistant" ? "1px solid #202020" : "none", whiteSpace: "pre-wrap" }}>
                    {msg.content}
                  </div>
                  {msg.role === "assistant" && (
                    <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 4 }}>
                      <TranslationBlock text={msg.content} color={mode.color} />
                      <button onClick={() => speak(msg.content)} title="Réécouter" style={{ background: "transparent", border: "none", cursor: "pointer", color: "#333", fontSize: 12, padding: "3px 5px", borderRadius: 6 }}
                        onMouseEnter={e => e.target.style.color = mode.color} onMouseLeave={e => e.target.style.color = "#333"}>🔁</button>
                    </div>
                  )}
                </div>
              </div>
            ))}
            {loading && (
              <div style={{ display: "flex", gap: 8 }}>
                <div style={{ width: 30, height: 30, borderRadius: "50%", background: mode.color, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13 }}>🎩</div>
                <div style={{ background: "#161616", border: "1px solid #202020", borderRadius: "16px 16px 16px 4px", padding: "12px 16px" }}><Spinner color={mode.color} /></div>
              </div>
            )}
            <div ref={chatEnd} />
          </div>

          {/* Input */}
          <div style={{ padding: "10px 14px", borderTop: "1px solid #181818", background: "#0a0a0a", display: "flex", gap: 8, alignItems: "flex-end" }}>
            <textarea value={input} onChange={e => setInput(e.target.value)}
              onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
              placeholder="Réponds en anglais..." rows={1}
              style={{ flex: 1, background: "#141414", border: "2px solid #202020", borderRadius: 12, color: "#fff", padding: "11px 14px", fontSize: 14, fontFamily: "'DM Sans',sans-serif", resize: "none", maxHeight: 110, lineHeight: 1.5, transition: "border-color 0.2s" }}
              onFocus={e => e.target.style.borderColor = mode.color} onBlur={e => e.target.style.borderColor = "#202020"} />
            <button onClick={startListening} title={listening ? "Stop" : "Parler"}
              style={{ background: listening ? "#ef4444" : "#141414", border: `2px solid ${listening ? "#ef4444" : "#252525"}`, borderRadius: 11, width: 42, height: 42, cursor: "pointer", fontSize: 17, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", animation: listening ? "pulse 1s infinite" : "none", color: listening ? "#fff" : "#555", transition: "all 0.2s" }}>
              {listening ? "⏹" : "🎙"}
            </button>
            <button onClick={send} disabled={!input.trim() || loading}
              style={{ background: !input.trim() || loading ? "#141414" : mode.color, color: !input.trim() || loading ? "#333" : "#000", border: "none", borderRadius: 11, width: 42, height: 42, cursor: !input.trim() || loading ? "default" : "pointer", fontSize: 17, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", transition: "all 0.2s" }}>
              ➤
            </button>
          </div>

          {/* Transport quick buttons */}
          {mode.id === "transport" && (
            <div style={{ padding: "0 14px 10px", display: "flex", gap: 6, flexWrap: "wrap" }}>
              {["A", "B", "C", "True", "False", "Je ne sais pas"].map(o => (
                <button key={o} onClick={() => setInput(o)} style={{ background: "#111", border: "1px solid #252525", color: "#888", borderRadius: 16, padding: "5px 12px", fontSize: 12, cursor: "pointer" }}>{o}</button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
