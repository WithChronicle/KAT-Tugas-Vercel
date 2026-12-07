// Back-end tiruan untuk MODE DEMO: meniru endpoint Flask dengan data di localStorage (per browser).
(function () {
  const KEY = "dc_demo_db_v1";
  const day = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
  let mem = null;

  function seed() {
    return {
      seq: { equipment: 4, members: 3, loans: 6 },
      equipment: [
        { id: 1, name: "MikroTik Router RB750", category: "Networking", stock: 1 },
        { id: 2, name: "Switch 24-Port", category: "Networking", stock: 2 },
        { id: 3, name: "Raspberry Pi 4", category: "Computing", stock: 5 },
        { id: 4, name: "Crimping Tool Kit", category: "Peripheral", stock: 3 }],
      members: [
        { id: 1, name: "Nadia Kusuma", nim: "2211102001", email: "nadia@student.telkomuniversity.ac.id" },
        { id: 2, name: "Rizky Pratama", nim: "2211102014", email: "rizky@student.telkomuniversity.ac.id" },
        { id: 3, name: "Salsa Amelia", nim: "2211102027", email: "salsa@student.telkomuniversity.ac.id" }],
      loans: [[1, 1, -14, -7, null], [3, 2, -20, -13, -14], [3, 3, -12, -5, -6], [2, 2, -9, -2, -3], [4, 3, -8, -1, -2], [3, 1, -6, 1, -1]]
        .map(([e, m, l, d, r], i) => ({ id: i + 1, equipment_id: e, member_id: m, loan_date: day(l), due_date: day(d), return_date: r === null ? null : day(r) })),
    };
  }
  function load() {
    if (mem) return mem;
    try { const s = localStorage.getItem(KEY); if (s) return (mem = JSON.parse(s)); } catch (e) { /* storage dimatikan */ }
    return (mem = seed());
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch (e) { /* abaikan */ } }
  const fail = msg => { throw new Error(msg); };
  const need = (d, ...k) => { const m = k.filter(x => d[x] === undefined || d[x] === null || d[x] === ""); if (m.length) fail("Field wajib: " + m.join(", ")); };

  function loanOut(db, l) {
    const e = db.equipment.find(x => x.id == l.equipment_id) || {}, m = db.members.find(x => x.id == l.member_id) || {};
    const status = l.return_date ? "Returned" : (l.due_date < day(0) ? "Overdue" : "Active");
    return { ...l, code: "#L" + String(l.id).padStart(2, "0"), equipment: e.name, category: e.category, member: m.name, status };
  }

  window.mockApi = async function (path, method, body) {
    const db = load(); body = body || {};
    let m;
    if (path === "/login" && method === "POST") {
      if (body.username === "admin" && body.password === "admin123") return { token: "demo-token", name: "Admin Lab", role: "Laboran" };
      fail("Username atau password salah");
    }
    if (path === "/dashboard") {
      const loans = db.loans.slice().reverse().map(l => loanOut(db, l));
      const counts = {};
      loans.forEach(l => { counts[l.category] = (counts[l.category] || 0) + 1; });
      return {
        total_equipment: db.equipment.length,
        active_loans: loans.filter(l => l.status !== "Returned").length,
        overdue_items: loans.filter(l => l.status === "Overdue").length,
        trends: Object.entries(counts).map(([category, count]) => ({ category, count })).sort((a, b) => b.count - a.count),
        recent_loans: loans.slice().sort((a, b) => (a.status === "Returned") - (b.status === "Returned") || b.id - a.id).slice(0, 5),
      };
    }
    if (path === "/equipment") {
      if (method === "GET") return db.equipment.slice();
      need(body, "name", "category");
      const row = { id: ++db.seq.equipment, name: body.name, category: body.category, stock: parseInt(body.stock || 1, 10) };
      db.equipment.push(row); save(); return { id: row.id };
    }
    if ((m = path.match(/^\/equipment\/(\d+)$/))) {
      const id = +m[1], i = db.equipment.findIndex(x => x.id === id);
      if (method === "PUT") { need(body, "name", "category"); if (i >= 0) db.equipment[i] = { id, name: body.name, category: body.category, stock: parseInt(body.stock || 0, 10) }; save(); return { ok: true }; }
      if (method === "DELETE") { if (db.loans.some(l => l.equipment_id === id)) fail("Barang masih punya riwayat peminjaman"); db.equipment = db.equipment.filter(x => x.id !== id); save(); return { ok: true }; }
    }
    if (path === "/members") {
      if (method === "GET") return db.members.slice();
      need(body, "name", "nim");
      const row = { id: ++db.seq.members, name: body.name, nim: body.nim, email: body.email || null };
      db.members.push(row); save(); return { id: row.id };
    }
    if ((m = path.match(/^\/members\/(\d+)$/)) && method === "DELETE") {
      const id = +m[1];
      if (db.loans.some(l => l.member_id === id)) fail("Anggota masih punya riwayat peminjaman");
      db.members = db.members.filter(x => x.id !== id); save(); return { ok: true };
    }
    if (path === "/loans") {
      if (method === "GET") return db.loans.slice().reverse().map(l => loanOut(db, l));
      need(body, "equipment_id", "member_id", "due_date");
      const e = db.equipment.find(x => x.id == body.equipment_id);
      if (!e || e.stock < 1) fail("Stok barang habis");
      const row = { id: ++db.seq.loans, equipment_id: +body.equipment_id, member_id: +body.member_id, loan_date: day(0), due_date: body.due_date, return_date: null };
      db.loans.push(row); e.stock -= 1; save(); return { id: row.id };
    }
    if ((m = path.match(/^\/loans\/(\d+)\/return$/)) && method === "POST") {
      const l = db.loans.find(x => x.id === +m[1]);
      if (!l || l.return_date) fail("Peminjaman tidak ditemukan atau sudah dikembalikan");
      l.return_date = day(0); db.equipment.find(x => x.id === l.equipment_id).stock += 1; save(); return { ok: true };
    }
    fail("Endpoint tidak dikenal: " + method + " " + path);
  };
})();
