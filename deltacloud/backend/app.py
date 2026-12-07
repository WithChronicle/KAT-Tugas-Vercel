"""DeltaCloud - Lab Borrowing System (REST API, Flask + SQLite).
Front-end berkomunikasi dengan back-end lewat protokol HTTP (fetch -> /api/...)."""
import os, secrets, sqlite3
from datetime import date, timedelta
from flask import Flask, g, jsonify, request, send_from_directory

BASE = os.path.dirname(os.path.abspath(__file__))
DB = os.environ.get("DB_PATH", os.path.join(BASE, "deltacloud.db"))
ADMIN_USER = os.environ.get("ADMIN_USER", "admin")
ADMIN_PASS = os.environ.get("ADMIN_PASS", "admin123")
TOKENS = set()

app = Flask(__name__, static_folder=os.path.join(BASE, "..", "frontend"), static_url_path="")


# ---------- database ----------
def db():
    if "db" not in g:
        g.db = sqlite3.connect(DB)
        g.db.row_factory = sqlite3.Row
    return g.db

@app.teardown_appcontext
def close_db(_):
    d = g.pop("db", None)
    if d:
        d.close()

def init_db():
    con = sqlite3.connect(DB)
    con.executescript("""
    CREATE TABLE IF NOT EXISTS equipment(id INTEGER PRIMARY KEY, name TEXT NOT NULL, category TEXT NOT NULL, stock INTEGER NOT NULL DEFAULT 1);
    CREATE TABLE IF NOT EXISTS members(id INTEGER PRIMARY KEY, name TEXT NOT NULL, nim TEXT NOT NULL, email TEXT);
    CREATE TABLE IF NOT EXISTS loans(id INTEGER PRIMARY KEY, equipment_id INTEGER NOT NULL, member_id INTEGER NOT NULL,
        loan_date TEXT NOT NULL, due_date TEXT NOT NULL, return_date TEXT);""")
    if con.execute("SELECT COUNT(*) FROM equipment").fetchone()[0] == 0:
        t = date.today()
        con.executemany("INSERT INTO equipment(name,category,stock) VALUES(?,?,?)", [
            ("MikroTik Router RB750", "Networking", 2), ("Switch 24-Port", "Networking", 2),
            ("Raspberry Pi 4", "Computing", 5), ("Crimping Tool Kit", "Peripheral", 3)])
        con.executemany("INSERT INTO members(name,nim,email) VALUES(?,?,?)", [
            ("Nadia Kusuma", "2211102001", "nadia@student.telkomuniversity.ac.id"),
            ("Rizky Pratama", "2211102014", "rizky@student.telkomuniversity.ac.id"),
            ("Salsa Amelia", "2211102027", "salsa@student.telkomuniversity.ac.id")])
        # (equipment, member, hari pinjam, hari jatuh tempo, hari kembali) relatif terhadap hari ini.
        # #L01 belum kembali dan lewat jatuh tempo (Overdue); sisanya riwayat yang sudah kembali.
        data = [(1, 1, -14, -7, None), (3, 2, -20, -13, -14), (3, 3, -12, -5, -6),
                (2, 2, -9, -2, -3), (4, 3, -8, -1, -2), (3, 1, -6, 1, -1)]
        con.executemany(
            "INSERT INTO loans(equipment_id,member_id,loan_date,due_date,return_date) VALUES(?,?,?,?,?)",
            [(e, m, str(t + timedelta(l)), str(t + timedelta(d)), None if r is None else str(t + timedelta(r)))
             for e, m, l, d, r in data])
        con.execute("UPDATE equipment SET stock=stock-1 WHERE id=1")  # barang #L01 sedang dipinjam
    con.commit()
    con.close()


# ---------- helpers ----------
def rows(sql, args=()):
    return [dict(r) for r in db().execute(sql, args).fetchall()]

LOAN_SQL = """SELECT l.*, e.name AS equipment, e.category, m.name AS member FROM loans l
    JOIN equipment e ON e.id=l.equipment_id JOIN members m ON m.id=l.member_id ORDER BY l.id DESC"""

def loan_out(l):
    l["code"] = f"#L{l['id']:02d}"
    if l["return_date"]:
        l["status"] = "Returned"
    else:
        l["status"] = "Overdue" if l["due_date"] < str(date.today()) else "Active"
    return l

@app.before_request
def auth():
    if request.path.startswith("/api/") and request.path not in ("/api/login", "/api/health") and request.method != "OPTIONS":
        if request.headers.get("Authorization", "").replace("Bearer ", "") not in TOKENS:
            return jsonify(error="Unauthorized"), 401

@app.after_request
def cors(resp):  # agar front-end boleh dihosting di origin lain (mis. GitHub Pages / S3)
    resp.headers["Access-Control-Allow-Origin"] = "*"
    resp.headers["Access-Control-Allow-Headers"] = "Content-Type, Authorization"
    resp.headers["Access-Control-Allow-Methods"] = "GET, POST, PUT, DELETE, OPTIONS"
    return resp

def missing(d, *keys):
    m = [k for k in keys if d.get(k) in (None, "")]
    return (jsonify(error="Field wajib: " + ", ".join(m)), 400) if m else None


# ---------- routes ----------
@app.get("/")
def index():
    return send_from_directory(app.static_folder, "index.html")

@app.get("/api/health")
def health():
    return jsonify(status="ok")

@app.route("/api/<path:_>", methods=["OPTIONS"])
def options(_):
    return "", 204

@app.post("/api/login")
def login():
    d = request.get_json(silent=True) or {}
    if d.get("username") == ADMIN_USER and d.get("password") == ADMIN_PASS:
        tok = secrets.token_hex(16)
        TOKENS.add(tok)
        return jsonify(token=tok, name="Admin Lab", role="Laboran")
    return jsonify(error="Username atau password salah"), 401

@app.get("/api/dashboard")
def dashboard():
    loans = [loan_out(l) for l in rows(LOAN_SQL)]
    trend = rows("""SELECT e.category AS category, COUNT(*) AS count FROM loans l
                    JOIN equipment e ON e.id=l.equipment_id GROUP BY e.category ORDER BY count DESC""")
    return jsonify(total_equipment=rows("SELECT COUNT(*) c FROM equipment")[0]["c"],
                   active_loans=sum(l["status"] != "Returned" for l in loans),
                   overdue_items=sum(l["status"] == "Overdue" for l in loans),
                   trends=trend,
                   recent_loans=sorted(loans, key=lambda l: (l["status"] == "Returned", -l["id"]))[:5])  # yang belum kembali tampil dulu

@app.get("/api/equipment")
def eq_list():
    return jsonify(rows("SELECT * FROM equipment ORDER BY id"))

@app.post("/api/equipment")
def eq_add():
    d = request.get_json(silent=True) or {}
    bad = missing(d, "name", "category")
    if bad:
        return bad
    cur = db().execute("INSERT INTO equipment(name,category,stock) VALUES(?,?,?)",
                       (d["name"], d["category"], int(d.get("stock", 1))))
    db().commit()
    return jsonify(id=cur.lastrowid), 201

@app.put("/api/equipment/<int:i>")
def eq_edit(i):
    d = request.get_json(silent=True) or {}
    bad = missing(d, "name", "category")
    if bad:
        return bad
    db().execute("UPDATE equipment SET name=?,category=?,stock=? WHERE id=?",
                 (d["name"], d["category"], int(d.get("stock", 0)), i))
    db().commit()
    return jsonify(ok=True)

@app.delete("/api/equipment/<int:i>")
def eq_del(i):
    if rows("SELECT 1 FROM loans WHERE equipment_id=?", (i,)):
        return jsonify(error="Barang masih punya riwayat peminjaman"), 409
    db().execute("DELETE FROM equipment WHERE id=?", (i,))
    db().commit()
    return jsonify(ok=True)

@app.get("/api/members")
def mem_list():
    return jsonify(rows("SELECT * FROM members ORDER BY id"))

@app.post("/api/members")
def mem_add():
    d = request.get_json(silent=True) or {}
    bad = missing(d, "name", "nim")
    if bad:
        return bad
    cur = db().execute("INSERT INTO members(name,nim,email) VALUES(?,?,?)", (d["name"], d["nim"], d.get("email")))
    db().commit()
    return jsonify(id=cur.lastrowid), 201

@app.delete("/api/members/<int:i>")
def mem_del(i):
    if rows("SELECT 1 FROM loans WHERE member_id=?", (i,)):
        return jsonify(error="Anggota masih punya riwayat peminjaman"), 409
    db().execute("DELETE FROM members WHERE id=?", (i,))
    db().commit()
    return jsonify(ok=True)

@app.get("/api/loans")
def loan_list():
    return jsonify([loan_out(l) for l in rows(LOAN_SQL)])

@app.post("/api/loans")
def loan_add():
    d = request.get_json(silent=True) or {}
    bad = missing(d, "equipment_id", "member_id", "due_date")
    if bad:
        return bad
    eq = rows("SELECT * FROM equipment WHERE id=?", (d["equipment_id"],))
    if not eq or eq[0]["stock"] < 1:
        return jsonify(error="Stok barang habis"), 409
    cur = db().execute("INSERT INTO loans(equipment_id,member_id,loan_date,due_date) VALUES(?,?,?,?)",
                       (d["equipment_id"], d["member_id"], str(date.today()), d["due_date"]))
    db().execute("UPDATE equipment SET stock=stock-1 WHERE id=?", (d["equipment_id"],))
    db().commit()
    return jsonify(id=cur.lastrowid), 201

@app.post("/api/loans/<int:i>/return")
def loan_return(i):
    l = rows("SELECT * FROM loans WHERE id=?", (i,))
    if not l or l[0]["return_date"]:
        return jsonify(error="Peminjaman tidak ditemukan atau sudah dikembalikan"), 404
    db().execute("UPDATE loans SET return_date=? WHERE id=?", (str(date.today()), i))
    db().execute("UPDATE equipment SET stock=stock+1 WHERE id=?", (l[0]["equipment_id"],))
    db().commit()
    return jsonify(ok=True)


init_db()
if __name__ == "__main__":
    app.run(host=os.environ.get("HOST", "0.0.0.0"), port=int(os.environ.get("PORT", 5000)))
