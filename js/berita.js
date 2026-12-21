(function () {
  const BUCKET_NAME = "simkal-foto";
  let blobFoto1 = null;
  let blobFoto2 = null;
  let allBeritaCache = [];
  let activeFilter = "SEMUA";

  function showToast(msg) {
    const t = document.getElementById("toast");
    if (!t) return alert(msg);
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(window.__t);
    window.__t = setTimeout(() => t.classList.remove("show"), 2800);
  }

  function getUser() {
    try {
      return JSON.parse(localStorage.getItem("simkal_user") || "null");
    } catch (_e) {
      return null;
    }
  }

  function escapeHtml(s) {
    return String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatTanggal(iso) {
    if (!iso) return "-";
    try {
      return new Date(iso).toLocaleDateString("id-ID", {
        day: "numeric",
        month: "long",
        year: "numeric"
      });
    } catch (_e) {
      return iso;
    }
  }

  async function sbReq(path, options = {}) {
    const { supabaseUrl, supabaseAnonKey } = window.APP_CONFIG || {};
    const headers = {
      apikey: supabaseAnonKey,
      "Content-Type": "application/json",
      ...(options.headers || {})
    };
    if (supabaseAnonKey && supabaseAnonKey.startsWith("eyJ")) {
      headers.Authorization = `Bearer ${supabaseAnonKey}`;
    }
    const res = await fetch(`${supabaseUrl}/rest/v1/${path}`, {
      ...options,
      headers
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => "");
      throw new Error(`HTTP ${res.status}: ${txt}`);
    }
    const text = await res.text();
    return text ? JSON.parse(text) : null;
  }

  async function uploadFotoBerita(blob, username, idx) {
    const { supabaseUrl, supabaseAnonKey } = window.APP_CONFIG || {};
    const safeUser = String(username || "pamong").replace(/[^a-zA-Z0-9_-]/g, "_");
    const filePath = `berita/${safeUser}_${Date.now()}_${idx}.jpg`;

    const headers = {
      apikey: supabaseAnonKey,
      "Content-Type": "image/jpeg"
    };
    if (supabaseAnonKey && supabaseAnonKey.startsWith("eyJ")) {
      headers.Authorization = `Bearer ${supabaseAnonKey}`;
    }

    const res = await fetch(`${supabaseUrl}/storage/v1/object/${BUCKET_NAME}/${filePath}`, {
      method: "POST",
      headers,
      body: blob
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => "");
      throw new Error(`Gagal upload foto ${idx}: ${res.status} ${txt}`);
    }
    return `${supabaseUrl}/storage/v1/object/public/${BUCKET_NAME}/${filePath}`;
  }

  function kompresKeBlob(file, cb) {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const maxW = 1080;
        const scale = Math.min(1, maxW / img.width);
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);

        const dataUrl = canvas.toDataURL("image/jpeg", 0.8);
        canvas.toBlob((blob) => cb(blob, dataUrl), "image/jpeg", 0.8);
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  }

  // =========================================================
  // 1. SUNTIK TAB "BERITA" DI BOTTOM NAV & VIEW HALAMAN BERITA
  // =========================================================
  function pastikanTabBerita() {
    const user = getUser();
    const isPamong = user && user.role !== "warga";
    const nav = document.querySelector(".bottom-nav");
    const main = document.querySelector("main") || document.querySelector(".app-shell");
    if (!nav || !main) return;

    let btnNav = document.getElementById("navBtnBerita");
    let view = document.getElementById("view-berita");

    if (!isPamong) {
      if (btnNav) btnNav.remove();
      if (view) view.remove();
      nav.style.gridTemplateColumns = "repeat(4, 1fr)";
      return;
    }

    if (!view) {
      view = document.createElement("section");
      view.id = "view-berita";
      view.className = "tab-view";
      view.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
          <h2 style="font-size:22px;font-weight:800;margin:0;">Berita</h2>
          <button id="btnHeaderBuatBerita" type="button" style="border:none;border-radius:999px;padding:9px 15px;background:var(--primary);color:#fff;font-weight:700;font-size:13px;cursor:pointer;box-shadow:0 4px 12px var(--primary-glow);">
            + Buat Berita
          </button>
        </div>

        <div style="position:relative;margin-bottom:12px;">
          <input id="inputCariBerita" type="search" placeholder="Cari berita..." style="width:100%;padding:11px 14px 11px 38px;border-radius:14px;border:1px solid var(--border);background:var(--surface);color:var(--text);font-size:14px;box-sizing:border-box;" />
          <span style="position:absolute;left:13px;top:50%;transform:translateY(-50%);opacity:0.55;font-size:14px;">🔍</span>
        </div>

        <div id="beritaFilterPills" class="pill-tabs" style="margin-bottom:12px;">
          <button class="pill active" data-bfilter="SEMUA">Semua</button>
          <button class="pill" data-bfilter="KALURAHAN">Kalurahan</button>
          <button class="pill" data-bfilter="KEGIATAN">Kegiatan</button>
          <button class="pill" data-bfilter="PENGUMUMAN">Pengumuman</button>
          <button class="pill" data-bfilter="MENUNGGU">Menunggu</button>
        </div>

        <div id="beritaCardList">
          <p class="muted" style="text-align:center;padding:24px 0;">Memuat berita...</p>
        </div>
      `;
      main.appendChild(view);

      document.getElementById("btnHeaderBuatBerita").onclick = () => window.bukaModalBerita();
      document.getElementById("inputCariBerita").oninput = () => renderListBerita();
      document.getElementById("beritaFilterPills").addEventListener("click", (e) => {
        const pill = e.target.closest("[data-bfilter]");
        if (!pill) return;
        document.querySelectorAll("#beritaFilterPills .pill").forEach((p) => p.classList.remove("active"));
        pill.classList.add("active");
        activeFilter = pill.dataset.bfilter;
        renderListBerita();
      });
    }

    if (!btnNav) {
      btnNav = document.createElement("button");
      btnNav.id = "navBtnBerita";
      btnNav.className = "nav-item";
      btnNav.dataset.tab = "berita";
      btnNav.innerHTML = `
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-2 2Zm0 0a2 2 0 0 1-2-2v-9c0-1.1.9-2 2-2h2"/>
        <path d="M18 14h-8"/>
        <path d="M15 18h-5"/>
        <path d="M10 6h8v4h-8V6Z"/>
      </svg>
      <span>Berita</span>
    `;

      const agendaBtn = nav.querySelector('[data-tab="agenda"]');
      if (agendaBtn) nav.insertBefore(btnNav, agendaBtn);
      else nav.appendChild(btnNav);

      btnNav.onclick = () => {
        document.querySelectorAll(".tab-view").forEach((v) => v.classList.remove("active"));
        document.querySelectorAll(".nav-item").forEach((b) => b.classList.remove("active"));
        view.classList.add("active");
        btnNav.classList.add("active");
        muatDaftarBerita();
      };
    }

    // Sesuaikan jumlah kolom bottom-nav agar simetris (5 tombol)
    nav.style.gridTemplateColumns = `repeat(${nav.querySelectorAll(".nav-item").length}, 1fr)`;
  }

  async function muatDaftarBerita() {
    const box = document.getElementById("beritaCardList");
    if (!box) return;
    box.innerHTML = `<p class="muted" style="text-align:center;padding:24px 0;">Memuat berita...</p>`;

    try {
      const data = await sbReq("simkal_berita?order=created_at.desc&select=*");
      allBeritaCache = Array.isArray(data) ? data : [];
      renderListBerita();
    } catch (err) {
      console.error(err);
      box.innerHTML = `<p class="muted" style="text-align:center;padding:24px 0;">Gagal memuat berita.</p>`;
    }
  }

  function renderListBerita() {
    const box = document.getElementById("beritaCardList");
    if (!box) return;

    const q = (document.getElementById("inputCariBerita")?.value || "").toLowerCase().trim();
    const list = allBeritaCache.filter((b) => {
      const judul = (b.judul_final || b.judul_awal || "").toLowerCase();
      const ket = (b.naskah_ai || b.keterangan_awal || "").toLowerCase();
      const pad = (b.padukuhan || "").toLowerCase();
      const cocokCari = !q || judul.includes(q) || ket.includes(q) || pad.includes(q);
      if (!cocokCari) return false;

      if (activeFilter === "MENUNGGU") return b.status !== "TERBIT" && b.status !== "DITOLAK";
      if (activeFilter === "KALURAHAN") return b.status === "TERBIT" || !b.padukuhan;
      if (activeFilter === "KEGIATAN") return Boolean(b.padukuhan);
      if (activeFilter === "PENGUMUMAN") return judul.includes("pengumuman") || judul.includes("sosialisasi");
      return true;
    });

    if (!list.length) {
      box.innerHTML = `
        <div class="card" style="text-align:center;padding:28px 16px;">
          <div style="font-size:28px;margin-bottom:6px;">📰</div>
          <div style="font-weight:700;font-size:14px;">Belum ada berita</div>
          <p class="muted" style="font-size:12px;margin-top:4px;">Ketuk <b>+ Buat Berita</b> di kanan atas untuk mengirim bahan berita lapangan.</p>
        </div>
      `;
      return;
    }

    box.innerHTML = list
      .map((b) => {
        const isTerbit = b.status === "TERBIT";
        const isDitolak = b.status === "DITOLAK";
        const labelKat = isTerbit ? "Kalurahan" : isDitolak ? "Ditolak" : "Menunggu";
        const warnaKat = isTerbit ? "var(--primary)" : isDitolak ? "#dc2626" : "#d97706";
        const judul = b.judul_final || b.judul_awal || "Tanpa Judul";
        const ringkas = (b.naskah_ai || b.keterangan_awal || "").slice(0, 75);
        const foto = b.foto_enhanced_url || b.foto_1_url || "";

        return `
          <div class="card" data-berita-id="${b.id}" style="display:flex;align-items:center;gap:12px;padding:12px;margin-bottom:10px;cursor:pointer;">
            ${
              foto
                ? `<img src="${foto}" alt="" style="width:76px;height:76px;border-radius:14px;object-fit:cover;flex-shrink:0;background:var(--bg);" />`
                : `<div style="width:76px;height:76px;border-radius:14px;background:var(--primary-soft);display:grid;place-items:center;flex-shrink:0;font-size:24px;">📰</div>`
            }
            <div style="flex:1;min-width:0;">
              <div style="font-size:11px;font-weight:800;color:${warnaKat};margin-bottom:2px;">${labelKat}${b.padukuhan ? " · " + escapeHtml(b.padukuhan) : ""}</div>
              <div style="font-size:13.5px;font-weight:800;line-height:1.25;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;">${escapeHtml(judul)}</div>
              <div style="font-size:11px;color:var(--muted);margin-top:4px;">📅 ${formatTanggal(b.published_at || b.created_at)}</div>
              <div style="font-size:11.5px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(ringkas)}</div>
            </div>
            <span style="color:var(--muted);font-size:18px;font-weight:700;flex-shrink:0;">›</span>
          </div>
        `;
      })
      .join("");
  }

  // Detail preview saat kartu berita diklik
  document.addEventListener("click", (e) => {
    const card = e.target.closest("[data-berita-id]");
    if (!card) return;
    const item = allBeritaCache.find((x) => x.id === card.dataset.beritaId);
    if (!item) return;

    const modal = document.createElement("div");
    modal.id = "detailBeritaModal";
    modal.style.cssText =
      "position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,0.65);display:flex;align-items:flex-end;justify-content:center;";
    modal.innerHTML = `
      <div style="background:var(--surface);color:var(--text);border-top-left-radius:22px;border-top-right-radius:22px;width:100%;max-width:480px;max-height:90vh;overflow-y:auto;padding:18px 16px 26px;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <strong style="font-size:15px;">Detail Bahan Berita</strong>
          <button onclick="document.getElementById('detailBeritaModal').remove()" style="background:var(--bg);border:none;border-radius:10px;padding:6px 11px;font-weight:800;cursor:pointer;color:var(--text);">&times;</button>
        </div>
        <img src="${item.foto_enhanced_url || item.foto_1_url}" style="width:100%;max-height:240px;object-fit:cover;border-radius:14px;margin-bottom:10px;" />
        ${item.foto_2_url ? `<img src="${item.foto_2_url}" style="width:100%;max-height:200px;object-fit:cover;border-radius:14px;margin-bottom:10px;" />` : ""}
        <div style="font-size:11px;font-weight:700;color:var(--primary);margin-bottom:4px;">Status: ${escapeHtml(item.status)} · ${formatTanggal(item.created_at)}</div>
        <h3 style="font-size:17px;font-weight:800;margin-bottom:8px;">${escapeHtml(item.judul_final || item.judul_awal)}</h3>
        <p style="font-size:13.5px;line-height:1.55;white-space:pre-line;">${escapeHtml(item.naskah_ai || item.keterangan_awal)}</p>
        <div style="font-size:11.5px;color:var(--muted);margin-top:12px;">Pengirim: <b>${escapeHtml(item.pengirim_nama || "-")}</b></div>
      </div>
    `;
    document.body.appendChild(modal);
  });

  // =========================================================
  // 2. MODAL KIRIM BAHAN BERITA (1 FOTO WAJIB + 1 OPSIONAL)
  // =========================================================
  function tutupModalBerita() {
    const m = document.getElementById("beritaModal");
    if (m) m.remove();
    blobFoto1 = null;
    blobFoto2 = null;
  }

  window.bukaModalBerita = function () {
    const user = getUser();
    if (!user || user.role === "warga") {
      showToast("Login sebagai Pamong/Dukuh dulu untuk kirim berita.");
      document.querySelector('[data-tab="profil"]')?.click();
      return;
    }

    tutupModalBerita();

    const modal = document.createElement("div");
    modal.id = "beritaModal";
    modal.style.cssText =
      "position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,0.65);display:flex;align-items:flex-end;justify-content:center;";

    modal.innerHTML = `
      <div style="background:#fff;color:#0f172a;border-top-left-radius:22px;border-top-right-radius:22px;width:100%;max-width:480px;max-height:92vh;overflow-y:auto;padding:18px 16px 24px;box-shadow:0 -8px 30px rgba(0,0,0,0.25);">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
          <strong style="font-size:16px;">+ Buat Bahan Berita Desa</strong>
          <button id="btnTutupBerita" style="background:#f1f5f9;border:none;border-radius:10px;padding:6px 11px;font-weight:800;cursor:pointer;">&times;</button>
        </div>

        <p style="font-size:12px;color:#64748b;margin:0 0 12px;">
          Foto &amp; keterangan akan masuk ke <b>Admin</b> untuk diseleksi, disusun dengan AI, dan dikoreksi <b>Carik</b> sebelum tayang di web desa.
        </p>

        <div style="margin-bottom:12px;">
          <label style="display:block;font-size:12px;font-weight:700;color:#334155;margin-bottom:5px;">Judul Singkat / Lokasi Kegiatan</label>
          <input id="mbJudul" type="text" placeholder="Contoh: Rabat Beton Padukuhan Kragilan RT 010" style="width:100%;padding:11px 12px;border-radius:12px;border:1.5px solid #cbd5e1;background:#f8fafc;font-size:14px;box-sizing:border-box;" />
        </div>

        <div style="margin-bottom:12px;">
          <label style="display:block;font-size:12px;font-weight:700;color:#334155;margin-bottom:5px;">Keterangan / Poin Penting</label>
          <textarea id="mbKet" rows="3" placeholder="Tuliskan poin singkat: kapan dilaksanakan, sumber dana, peserta, manfaatnya..." style="width:100%;padding:11px 12px;border-radius:12px;border:1.5px solid #cbd5e1;background:#f8fafc;font-size:14px;box-sizing:border-box;"></textarea>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:14px;">
          <div style="border:2px dashed #006b4f;border-radius:14px;padding:10px;background:#ecfdf5;text-align:center;">
            <div style="font-size:11px;font-weight:800;color:#065f46;margin-bottom:6px;">Foto 1 (Wajib)</div>
            <img id="mbPrev1" style="width:100%;height:110px;object-fit:cover;border-radius:10px;display:none;margin-bottom:6px;" />
            <button type="button" id="mbBtnFoto1" style="width:100%;padding:8px;border:none;border-radius:9px;background:#006b4f;color:#fff;font-size:12px;font-weight:700;cursor:pointer;">Pilih / Foto</button>
            <input type="file" id="mbFile1" accept="image/*" style="display:none;" />
          </div>

          <div style="border:2px dashed #cbd5e1;border-radius:14px;padding:10px;background:#f8fafc;text-align:center;">
            <div style="font-size:11px;font-weight:800;color:#475569;margin-bottom:6px;">Foto 2 (Opsional)</div>
            <img id="mbPrev2" style="width:100%;height:110px;object-fit:cover;border-radius:10px;display:none;margin-bottom:6px;" />
            <button type="button" id="mbBtnFoto2" style="width:100%;padding:8px;border:1px solid #94a3b8;border-radius:9px;background:#fff;color:#334155;font-size:12px;font-weight:700;cursor:pointer;">Tambah Foto</button>
            <input type="file" id="mbFile2" accept="image/*" style="display:none;" />
          </div>
        </div>

        <button type="button" id="mbBtnKirim" style="width:100%;padding:13px;border:none;border-radius:12px;background:#006b4f;color:#fff;font-weight:700;font-size:15px;cursor:pointer;">
          Kirim ke Admin Redaksi
        </button>
      </div>
    `;
    document.body.appendChild(modal);

    document.getElementById("btnTutupBerita").onclick = tutupModalBerita;
    const f1 = document.getElementById("mbFile1");
    const f2 = document.getElementById("mbFile2");
    document.getElementById("mbBtnFoto1").onclick = () => f1.click();
    document.getElementById("mbBtnFoto2").onclick = () => f2.click();

    f1.onchange = () => {
      const file = f1.files[0];
      if (!file) return;
      kompresKeBlob(file, (blob, dataUrl) => {
        blobFoto1 = blob;
        const p = document.getElementById("mbPrev1");
        p.src = dataUrl;
        p.style.display = "block";
        document.getElementById("mbBtnFoto1").textContent = "Ganti Foto 1";
      });
    };

    f2.onchange = () => {
      const file = f2.files[0];
      if (!file) return;
      kompresKeBlob(file, (blob, dataUrl) => {
        blobFoto2 = blob;
        const p = document.getElementById("mbPrev2");
        p.src = dataUrl;
        p.style.display = "block";
        document.getElementById("mbBtnFoto2").textContent = "Ganti Foto 2";
      });
    };

    document.getElementById("mbBtnKirim").onclick = async () => {
      const judul = document.getElementById("mbJudul").value.trim();
      const ket = document.getElementById("mbKet").value.trim();
      if (!judul || !ket) return showToast("Judul dan keterangan wajib diisi.");
      if (!blobFoto1) return showToast("Foto 1 wajib diunggah.");

      const btn = document.getElementById("mbBtnKirim");
      btn.disabled = true;
      btn.textContent = "Mengunggah berita...";

      try {
        const uname = user.username || user.name || "pamong";
        const foto1Url = await uploadFotoBerita(blobFoto1, uname, 1);
        const foto2Url = blobFoto2 ? await uploadFotoBerita(blobFoto2, uname, 2) : null;

        await sbReq("simkal_berita", {
          method: "POST",
          headers: { Prefer: "return=minimal" },
          body: JSON.stringify({
            pengirim_username: uname,
            pengirim_nama: user.name || uname,
            padukuhan: user.padukuhan || user.wilayah || "",
            judul_awal: judul,
            keterangan_awal: ket,
            foto_1_url: foto1Url,
            foto_2_url: foto2Url,
            status: "MENUNGGU_SELEKSI"
          })
        });

        tutupModalBerita();
        showToast("Bahan berita terkirim ke Admin Redaksi!");
        muatDaftarBerita();
      } catch (err) {
        console.error(err);
        showToast(err.message || "Gagal mengirim berita.");
        btn.disabled = false;
        btn.textContent = "Kirim ke Admin Redaksi";
      }
    };
  };

  // Sinkron otomatis saat login/logout
  document.addEventListener("DOMContentLoaded", pastikanTabBerita);
  window.addEventListener("load", pastikanTabBerita);
  let lastBeritaUser = localStorage.getItem("simkal_user") || "";
  setInterval(() => {
    const curr = localStorage.getItem("simkal_user") || "";
    if (curr !== lastBeritaUser) {
      lastBeritaUser = curr;
      pastikanTabBerita();
    }
  }, 300);
})();
