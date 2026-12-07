const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const COLORS = ["#05976A", "#18222E", "#E8590B", "#0E7490"];
const initials = n => n.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join("");

document.getElementById("members").innerHTML = (window.MEMBERS || []).map((m, i) => {
  const avatar = m.photo
    ? `<img class="avatar-lg" src="${esc(m.photo)}" alt="Foto ${esc(m.name)}">`
    : `<div class="avatar-lg" style="background:${COLORS[i % COLORS.length]}" aria-hidden="true">${esc(initials(m.name))}</div>`;
  const links = [m.github && `<a href="${esc(m.github)}" target="_blank" rel="noopener">GitHub</a>`, m.email && `<a href="mailto:${esc(m.email)}">Email</a>`].filter(Boolean).join("");
  return `<article class="member">
    ${avatar}
    <h3>${esc(m.name)}</h3>
    <span class="role">${esc(m.role || "Anggota Tim")}</span>
    ${window.SHOW_NIM ? `<p class="nim">NIM ${esc(m.nim)}</p>` : ""}
    <p class="meta">S1 Teknik Informatika · IF-12-02</p>
    ${m.bio ? `<p class="bio">${esc(m.bio)}</p>` : ""}
    ${links ? `<div class="links">${links}</div>` : ""}
  </article>`;
}).join("");
document.getElementById("count").textContent = (window.MEMBERS || []).length;
