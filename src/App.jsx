import { useState, useEffect, useCallback } from "react";
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import {
  getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword,
  signOut, onAuthStateChanged, updateProfile
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import {
  getFirestore, collection, addDoc, getDocs, doc, setDoc, getDoc,
  query, where, orderBy, serverTimestamp, updateDoc, deleteDoc
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";




// ─── PASTE YOUR FIREBASE CONFIG HERE ────────────────────────────────────────
// Go to: https://console.firebase.google.com
// Create project → Add Web App → Copy firebaseConfig object below
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyC5j9EpJNcNoJhz6yEMRkAMgGTQ3IBGFM8",
  authDomain: "easytolearn-f6d20.firebaseapp.com",
  projectId: "easytolearn-f6d20",
  storageBucket: "easytolearn-f6d20.firebasestorage.app",
  messagingSenderId: "676559309803",
  appId: "1:676559309803:web:8ed6b24c8796d6bb3427ae",
  measurementId: "G-DGMN1SWL6J"
};
// ─────────────────────────────────────────────────────────────────────────────

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// Admin emails — add your email here to access the admin panel
const ADMIN_EMAILS = ["kartikeypatle132@gmail.com"];

const SUBJECTS = [
  { id:"math", name:"Mathematics", color:"#2563eb", bg:"#dbeafe", emoji:"📐",
    chapters:["Real Numbers","Polynomials","Linear Equations in Two Variables","Quadratic Equations","Arithmetic Progressions","Triangles","Coordinate Geometry","Introduction to Trigonometry","Some Applications of Trigonometry","Circles","Areas Related to Circles","Surface Areas and Volumes","Statistics","Probability"]},
  { id:"science", name:"Science", color:"#059669", bg:"#d1fae5", emoji:"🔬",
    chapters:["Chemical Reactions & Equations","Acids, Bases and Salts","Metals and Non-metals","Carbon and its Compounds","Life Processes","Control and Coordination","How do Organisms Reproduce?","Heredity and Evolution","Light – Reflection and Refraction","Human Eye and Colourful World","Electricity","Magnetic Effects of Electric Current","Our Environment","Management of Natural Resources"]},
  { id:"english", name:"English", color:"#7c3aed", bg:"#ede9fe", emoji:"📚",
    chapters:["A Letter to God","Nelson Mandela: Long Walk to Freedom","Two Stories about Flying","From the Diary of Anne Frank","Glimpses of India","Mijbil the Otter","Madam Rides the Bus","The Sermon at Benares","The Proposal","A Triumph of Surgery","The Thief's Story","The Midnight Visitor","A Question of Trust","Footprints without Feet","The Making of a Scientist"]},
  { id:"sst", name:"Social Science", color:"#d97706", bg:"#fef3c7", emoji:"🗺️",
    chapters:["The Rise of Nationalism in Europe","Nationalism in India","The Making of a Global World","The Age of Industrialisation","Print Culture and the Modern World","Resources and Development","Forest and Wildlife Resources","Water Resources","Agriculture","Minerals and Energy Resources","Manufacturing Industries","Lifelines of National Economy","Power Sharing","Federalism","Democracy and Diversity"]},
  { id:"hindi", name:"Hindi", color:"#dc2626", bg:"#fee2e2", emoji:"📖",
    chapters:["सूरदास के पद","राम-लक्ष्मण-परशुराम संवाद","सवैया और कवित्त","आत्मकथ्य","उत्साह और अट नहीं रही","यह दंतुरित मुस्कान","छाया मत छूना","कन्यादान","संगतकार","नेताजी का चश्मा","बालगोबिन भगत","लखनवी अंदाज़","मानवीय करुणा की दिव्य चमक","एक कहानी यह भी","स्त्री शिक्षा के विरोधी कुतर्कों का खंडन"]},
  { id:"it", name:"Information Technology", color:"#0891b2", bg:"#cffafe", emoji:"🖥️",
    chapters:["Communication Skills","Self-Management Skills","Basic IT Skills","Entrepreneurial Skills","Green Skills","Database Management","Web Applications","Digital Documentation","Electronic Spreadsheet","Internet & Email"]},
];

// ── Firebase helpers ──────────────────────────────────────────────────────────
async function saveQA(user, question, answer, context = {}) {
  try {
    await addDoc(collection(db, "qa_history"), {
      uid: user.uid, email: user.email, displayName: user.displayName,
      question, answer, subject: context.subject || "General",
      chapter: context.chapter || null,
      createdAt: serverTimestamp()
    });
  } catch (e) { console.warn("saveQA failed", e); }
}

async function getUserQA(uid) {
  try {
    const q = query(collection(db, "qa_history"), where("uid", "==", uid), orderBy("createdAt", "desc"));
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch { return []; }
}

async function getAllStudents() {
  try {
    const snap = await getDocs(collection(db, "users"));
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch { return []; }
}

async function getAllQA() {
  try {
    const q = query(collection(db, "qa_history"), orderBy("createdAt", "desc"));
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch { return []; }
}

async function deleteQAEntry(id) {
  try { await deleteDoc(doc(db, "qa_history", id)); return true; } catch { return false; }
}

async function saveUserProfile(user, extra = {}) {
  try {
    await setDoc(doc(db, "users", user.uid), {
      uid: user.uid, email: user.email,
      displayName: user.displayName, ...extra,
      lastLogin: serverTimestamp()
    }, { merge: true });
  } catch (e) { console.warn("saveUserProfile", e); }
}

// ── Root App ──────────────────────────────────────────────────────────────────
export default function App() {
  const [authUser, setAuthUser] = useState(undefined); // undefined = loading
  const [page, setPage] = useState("login");
  const [selectedSubject, setSelectedSubject] = useState(null);
  const [selectedChapter, setSelectedChapter] = useState(null);
  const isAdmin = authUser && ADMIN_EMAILS.includes(authUser.email);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setAuthUser(u || null);
      if (u) { await saveUserProfile(u); setPage("home"); }
      else setPage("login");
    });
    return unsub;
  }, []);

  const handleLogout = async () => { await signOut(auth); setPage("login"); setSelectedSubject(null); setSelectedChapter(null); };

  if (authUser === undefined) return <Loader />;
  if (!authUser) return <LoginPage />;
  if (page === "admin" && isAdmin) return <AdminPanel user={authUser} onBack={() => setPage("home")} onLogout={handleLogout} />;
  if (page === "history") return <HistoryPage user={authUser} onBack={() => setPage("home")} onLogout={handleLogout} />;
  if (page === "chapters" && selectedSubject) return <ChaptersPage subject={selectedSubject} user={authUser} onBack={() => setPage("home")} onLogout={handleLogout} onSelectChapter={(c) => { setSelectedChapter(c); setPage("chapter"); }} />;
  if (page === "chapter" && selectedChapter) return <ChapterPage subject={selectedSubject} chapter={selectedChapter} user={authUser} onBack={() => setPage("chapters")} onLogout={handleLogout} />;
  return <HomePage user={authUser} isAdmin={isAdmin} onLogout={handleLogout}
    onSelectSubject={(s) => { setSelectedSubject(s); setPage("chapters"); }}
    onAdmin={() => setPage("admin")} onHistory={() => setPage("history")} />;
}

function Loader() {
  return <div style={{ minHeight:"100vh", display:"flex", alignItems:"center", justifyContent:"center", background:"linear-gradient(135deg,#1e3a8a,#0891b2)", fontFamily:"'Segoe UI',sans-serif" }}>
    <div style={{ textAlign:"center", color:"#fff" }}>
      <div style={{ fontSize:52, marginBottom:16 }}>🎓</div>
      <p style={{ fontSize:16, opacity:0.8 }}>Loading Easytolearn...</p>
    </div>
  </div>;
}

// ── Login / Register ──────────────────────────────────────────────────────────
function LoginPage() {
  const [tab, setTab] = useState("login");
  const [form, setForm] = useState({ name:"", email:"", password:"", grade:"10th" });
  const [error, setError] = useState(""); const [loading, setLoading] = useState(false);
  const h = e => setForm(f => ({ ...f, [e.target.name]: e.target.value }));

  const isConfigured = firebaseConfig.apiKey !== "YOUR_API_KEY";

  const doAuth = async () => {
    setError(""); setLoading(true);
    if (!isConfigured) { setError("⚙️ Firebase not configured yet. See setup instructions below."); setLoading(false); return; }
    try {
      if (tab === "login") {
        await signInWithEmailAndPassword(auth, form.email, form.password);
      } else {
        if (!form.name) { setError("Please enter your full name."); setLoading(false); return; }
        if (form.password.length < 6) { setError("Password must be at least 6 characters."); setLoading(false); return; }
        const cred = await createUserWithEmailAndPassword(auth, form.email, form.password);
        await updateProfile(cred.user, { displayName: form.name });
        await saveUserProfile(cred.user, { grade: form.grade, joinedAt: serverTimestamp() });
      }
    } catch (e) {
      const msgs = { "auth/email-already-in-use":"Email already registered. Please login.", "auth/user-not-found":"No account found. Please register.", "auth/wrong-password":"Incorrect password.", "auth/invalid-email":"Invalid email address.", "auth/invalid-credential":"Invalid email or password." };
      setError(msgs[e.code] || e.message);
    }
    setLoading(false);
  };

  return (
    <div style={{ minHeight:"100vh", background:"linear-gradient(135deg,#1e3a8a 0%,#1d4ed8 45%,#0891b2 100%)", display:"flex", alignItems:"center", justifyContent:"center", fontFamily:"'Segoe UI',sans-serif", padding:20 }}>
      <div style={{ width:"100%", maxWidth:460 }}>
        <div style={{ textAlign:"center", marginBottom:28 }}>
          <div style={{ fontSize:52 }}>🎓</div>
          <h1 style={{ color:"#fff", fontSize:30, fontWeight:800, margin:"8px 0 4px" }}>Easytolearn</h1>
          <p style={{ color:"rgba(255,255,255,0.7)", margin:0, fontSize:14 }}>Smart Learning for Class 10 · Firebase Powered</p>
        </div>
        <div style={{ background:"#fff", borderRadius:20, padding:28, boxShadow:"0 24px 60px rgba(0,0,0,0.3)" }}>
          {!isConfigured && (
            <div style={{ background:"#fef3c7", border:"1.5px solid #fcd34d", borderRadius:12, padding:"14px 16px", marginBottom:20, fontSize:13 }}>
              <b>⚙️ Firebase Setup Required</b>
              <ol style={{ margin:"8px 0 0", paddingLeft:18, lineHeight:2, color:"#92400e" }}>
                <li>Go to <a href="https://console.firebase.google.com" target="_blank" style={{ color:"#1d4ed8" }}>console.firebase.google.com</a></li>
                <li>Create a new project → Add Web App</li>
                <li>Enable <b>Authentication → Email/Password</b></li>
                <li>Enable <b>Firestore Database</b> (test mode)</li>
                <li>Copy your <code>firebaseConfig</code> into this file's top section</li>
              </ol>
            </div>
          )}
          <div style={{ display:"flex", background:"#f1f5f9", borderRadius:10, padding:3, marginBottom:24 }}>
            {["login","register"].map(t => (
              <button key={t} onClick={() => { setTab(t); setError(""); }} style={{ flex:1, padding:"9px", borderRadius:8, border:"none", fontWeight:600, fontSize:14, cursor:"pointer", background:tab===t?"#1d4ed8":"transparent", color:tab===t?"#fff":"#64748b", transition:"all 0.2s" }}>
                {t==="login"?"Sign In":"Register"}
              </button>
            ))}
          </div>
          {error && <div style={{ background:"#fee2e2", color:"#dc2626", padding:"10px 14px", borderRadius:8, marginBottom:16, fontSize:13, fontWeight:500 }}>{error}</div>}
          <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
            {tab==="register" && <>
              <FInput label="Full Name *" name="name" value={form.name} onChange={h} placeholder="Your full name" />
              <div>
                <label style={{ fontSize:13, fontWeight:600, color:"#374151", display:"block", marginBottom:6 }}>Class</label>
                <select name="grade" value={form.grade} onChange={h} style={{ width:"100%", padding:"10px 12px", border:"1.5px solid #e2e8f0", borderRadius:10, fontSize:14, color:"#1e293b", background:"#fff" }}>
                  <option>10th</option><option>9th</option><option>8th</option>
                </select>
              </div>
            </>}
            <FInput label="Email *" name="email" value={form.email} onChange={h} placeholder="your@email.com" type="email" />
            <FInput label="Password *" name="password" value={form.password} onChange={h} placeholder={tab==="register"?"Min 6 characters":"Enter password"} type="password" />
            <button onClick={doAuth} disabled={loading} style={{ marginTop:8, padding:"13px", background:loading?"#94a3b8":"linear-gradient(135deg,#1d4ed8,#0891b2)", color:"#fff", border:"none", borderRadius:12, fontWeight:700, fontSize:15, cursor:loading?"not-allowed":"pointer" }}>
              {loading ? "Please wait..." : tab==="login" ? "Sign In →" : "Create Account →"}
            </button>
          </div>
          {isConfigured && <p style={{ textAlign:"center", fontSize:12, color:"#94a3b8", marginTop:16 }}>Admin: {ADMIN_EMAILS[0]}</p>}
        </div>
      </div>
    </div>
  );
}

function FInput({ label, name, value, onChange, placeholder, type="text" }) {
  return (
    <div>
      <label style={{ fontSize:13, fontWeight:600, color:"#374151", display:"block", marginBottom:6 }}>{label}</label>
      <input name={name} value={value} onChange={onChange} placeholder={placeholder} type={type}
        style={{ width:"100%", padding:"10px 12px", border:"1.5px solid #e2e8f0", borderRadius:10, fontSize:14, color:"#1e293b", outline:"none", boxSizing:"border-box" }}
        onFocus={e=>e.target.style.borderColor="#1d4ed8"} onBlur={e=>e.target.style.borderColor="#e2e8f0"} />
    </div>
  );
}

// ── NavBar ────────────────────────────────────────────────────────────────────
function NavBar({ user, onLogout, onHome, onAdmin, onHistory, isAdmin, title }) {
  const [open, setOpen] = useState(false);
  const name = user?.displayName || user?.email || "Student";
  return (
    <nav style={{ background:"linear-gradient(135deg,#1e3a8a,#1d4ed8)", padding:"0 20px", display:"flex", alignItems:"center", justifyContent:"space-between", height:60, boxShadow:"0 2px 12px rgba(0,0,0,0.2)", position:"sticky", top:0, zIndex:200, fontFamily:"'Segoe UI',sans-serif" }}>
      <div style={{ display:"flex", alignItems:"center", gap:12 }}>
        <span style={{ fontSize:22, cursor:"pointer" }} onClick={onHome}>🎓</span>
        <span style={{ color:"#fff", fontWeight:800, fontSize:18, cursor:"pointer" }} onClick={onHome}>Easytolearn</span>
        {title && <span style={{ color:"rgba(255,255,255,0.5)", fontSize:13 }}>/ {title}</span>}
      </div>
      <div style={{ display:"flex", alignItems:"center", gap:10, position:"relative" }}>
        {onHistory && <button onClick={onHistory} style={{ background:"rgba(255,255,255,0.15)", border:"1px solid rgba(255,255,255,0.25)", color:"#fff", padding:"6px 12px", borderRadius:8, cursor:"pointer", fontSize:12, fontWeight:500 }}>📋 History</button>}
        {isAdmin && onAdmin && <button onClick={onAdmin} style={{ background:"#f59e0b", border:"none", color:"#fff", padding:"6px 12px", borderRadius:8, cursor:"pointer", fontSize:12, fontWeight:700 }}>⚙ Admin</button>}
        <div onClick={() => setOpen(!open)} style={{ display:"flex", alignItems:"center", gap:8, cursor:"pointer" }}>
          <div style={{ width:34, height:34, borderRadius:"50%", background:"rgba(255,255,255,0.2)", display:"flex", alignItems:"center", justifyContent:"center", color:"#fff", fontWeight:700, fontSize:13 }}>{name[0]?.toUpperCase()}</div>
        </div>
        {open && (
          <div style={{ position:"absolute", top:44, right:0, background:"#fff", borderRadius:12, boxShadow:"0 8px 32px rgba(0,0,0,0.15)", padding:8, minWidth:180, zIndex:999 }}>
            <div style={{ padding:"8px 12px", borderBottom:"1px solid #f1f5f9", marginBottom:4 }}>
              <p style={{ margin:0, fontSize:13, fontWeight:600, color:"#1e293b" }}>{name}</p>
              <p style={{ margin:0, fontSize:11, color:"#94a3b8" }}>{user?.email}</p>
            </div>
            {onHistory && <MenuItem icon="📋" label="Q&A History" onClick={() => { setOpen(false); onHistory(); }} />}
            {isAdmin && onAdmin && <MenuItem icon="⚙" label="Admin Panel" onClick={() => { setOpen(false); onAdmin(); }} />}
            <MenuItem icon="🚪" label="Logout" onClick={() => { setOpen(false); onLogout(); }} danger />
          </div>
        )}
      </div>
    </nav>
  );
}

function MenuItem({ icon, label, onClick, danger }) {
  return (
    <button onClick={onClick} style={{ width:"100%", padding:"9px 12px", background:"transparent", border:"none", cursor:"pointer", display:"flex", alignItems:"center", gap:10, fontSize:13, color:danger?"#dc2626":"#374151", borderRadius:8, textAlign:"left" }}
      onMouseEnter={e=>e.currentTarget.style.background="#f8fafc"} onMouseLeave={e=>e.currentTarget.style.background="transparent"}>
      <span>{icon}</span> {label}
    </button>
  );
}

// ── Home Page ─────────────────────────────────────────────────────────────────
function HomePage({ user, isAdmin, onLogout, onSelectSubject, onAdmin, onHistory }) {
  const [q, setQ] = useState(""); const [ans, setAns] = useState(""); const [loading, setLoading] = useState(false);

  const askQuestion = async () => {
    if (!q.trim()) return;
    setLoading(true); setAns("");
    try {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method:"POST", headers:{ "Content-Type":"application/json" },
        body: JSON.stringify({ model:"claude-sonnet-4-20250514", max_tokens:1000,
          messages:[{ role:"user", content:`You are an expert Class 10 teacher. Answer clearly with examples and key points: ${q}` }] })
      });
      const data = await res.json();
      const answer = data.content?.[0]?.text || "Could not get answer.";
      setAns(answer);
      await saveQA(user, q, answer, { subject: "General" });
    } catch { setAns("Network error. Try again."); }
    setLoading(false);
  };

  return (
    <div style={{ minHeight:"100vh", background:"#f8fafc", fontFamily:"'Segoe UI',sans-serif" }}>
      <NavBar user={user} onLogout={onLogout} onHome={() => {}} onAdmin={isAdmin ? onAdmin : null} onHistory={onHistory} isAdmin={isAdmin} />
      <div style={{ background:"linear-gradient(135deg,#1e3a8a 0%,#1d4ed8 55%,#0891b2 100%)", padding:"44px 24px 52px", textAlign:"center" }}>
        <h2 style={{ color:"#fff", margin:"0 0 6px", fontSize:26, fontWeight:800 }}>Welcome, {user?.displayName?.split(" ")[0] || "Student"}! 👋</h2>
        <p style={{ color:"rgba(255,255,255,0.75)", margin:"0 0 28px", fontSize:15 }}>Ask anything. Learn everything. Powered by AI + Firebase.</p>
        <div style={{ maxWidth:620, margin:"0 auto" }}>
          <div style={{ display:"flex", gap:10 }}>
            <input value={q} onChange={e=>setQ(e.target.value)} onKeyDown={e=>e.key==="Enter"&&askQuestion()} placeholder="Ask any question... e.g. What is photosynthesis?" style={{ flex:1, padding:"13px 18px", borderRadius:12, border:"none", fontSize:15, outline:"none", boxShadow:"0 4px 16px rgba(0,0,0,0.1)" }} />
            <button onClick={askQuestion} disabled={loading} style={{ padding:"13px 22px", background:loading?"#64748b":"#f59e0b", color:"#fff", border:"none", borderRadius:12, fontWeight:700, fontSize:15, cursor:loading?"not-allowed":"pointer", whiteSpace:"nowrap" }}>
              {loading?"...":"Ask →"}
            </button>
          </div>
          {(ans||loading) && (
            <div style={{ marginTop:14, background:"rgba(255,255,255,0.12)", borderRadius:14, padding:"18px 20px", textAlign:"left", border:"1px solid rgba(255,255,255,0.2)", backdropFilter:"blur(8px)" }}>
              {loading ? <p style={{ color:"rgba(255,255,255,0.7)", margin:0 }}>🤖 Thinking...</p>
                : <><p style={{ color:"#fbbf24", fontWeight:600, fontSize:12, margin:"0 0 8px" }}>🤖 AI Answer · Saved to your history</p><p style={{ margin:0, color:"#fff", fontSize:14, lineHeight:1.8, whiteSpace:"pre-wrap" }}>{ans}</p></>}
            </div>
          )}
        </div>
      </div>

      <div style={{ maxWidth:1100, margin:"0 auto", padding:"36px 24px" }}>
        <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:24 }}>
          <div>
            <h3 style={{ margin:0, fontSize:22, fontWeight:700, color:"#1e293b" }}>📚 Class 10 Subjects</h3>
            <p style={{ margin:"5px 0 0", color:"#64748b", fontSize:13 }}>Tap a subject to explore chapters with AI explanations</p>
          </div>
          <button onClick={onHistory} style={{ padding:"9px 18px", background:"#fff", border:"1.5px solid #e2e8f0", borderRadius:10, color:"#374151", fontSize:13, fontWeight:600, cursor:"pointer" }}>📋 My Q&A History</button>
        </div>
        <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(270px,1fr))", gap:18 }}>
          {SUBJECTS.map(s => (
            <SubjectCard key={s.id} subject={s} onClick={() => onSelectSubject(s)} />
          ))}
        </div>

        <div style={{ marginTop:40, background:"#fff", borderRadius:16, padding:24, border:"1.5px solid #e2e8f0" }}>
          <h3 style={{ margin:"0 0 18px", fontSize:18, fontWeight:700, color:"#1e293b" }}>🔥 What Easytolearn offers</h3>
          <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(200px,1fr))", gap:14 }}>
            {[
              { icon:"🔐", t:"Firebase Auth", d:"Secure login with real accounts stored in the cloud" },
              { icon:"🗄️", t:"Firestore DB", d:"Your Q&A history saved securely in Google's database" },
              { icon:"🤖", t:"AI Answers", d:"Claude AI answers every question with detailed explanations" },
              { icon:"⚙️", t:"Admin Panel", d:"Admins can view all students and manage Q&A history" },
            ].map(f => (
              <div key={f.t} style={{ padding:16, background:"#f8fafc", borderRadius:12 }}>
                <div style={{ fontSize:26, marginBottom:8 }}>{f.icon}</div>
                <p style={{ margin:"0 0 4px", fontSize:13, fontWeight:700, color:"#1e293b" }}>{f.t}</p>
                <p style={{ margin:0, fontSize:12, color:"#64748b", lineHeight:1.5 }}>{f.d}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function SubjectCard({ subject: s, onClick }) {
  const [hover, setHover] = useState(false);
  return (
    <div onClick={onClick}
      onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
      style={{ background:"#fff", borderRadius:16, padding:22, cursor:"pointer", border:`1.5px solid ${hover?s.color:"#e2e8f0"}`, transition:"all 0.2s", transform:hover?"translateY(-4px)":"none", boxShadow:hover?`0 12px 28px ${s.color}22`:"none", position:"relative", overflow:"hidden" }}>
      <div style={{ position:"absolute", top:-16, right:-16, width:70, height:70, borderRadius:"50%", background:s.bg, opacity:0.6 }} />
      <div style={{ fontSize:38, marginBottom:12 }}>{s.emoji}</div>
      <h4 style={{ margin:"0 0 5px", fontSize:16, fontWeight:700, color:"#1e293b" }}>{s.name}</h4>
      <p style={{ margin:0, color:"#64748b", fontSize:12 }}>{s.chapters.length} Chapters</p>
      <div style={{ marginTop:14, display:"flex", alignItems:"center" }}>
        <span style={{ background:s.bg, color:s.color, padding:"4px 10px", borderRadius:20, fontSize:11, fontWeight:600 }}>Class 10</span>
        <span style={{ marginLeft:"auto", color:s.color, fontWeight:700, fontSize:16 }}>→</span>
      </div>
    </div>
  );
}

// ── Q&A History Page ──────────────────────────────────────────────────────────
function HistoryPage({ user, onBack, onLogout }) {
  const [history, setHistory] = useState([]); const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("All");

  useEffect(() => {
    getUserQA(user.uid).then(h => { setHistory(h); setLoading(false); });
  }, [user.uid]);

  const subjects = ["All", ...new Set(history.map(h => h.subject).filter(Boolean))];
  const filtered = filter === "All" ? history : history.filter(h => h.subject === filter);

  return (
    <div style={{ minHeight:"100vh", background:"#f8fafc", fontFamily:"'Segoe UI',sans-serif" }}>
      <NavBar user={user} onLogout={onLogout} onHome={onBack} title="Q&A History" />
      <div style={{ background:"linear-gradient(135deg,#1e3a8a,#1d4ed8)", padding:"36px 24px", color:"#fff" }}>
        <button onClick={onBack} style={{ background:"rgba(255,255,255,0.2)", border:"1px solid rgba(255,255,255,0.3)", color:"#fff", padding:"7px 14px", borderRadius:8, cursor:"pointer", fontSize:12, marginBottom:18 }}>← Back</button>
        <h2 style={{ margin:"0 0 6px", fontSize:24, fontWeight:800 }}>📋 My Q&A History</h2>
        <p style={{ margin:0, opacity:0.75, fontSize:14 }}>{history.length} questions saved · Powered by Firebase Firestore</p>
      </div>
      <div style={{ maxWidth:860, margin:"0 auto", padding:"28px 24px" }}>
        <div style={{ display:"flex", gap:8, flexWrap:"wrap", marginBottom:22 }}>
          {subjects.map(s => (
            <button key={s} onClick={() => setFilter(s)} style={{ padding:"7px 14px", borderRadius:20, border:`1.5px solid ${filter===s?"#1d4ed8":"#e2e8f0"}`, background:filter===s?"#1d4ed8":"#fff", color:filter===s?"#fff":"#64748b", fontSize:12, fontWeight:600, cursor:"pointer" }}>{s}</button>
          ))}
        </div>
        {loading ? <LoadingSpinner text="Loading your history from Firestore..." />
          : filtered.length === 0 ? <EmptyState icon="📋" text="No questions yet. Start learning!" />
          : (
            <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
              {filtered.map(item => (
                <div key={item.id} style={{ background:"#fff", borderRadius:14, padding:"18px 20px", border:"1.5px solid #e2e8f0" }}>
                  <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:10 }}>
                    <span style={{ background:"#dbeafe", color:"#1d4ed8", padding:"3px 10px", borderRadius:20, fontSize:11, fontWeight:600 }}>{item.subject || "General"}</span>
                    {item.chapter && <span style={{ background:"#f1f5f9", color:"#64748b", padding:"3px 10px", borderRadius:20, fontSize:11 }}>{item.chapter}</span>}
                    <span style={{ marginLeft:"auto", color:"#94a3b8", fontSize:11 }}>{item.createdAt?.toDate?.()?.toLocaleDateString?.() || "Recent"}</span>
                  </div>
                  <p style={{ margin:"0 0 10px", fontWeight:600, color:"#1e293b", fontSize:14 }}>Q: {item.question}</p>
                  <p style={{ margin:0, color:"#64748b", fontSize:13, lineHeight:1.7, borderLeft:"3px solid #1d4ed8", paddingLeft:12 }}>{item.answer?.slice(0, 280)}{item.answer?.length > 280 ? "..." : ""}</p>
                </div>
              ))}
            </div>
          )}
      </div>
    </div>
  );
}

// ── Admin Panel ───────────────────────────────────────────────────────────────
function AdminPanel({ user, onBack, onLogout }) {
  const [tab, setTab] = useState("students");
  const [students, setStudents] = useState([]); const [qa, setQA] = useState([]);
  const [loading, setLoading] = useState(true); const [deleting, setDeleting] = useState(null);
  const [search, setSearch] = useState("");

  useEffect(() => {
    Promise.all([getAllStudents(), getAllQA()]).then(([s, q]) => { setStudents(s); setQA(q); setLoading(false); });
  }, []);

  const handleDelete = async (id) => {
    setDeleting(id);
    const ok = await deleteQAEntry(id);
    if (ok) setQA(prev => prev.filter(q => q.id !== id));
    setDeleting(null);
  };

  const filteredStudents = students.filter(s => s.email?.toLowerCase().includes(search.toLowerCase()) || s.displayName?.toLowerCase().includes(search.toLowerCase()));
  const filteredQA = qa.filter(q => q.question?.toLowerCase().includes(search.toLowerCase()) || q.email?.toLowerCase().includes(search.toLowerCase()));

  const statCards = [
    { label:"Total Students", value:students.length, icon:"👥", color:"#1d4ed8" },
    { label:"Total Q&A Entries", value:qa.length, icon:"💬", color:"#059669" },
    { label:"Active Today", value:qa.filter(q => { try { return q.createdAt?.toDate?.()?.toDateString() === new Date().toDateString(); } catch { return false; } }).length, icon:"🔥", color:"#d97706" },
    { label:"Subjects Used", value:new Set(qa.map(q=>q.subject)).size, icon:"📚", color:"#7c3aed" },
  ];

  return (
    <div style={{ minHeight:"100vh", background:"#f8fafc", fontFamily:"'Segoe UI',sans-serif" }}>
      <NavBar user={user} onLogout={onLogout} onHome={onBack} title="Admin Panel" isAdmin />
      <div style={{ background:"linear-gradient(135deg,#1e293b,#334155)", padding:"36px 24px", color:"#fff" }}>
        <button onClick={onBack} style={{ background:"rgba(255,255,255,0.15)", border:"1px solid rgba(255,255,255,0.25)", color:"#fff", padding:"7px 14px", borderRadius:8, cursor:"pointer", fontSize:12, marginBottom:18 }}>← Back to Home</button>
        <h2 style={{ margin:"0 0 6px", fontSize:24, fontWeight:800 }}>⚙️ Admin Dashboard</h2>
        <p style={{ margin:0, opacity:0.7, fontSize:14 }}>Manage students and Q&A history · Firebase Firestore</p>
      </div>

      <div style={{ maxWidth:1100, margin:"0 auto", padding:"28px 24px" }}>
        {loading ? <LoadingSpinner text="Loading data from Firestore..." /> : (
          <>
            <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(200px,1fr))", gap:14, marginBottom:28 }}>
              {statCards.map(c => (
                <div key={c.label} style={{ background:"#fff", borderRadius:14, padding:"18px 20px", border:"1.5px solid #e2e8f0", borderLeft:`4px solid ${c.color}` }}>
                  <div style={{ fontSize:24, marginBottom:6 }}>{c.icon}</div>
                  <p style={{ margin:"0 0 2px", fontSize:26, fontWeight:800, color:c.color }}>{c.value}</p>
                  <p style={{ margin:0, fontSize:12, color:"#64748b" }}>{c.label}</p>
                </div>
              ))}
            </div>

            <div style={{ background:"#fff", borderRadius:16, border:"1.5px solid #e2e8f0", overflow:"hidden" }}>
              <div style={{ padding:"16px 20px", borderBottom:"1.5px solid #e2e8f0", display:"flex", alignItems:"center", gap:14, flexWrap:"wrap" }}>
                <div style={{ display:"flex", background:"#f1f5f9", borderRadius:10, padding:3 }}>
                  {["students","qa"].map(t => (
                    <button key={t} onClick={() => setTab(t)} style={{ padding:"8px 18px", borderRadius:8, border:"none", fontWeight:600, fontSize:13, cursor:"pointer", background:tab===t?"#1d4ed8":"transparent", color:tab===t?"#fff":"#64748b" }}>
                      {t==="students"?"👥 Students":"💬 Q&A History"}
                    </button>
                  ))}
                </div>
                <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search..." style={{ padding:"8px 14px", border:"1.5px solid #e2e8f0", borderRadius:10, fontSize:13, outline:"none", minWidth:200 }} />
                <span style={{ marginLeft:"auto", fontSize:12, color:"#94a3b8" }}>{tab==="students"?filteredStudents.length:filteredQA.length} results</span>
              </div>

              {tab === "students" && (
                <div style={{ overflowX:"auto" }}>
                  <table style={{ width:"100%", borderCollapse:"collapse", fontSize:13 }}>
                    <thead>
                      <tr style={{ background:"#f8fafc" }}>
                        {["Name","Email","Grade","Joined","Questions Asked"].map(h => (
                          <th key={h} style={{ padding:"12px 16px", textAlign:"left", fontWeight:600, color:"#64748b", borderBottom:"1.5px solid #e2e8f0", whiteSpace:"nowrap" }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {filteredStudents.length === 0 ? (
                        <tr><td colSpan={5} style={{ padding:"40px", textAlign:"center", color:"#94a3b8" }}>No students found</td></tr>
                      ) : filteredStudents.map(s => (
                        <tr key={s.id} style={{ borderBottom:"1px solid #f1f5f9" }}
                          onMouseEnter={e=>e.currentTarget.style.background="#f8fafc"} onMouseLeave={e=>e.currentTarget.style.background=""}>
                          <td style={{ padding:"12px 16px", fontWeight:600, color:"#1e293b" }}>
                            <div style={{ display:"flex", alignItems:"center", gap:10 }}>
                              <div style={{ width:30, height:30, borderRadius:"50%", background:"#dbeafe", color:"#1d4ed8", display:"flex", alignItems:"center", justifyContent:"center", fontWeight:700, fontSize:12 }}>{s.displayName?.[0]?.toUpperCase()||"?"}</div>
                              {s.displayName || "—"}
                            </div>
                          </td>
                          <td style={{ padding:"12px 16px", color:"#64748b" }}>{s.email}</td>
                          <td style={{ padding:"12px 16px" }}><span style={{ background:"#d1fae5", color:"#059669", padding:"2px 8px", borderRadius:20, fontSize:11, fontWeight:600 }}>{s.grade||"10th"}</span></td>
                          <td style={{ padding:"12px 16px", color:"#94a3b8" }}>{s.joinedAt?.toDate?.()?.toLocaleDateString?.() || "—"}</td>
                          <td style={{ padding:"12px 16px", fontWeight:700, color:"#1d4ed8" }}>{qa.filter(q=>q.uid===s.uid).length}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {tab === "qa" && (
                <div style={{ display:"flex", flexDirection:"column" }}>
                  {filteredQA.length === 0 ? <EmptyState icon="💬" text="No Q&A entries found" />
                    : filteredQA.map(item => (
                      <div key={item.id} style={{ padding:"16px 20px", borderBottom:"1px solid #f1f5f9", display:"flex", gap:14, alignItems:"flex-start" }}>
                        <div style={{ flex:1 }}>
                          <div style={{ display:"flex", flexWrap:"wrap", gap:8, marginBottom:8 }}>
                            <span style={{ background:"#dbeafe", color:"#1d4ed8", padding:"2px 10px", borderRadius:20, fontSize:11, fontWeight:600 }}>{item.email}</span>
                            <span style={{ background:"#f1f5f9", color:"#64748b", padding:"2px 10px", borderRadius:20, fontSize:11 }}>{item.subject}</span>
                            {item.chapter && <span style={{ background:"#fef3c7", color:"#92400e", padding:"2px 10px", borderRadius:20, fontSize:11 }}>{item.chapter}</span>}
                            <span style={{ marginLeft:"auto", color:"#94a3b8", fontSize:11 }}>{item.createdAt?.toDate?.()?.toLocaleString?.() || "—"}</span>
                          </div>
                          <p style={{ margin:"0 0 6px", fontWeight:600, color:"#1e293b", fontSize:13 }}>Q: {item.question}</p>
                          <p style={{ margin:0, color:"#64748b", fontSize:12, lineHeight:1.6 }}>{item.answer?.slice(0,200)}...</p>
                        </div>
                        <button onClick={() => handleDelete(item.id)} disabled={deleting===item.id} style={{ flexShrink:0, padding:"6px 12px", background:"#fee2e2", color:"#dc2626", border:"none", borderRadius:8, cursor:"pointer", fontSize:12, fontWeight:600 }}>
                          {deleting===item.id ? "..." : "🗑 Delete"}
                        </button>
                      </div>
                    ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ── Chapters Page ─────────────────────────────────────────────────────────────
function ChaptersPage({ subject, user, onBack, onLogout, onSelectChapter }) {
  return (
    <div style={{ minHeight:"100vh", background:"#f8fafc", fontFamily:"'Segoe UI',sans-serif" }}>
      <NavBar user={user} onLogout={onLogout} onHome={onBack} title={subject.name} />
      <div style={{ background:`linear-gradient(135deg,${subject.color},${subject.color}bb)`, padding:"36px 24px", color:"#fff" }}>
        <button onClick={onBack} style={{ background:"rgba(255,255,255,0.2)", border:"1px solid rgba(255,255,255,0.3)", color:"#fff", padding:"7px 14px", borderRadius:8, cursor:"pointer", fontSize:12, marginBottom:18 }}>← Back</button>
        <div style={{ display:"flex", alignItems:"center", gap:16 }}>
          <span style={{ fontSize:48 }}>{subject.emoji}</span>
          <div><h2 style={{ margin:"0 0 4px", fontSize:24, fontWeight:800 }}>{subject.name}</h2><p style={{ margin:0, opacity:0.8, fontSize:13 }}>Class 10 · {subject.chapters.length} Chapters</p></div>
        </div>
      </div>
      <div style={{ maxWidth:860, margin:"0 auto", padding:"28px 24px" }}>
        <h3 style={{ margin:"0 0 18px", fontSize:18, fontWeight:700, color:"#1e293b" }}>All Chapters</h3>
        <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
          {subject.chapters.map((ch, i) => (
            <div key={ch} onClick={() => onSelectChapter(ch)}
              style={{ background:"#fff", borderRadius:12, padding:"16px 20px", cursor:"pointer", border:"1.5px solid #e2e8f0", display:"flex", alignItems:"center", gap:14, transition:"all 0.18s" }}
              onMouseEnter={e=>{e.currentTarget.style.borderColor=subject.color;e.currentTarget.style.transform="translateX(6px)";}}
              onMouseLeave={e=>{e.currentTarget.style.borderColor="#e2e8f0";e.currentTarget.style.transform="none";}}>
              <div style={{ width:34, height:34, borderRadius:"50%", background:subject.bg, color:subject.color, display:"flex", alignItems:"center", justifyContent:"center", fontWeight:700, fontSize:13, flexShrink:0 }}>{i+1}</div>
              <span style={{ flex:1, fontSize:14, fontWeight:600, color:"#1e293b" }}>{ch}</span>
              <span style={{ color:subject.color, fontSize:16 }}>→</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── Chapter Detail Page ───────────────────────────────────────────────────────
function ChapterPage({ subject, chapter, user, onBack, onLogout }) {
  const [content, setContent] = useState(null); const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState("explain");
  const [userQ, setUserQ] = useState(""); const [userAns, setUserAns] = useState(""); const [askLoading, setAskLoading] = useState(false);

  useEffect(() => {
    (async () => {
      setLoading(true); setContent(null);
      const prompt = `You are a Class 10 expert teacher. For chapter "${chapter}" from ${subject.name}, respond ONLY with raw JSON (no markdown fences):
{"summary":"2-3 sentence overview","keyPoints":["5 key concepts"],"explanation":"3-4 paragraph detailed explanation","formulas":[{"name":"formula name","formula":"expression","description":"what it means"}],"importantQuestions":[{"q":"question","a":"detailed answer"},{"q":"question","a":"answer"},{"q":"question","a":"answer"},{"q":"question","a":"answer"},{"q":"question","a":"answer"}],"diagramDescription":"description of key diagram or reaction","reactions":["equation1","equation2"],"tips":["exam tip 1","tip 2","tip 3"]}`;
      try {
        const res = await fetch("https://api.anthropic.com/v1/messages", {
          method:"POST", headers:{ "Content-Type":"application/json" },
          body: JSON.stringify({ model:"claude-sonnet-4-20250514", max_tokens:1000, messages:[{ role:"user", content:prompt }] })
        });
        const data = await res.json();
        const text = data.content?.[0]?.text || "{}";
        setContent(JSON.parse(text.replace(/```json|```/g,"").trim()));
      } catch { setContent({ error:"Failed to load. Try again." }); }
      setLoading(false);
    })();
  }, [chapter]);

  const askCustom = async () => {
    if (!userQ.trim()) return;
    setAskLoading(true); setUserAns("");
    try {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method:"POST", headers:{ "Content-Type":"application/json" },
        body: JSON.stringify({ model:"claude-sonnet-4-20250514", max_tokens:1000, messages:[{ role:"user", content:`Class 10 teacher. Chapter: "${chapter}" (${subject.name}). Answer clearly: ${userQ}` }] })
      });
      const data = await res.json();
      const answer = data.content?.[0]?.text || "Could not get answer.";
      setUserAns(answer);
      await saveQA(user, userQ, answer, { subject: subject.name, chapter });
    } catch { setUserAns("Network error."); }
    setAskLoading(false);
  };

  const tabs = [{ id:"explain", label:"📖 Explanation" },{ id:"formulas", label:"🔢 Formulas" },{ id:"questions", label:"❓ Q&A" },{ id:"ask", label:"🤖 Ask AI" },{ id:"tips", label:"💡 Tips" }];

  return (
    <div style={{ minHeight:"100vh", background:"#f8fafc", fontFamily:"'Segoe UI',sans-serif" }}>
      <NavBar user={user} onLogout={onLogout} onHome={onBack} title={subject.name} />
      <div style={{ background:`linear-gradient(135deg,${subject.color},${subject.color}bb)`, padding:"32px 24px", color:"#fff" }}>
        <button onClick={onBack} style={{ background:"rgba(255,255,255,0.2)", border:"1px solid rgba(255,255,255,0.3)", color:"#fff", padding:"7px 14px", borderRadius:8, cursor:"pointer", fontSize:12, marginBottom:16 }}>← Back</button>
        <h2 style={{ margin:"0 0 4px", fontSize:22, fontWeight:800 }}>{chapter}</h2>
        <p style={{ margin:0, opacity:0.8, fontSize:13 }}>{subject.emoji} {subject.name} · Q&A auto-saved to Firebase</p>
      </div>

      <div style={{ maxWidth:960, margin:"0 auto", padding:"0 24px 40px" }}>
        <div style={{ display:"flex", gap:8, overflowX:"auto", padding:"18px 0 14px", borderBottom:"1.5px solid #e2e8f0", marginBottom:24 }}>
          {tabs.map(t => (
            <button key={t.id} onClick={() => setActiveTab(t.id)} style={{ padding:"8px 16px", borderRadius:8, border:`1.5px solid ${activeTab===t.id?subject.color:"#e2e8f0"}`, background:activeTab===t.id?subject.bg:"#fff", color:activeTab===t.id?subject.color:"#64748b", cursor:"pointer", fontSize:13, fontWeight:600, whiteSpace:"nowrap", transition:"all 0.18s" }}>
              {t.label}
            </button>
          ))}
        </div>

        {loading && <LoadingSpinner text="AI is preparing your lesson..." />}
        {content?.error && <div style={{ background:"#fee2e2", color:"#dc2626", padding:20, borderRadius:12 }}>{content.error}</div>}

        {content && !content.error && (
          <>
            {activeTab==="explain" && (
              <div style={{ display:"flex", flexDirection:"column", gap:18 }}>
                <Card title="📌 Overview"><p style={{ margin:0, lineHeight:1.8, color:"#374151", fontSize:15 }}>{content.summary}</p></Card>
                <Card title="🔑 Key Concepts">
                  <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(220px,1fr))", gap:10 }}>
                    {content.keyPoints?.map((k,i) => (
                      <div key={i} style={{ display:"flex", gap:10, padding:"10px 14px", background:subject.bg, borderRadius:10 }}>
                        <span style={{ color:subject.color, fontWeight:800 }}>✓</span>
                        <span style={{ fontSize:13, color:"#374151", lineHeight:1.5 }}>{k}</span>
                      </div>
                    ))}
                  </div>
                </Card>
                <Card title="📝 Detailed Explanation"><p style={{ margin:0, lineHeight:1.85, color:"#374151", fontSize:14, whiteSpace:"pre-wrap" }}>{content.explanation}</p></Card>
                {content.diagramDescription && (
                  <div style={{ background:"linear-gradient(135deg,#f0f9ff,#e0f2fe)", borderRadius:16, padding:22, border:`1.5px solid ${subject.color}44` }}>
                    <h4 style={{ margin:"0 0 12px", fontSize:16, fontWeight:700, color:"#1e293b" }}>🖼️ Key Diagram</h4>
                    <div style={{ background:"#fff", borderRadius:12, padding:20, border:"1.5px dashed #93c5fd", textAlign:"center" }}>
                      <div style={{ fontSize:36, marginBottom:10 }}>📊</div>
                      <p style={{ margin:0, color:"#374151", fontSize:14, lineHeight:1.7 }}>{content.diagramDescription}</p>
                    </div>
                  </div>
                )}
                {content.reactions?.filter(Boolean).length > 0 && (
                  <Card title="⚗️ Reactions / Equations">
                    {content.reactions.filter(Boolean).map((r,i) => (
                      <div key={i} style={{ background:"#fef3c7", border:"1px solid #fcd34d", borderRadius:10, padding:"12px 16px", marginBottom:10, fontFamily:"'Courier New',monospace", fontSize:14, color:"#92400e" }}>{r}</div>
                    ))}
                  </Card>
                )}
              </div>
            )}

            {activeTab==="formulas" && (
              <Card title="🔢 Formulas & Equations">
                {!content.formulas?.length ? <p style={{ color:"#94a3b8", textAlign:"center", padding:"30px 0" }}>No specific formulas for this chapter.</p>
                  : content.formulas.map((f,i) => (
                    <div key={i} style={{ border:"1.5px solid #e2e8f0", borderRadius:12, overflow:"hidden", marginBottom:14 }}>
                      <div style={{ background:subject.bg, padding:"9px 16px", borderBottom:"1px solid #e2e8f0" }}><span style={{ fontWeight:700, color:subject.color, fontSize:13 }}>{f.name}</span></div>
                      <div style={{ padding:16 }}>
                        <div style={{ background:"#1e293b", color:"#fbbf24", padding:"12px 18px", borderRadius:8, fontFamily:"'Courier New',monospace", fontSize:16, textAlign:"center", marginBottom:10 }}>{f.formula}</div>
                        <p style={{ margin:0, color:"#64748b", fontSize:13, lineHeight:1.6 }}>{f.description}</p>
                      </div>
                    </div>
                  ))}
              </Card>
            )}

            {activeTab==="questions" && (
              <div style={{ display:"flex", flexDirection:"column", gap:12 }}>
                {content.importantQuestions?.map((item,i) => <Accordion key={i} index={i+1} q={item.q} a={item.a} color={subject.color} bg={subject.bg} />)}
              </div>
            )}

            {activeTab==="ask" && (
              <Card title="🤖 Ask AI — Answers auto-saved to Firebase">
                <p style={{ margin:"0 0 16px", color:"#64748b", fontSize:13 }}>Ask anything about "{chapter}" and it'll be saved to your history.</p>
                <textarea value={userQ} onChange={e=>setUserQ(e.target.value)} placeholder={`Ask about ${chapter}...`} rows={3} style={{ width:"100%", padding:"12px 16px", border:"1.5px solid #e2e8f0", borderRadius:12, fontSize:14, resize:"vertical", outline:"none", boxSizing:"border-box", fontFamily:"inherit" }}
                  onFocus={e=>e.target.style.borderColor=subject.color} onBlur={e=>e.target.style.borderColor="#e2e8f0"} />
                <button onClick={askCustom} disabled={askLoading} style={{ marginTop:10, padding:"11px 22px", background:askLoading?"#94a3b8":subject.color, color:"#fff", border:"none", borderRadius:10, fontWeight:700, fontSize:14, cursor:askLoading?"not-allowed":"pointer" }}>
                  {askLoading?"Thinking...":"Get Answer + Save →"}
                </button>
                {userAns && (
                  <div style={{ marginTop:18, background:"#f8fafc", borderRadius:12, padding:18, border:`1.5px solid ${subject.color}44` }}>
                    <p style={{ margin:"0 0 10px", color:subject.color, fontWeight:700, fontSize:12 }}>🤖 Answer · Saved to Firebase ✓</p>
                    <p style={{ margin:0, lineHeight:1.8, color:"#374151", fontSize:14, whiteSpace:"pre-wrap" }}>{userAns}</p>
                  </div>
                )}
              </Card>
            )}

            {activeTab==="tips" && (
              <Card title="💡 Exam Tips">
                {content.tips?.map((tip,i) => (
                  <div key={i} style={{ display:"flex", gap:14, padding:"14px", background:i%2===0?"#f8fafc":"#fff", borderRadius:10, marginBottom:8 }}>
                    <div style={{ width:30, height:30, borderRadius:"50%", background:"#fef3c7", color:"#d97706", display:"flex", alignItems:"center", justifyContent:"center", fontWeight:800, fontSize:12, flexShrink:0 }}>{i+1}</div>
                    <p style={{ margin:0, lineHeight:1.7, color:"#374151", fontSize:14, paddingTop:5 }}>{tip}</p>
                  </div>
                ))}
              </Card>
            )}
          </>
        )}
      </div>
    </div>
  );
}

// ── Shared Components ─────────────────────────────────────────────────────────
function Card({ title, children }) {
  return (
    <div style={{ background:"#fff", borderRadius:16, padding:"22px 24px", border:"1.5px solid #e2e8f0" }}>
      {title && <h3 style={{ margin:"0 0 16px", fontSize:17, fontWeight:700, color:"#1e293b" }}>{title}</h3>}
      {children}
    </div>
  );
}

function Accordion({ index, q, a, color, bg }) {
  const [open, setOpen] = useState(false);
  return (
    <div style={{ background:"#fff", borderRadius:12, border:`1.5px solid ${open?color:"#e2e8f0"}`, overflow:"hidden", transition:"border-color 0.18s" }}>
      <div onClick={() => setOpen(!open)} style={{ padding:"15px 18px", cursor:"pointer", display:"flex", alignItems:"center", gap:12 }}>
        <div style={{ width:28, height:28, borderRadius:"50%", background:bg, color, display:"flex", alignItems:"center", justifyContent:"center", fontWeight:700, fontSize:12, flexShrink:0 }}>Q{index}</div>
        <span style={{ flex:1, fontWeight:600, color:"#1e293b", fontSize:13, lineHeight:1.4 }}>{q}</span>
        <span style={{ color, fontWeight:700, fontSize:16, transition:"transform 0.2s", transform:open?"rotate(90deg)":"none" }}>›</span>
      </div>
      {open && <div style={{ padding:"0 18px 18px 58px", borderTop:`1px solid ${color}22`, background:"#fafafa" }}><p style={{ margin:"14px 0 0", lineHeight:1.8, color:"#374151", fontSize:13, whiteSpace:"pre-wrap" }}>{a}</p></div>}
    </div>
  );
}

function LoadingSpinner({ text }) {
  return (
    <div style={{ textAlign:"center", padding:"60px 20px" }}>
      <div style={{ fontSize:36, marginBottom:14 }}>⟳</div>
      <p style={{ color:"#64748b", fontSize:15 }}>{text}</p>
    </div>
  );
}

function EmptyState({ icon, text }) {
  return (
    <div style={{ textAlign:"center", padding:"60px 20px" }}>
      <div style={{ fontSize:40, marginBottom:12 }}>{icon}</div>
      <p style={{ color:"#94a3b8", fontSize:15 }}>{text}</p>
    </div>
  );
}
