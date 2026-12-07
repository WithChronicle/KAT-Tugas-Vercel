// DeltaCloud front-end. Semua data diambil dari back-end lewat HTTP (fetch ke API_BASE).
const API_BASE = window.API_BASE || "";            // "" = origin yang sama (Flask); isi mis. "http://<IP-EC2>:5000" bila beda host
const $ = (s, el = document) => el.querySelector(s);
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const ICON = {
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  doc: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6"/>',
  card: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18"/>',
  out: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
  home: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  layers: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>',
};
const icon = n => `<svg viewBox="0 0 24 24">${ICON[n]}</svg>`;

let token = localStorage.getItem("dc_token");
let user = JSON.parse(localStorage.getItem("dc_user") || "null");

let DEMO = false;                                   // true bila back-end tidak terjangkau -> pakai mockApi (js/mock-api.js)
async function detectBackend() {
  try { const r = await fetch(API_BASE + "/api/health", { cache: "no-store" }); const j = await r.json(); DEMO = !(r.ok && j.status === "ok"); }
  catch (e) { DEMO = true; }
  $("#demo").classList.toggle("hidden", !DEMO);
}

async function api(path, method = "GET", body) {
  if (DEMO) return window.mockApi(path, method, body);
  const res = await fetch(API_BASE + "/api" + path, {
    method, headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && path !== "/login") { logout(); throw new Error("Sesi berakhir"); }
  if (!res.ok) throw new Error(data.error || "Terjadi kesalahan");
  return data;
}

// ---------- layout ----------
const NAV = [["dashboard", "Dashboard", "grid"], ["equipment", "Equipment", "doc"], ["members", "Members", "users"], ["loans", "Loans", "card"]];
function mountShell() {
  $("#logoL").innerHTML = $("#logoS").innerHTML = icon("layers");
  $("#iSearch").innerHTML = icon("search"); $("#iHome").innerHTML = icon("home");
  $("#logout").innerHTML = icon("out") + "<span>Logout</span>";
  $("#nav").innerHTML = NAV.map(([id, t, i]) => `<a class="nav-item" href="#/${id}" data-id="${id}">${icon(i)}<span>${t}</span></a>`).join("")
    + `<a class="nav-item" href="team.html">${icon("users")}<span>Tim Kami</span></a>`;
}
function logout() { token = null; localStorage.removeItem("dc_token"); localStorage.removeItem("dc_user"); route(); }

// ---------- views ----------
const badge = s => `<span class="badge b-${s}">${s}</span>`;
const empty = t => `<p class="empty">${t}</p>`;

async function viewDashboard() {
  const d = await api("/dashboard");
  const max = Math.max(1, ...d.trends.map(t => t.count));
  const chart = d.trends.length ? `<div class="chart">${d.trends.map(t => `<div class="col">${t.count}<div class="bar ${t.count === max ? "max" : ""}" style="height:${(t.count / max) * 85}%"></div></div>`).join("")}</div>
    <div class="chart-labels">${d.trends.map(t => `<span>${esc(t.category)}</span>`).join("")}</div>` : empty("Belum ada data");
  const recent = d.recent_loans.length ? `<table><tr><th>Loan ID</th><th>Member</th><th>Status</th></tr>${d.recent_loans.map(l =>
    `<tr><td class="mono">${l.code}</td><td>${esc(l.member)}</td><td>${badge(l.status)}</td></tr>`).join("")}</table>` : empty("Belum ada peminjaman");
  return `<h1>Dashboard</h1><div class="grid3">
    <div class="card stat"><div class="top">Total Equipment<span class="chip">${icon("doc")}</span></div><div class="num">${d.total_equipment}</div></div>
    <div class="card stat hl"><div class="top">Active Loans<span class="chip">${icon("card")}</span></div><div class="num">${d.active_loans}</div></div>
    <div class="card stat warn"><div class="top">Overdue Items<span class="chip">${icon("clock")}</span></div><div class="num">${d.overdue_items}</div></div></div>
    <div class="grid2"><div class="card"><h3>Monthly Borrowing Trends</h3><small>Jumlah peminjaman berdasarkan kategori</small>${chart}</div>
    <div class="card"><h3>Recent Loans</h3><div style="margin-top:14px">${recent}</div></div></div>`;
}

async function viewEquipment() {
  const list = await api("/equipment");
  return `<div class="toolbar"><h1>Equipment</h1><button class="btn primary" data-act="add-eq">+ Tambah Barang</button></div><div class="card">
    ${list.length ? `<table><tr><th>ID</th><th>Nama</th><th>Kategori</th><th>Stok tersedia</th><th></th></tr>${list.map(e =>
      `<tr><td class="mono">E${String(e.id).padStart(2, "0")}</td><td>${esc(e.name)}</td><td>${esc(e.category)}</td><td>${e.stock}</td>
      <td><div class="actions"><button class="btn sm" data-act="edit-eq" data-id="${e.id}">Edit</button><button class="btn sm danger" data-act="del-eq" data-id="${e.id}">Hapus</button></div></td></tr>`).join("")}</table>` : empty("Belum ada barang")}</div>`;
}

async function viewMembers() {
  const list = await api("/members");
  return `<div class="toolbar"><h1>Members</h1><button class="btn primary" data-act="add-mem">+ Tambah Anggota</button></div><div class="card">
    ${list.length ? `<table><tr><th>ID</th><th>Nama</th><th>NIM</th><th>Email</th><th></th></tr>${list.map(m =>
      `<tr><td class="mono">M${String(m.id).padStart(2, "0")}</td><td>${esc(m.name)}</td><td>${esc(m.nim)}</td><td>${esc(m.email)}</td>
      <td><div class="actions"><button class="btn sm danger" data-act="del-mem" data-id="${m.id}">Hapus</button></div></td></tr>`).join("")}</table>` : empty("Belum ada anggota")}</div>`;
}

async function viewLoans() {
  const list = await api("/loans");
  return `<div class="toolbar"><h1>Loans</h1><button class="btn primary" data-act="add-loan">+ Pinjam Barang</button></div><div class="card">
    ${list.length ? `<table><tr><th>Loan ID</th><th>Barang</th><th>Member</th><th>Tgl pinjam</th><th>Jatuh tempo</th><th>Status</th><th></th></tr>${list.map(l =>
      `<tr><td class="mono">${l.code}</td><td>${esc(l.equipment)}</td><td>${esc(l.member)}</td><td>${l.loan_date}</td><td>${l.due_date}</td><td>${badge(l.status)}</td>
      <td><div class="actions">${l.status !== "Returned" ? `<button class="btn sm" data-act="return" data-id="${l.id}">Kembalikan</button>` : ""}</div></td></tr>`).join("")}</table>` : empty("Belum ada peminjaman")}</div>`;
}
const VIEWS = { dashboard: viewDashboard, equipment: viewEquipment, members: viewMembers, loans: viewLoans };

// ---------- modal forms ----------
function openModal(title, fields, onSubmit, values = {}) {
  $("#modalBody").innerHTML = `<h2>${title}</h2><form>${fields.map(f => `<label>${f.label}${f.options
    ? `<select name="${f.name}" required>${f.options.map(o => `<option value="${o[0]}">${esc(o[1])}</option>`).join("")}</select>`
    : `<input name="${f.name}" type="${f.type || "text"}" value="${esc(values[f.name] ?? "")}" ${f.req === false ? "" : "required"}>`}</label>`).join("")}
    <p class="err" id="mErr"></p><div class="actions"><button type="button" class="btn" id="mCancel">Batal</button><button class="btn primary">Simpan</button></div></form>`;
  $("#modal").classList.remove("hidden");
  $("#mCancel").onclick = closeModal;
  $("#modalBody form").onsubmit = async e => {
    e.preventDefault();
    try { await onSubmit(Object.fromEntries(new FormData(e.target))); closeModal(); render(); }
    catch (err) { $("#mErr").textContent = err.message; }
  };
}
const closeModal = () => $("#modal").classList.add("hidden");
const EQ_FIELDS = [{ label: "Nama barang", name: "name" }, { label: "Kategori", name: "category" }, { label: "Stok", name: "stock", type: "number" }];

async function onAction(e) {
  const b = e.target.closest("[data-act]"); if (!b) return;
  const id = b.dataset.id;
  try {
    if (b.dataset.act === "add-eq") openModal("Tambah Barang", EQ_FIELDS, d => api("/equipment", "POST", d), { stock: 1 });
    if (b.dataset.act === "edit-eq") { const cur = (await api("/equipment")).find(x => x.id == id); openModal("Edit Barang", EQ_FIELDS, d => api("/equipment/" + id, "PUT", d), cur); }
    if (b.dataset.act === "del-eq" && confirm("Hapus barang ini?")) { await api("/equipment/" + id, "DELETE"); render(); }
    if (b.dataset.act === "add-mem") openModal("Tambah Anggota", [{ label: "Nama", name: "name" }, { label: "NIM", name: "nim" }, { label: "Email", name: "email", type: "email", req: false }], d => api("/members", "POST", d));
    if (b.dataset.act === "del-mem" && confirm("Hapus anggota ini?")) { await api("/members/" + id, "DELETE"); render(); }
    if (b.dataset.act === "return") { await api(`/loans/${id}/return`, "POST"); render(); }
    if (b.dataset.act === "add-loan") {
      const [eq, mem] = await Promise.all([api("/equipment"), api("/members")]);
      const due = new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10);
      openModal("Pinjam Barang", [
        { label: "Barang", name: "equipment_id", options: eq.filter(x => x.stock > 0).map(x => [x.id, `${x.name} (stok ${x.stock})`]) },
        { label: "Member", name: "member_id", options: mem.map(x => [x.id, x.name]) },
        { label: "Jatuh tempo", name: "due_date", type: "date" }], d => api("/loans", "POST", d), { due_date: due });
    }
  } catch (err) { alert(err.message); }
}

// ---------- routing ----------
async function render() {
  const id = (location.hash.replace("#/", "") || "dashboard");
  const name = VIEWS[id] ? id : "dashboard";
  document.querySelectorAll(".nav-item[data-id]").forEach(a => a.classList.toggle("active", a.dataset.id === name));
  $("#view").innerHTML = '<p class="empty">Memuat…</p>';
  try { $("#view").innerHTML = await VIEWS[name](); } catch (err) { $("#view").innerHTML = empty(esc(err.message)); }
}
function route() {
  const authed = !!token;
  $("#login").classList.toggle("hidden", authed); $("#app").classList.toggle("hidden", !authed);
  if (authed) { $("#uName").textContent = user?.name || "Admin Lab"; $("#uRole").textContent = user?.role || "Laboran"; render(); }
}

mountShell();
$("#logout").onclick = logout;
$("#view").addEventListener("click", onAction);
window.addEventListener("hashchange", () => token && render());
$("#loginForm").onsubmit = async e => {
  e.preventDefault();
  try {
    const r = await api("/login", "POST", Object.fromEntries(new FormData(e.target)));
    token = r.token; user = { name: r.name, role: r.role };
    localStorage.setItem("dc_token", token); localStorage.setItem("dc_user", JSON.stringify(user)); route();
  } catch (err) { $("#loginErr").textContent = err.message; }
};
$("#q").addEventListener("input", e => {                      // pencarian cepat: filter baris tabel yang sedang tampil
  const q = e.target.value.toLowerCase();
  document.querySelectorAll("#view tr").forEach((tr, i) => { if (i) tr.style.display = tr.textContent.toLowerCase().includes(q) ? "" : "none"; });
});
detectBackend().then(route);
