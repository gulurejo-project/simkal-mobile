(function () {
  const BUCKET_NAME = "simkal-foto";
  let redaksiCache = [];
  let activeSubTab = "SELEKSI"; // 'SELEKSI' | 'CARIK' | 'TERBIT'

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

  async function uploadEnhancedFoto(blob, id) {
    const { supabaseUrl, supabaseAnonKey } = window.APP_CONFIG || {};
    const filePath = `berita/enhanced_${id}_${Date.now()}.jpg`;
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
    if (!res.ok) throw new Error(`Gagal upload foto hasil enhance (${res.status})`);
    return `${supabaseUrl}/storage/v1/object/public/${BUCKET_NAME}/${filePath}`;
  }

  // Generator naskah berita rapi berbasis poin lapangan (instan & bisa diedit manual)
  function susunNaskahOtomatis(item) {
    const tgl = formatTanggal(item.created_at);
    const pad = item.padukuhan ? `Padukuhan ${item.padukuhan}` : "Kalurahan Gulurejo";
    const judul = (item.judul_awal || "Kegiatan Kalurahan Gulurejo").trim();
    const poin = (item.keterangan_awal || "").trim();

    const judulFinal = judul.charAt(0).toUpperCase() + judul.slice(1);
    const naskah = [
      `GULUREJO — ${pad} kembali melaksanakan kegiatan "${judulFinal}" pada ${tgl}. Kegiatan ini merupakan bagian dari upaya bersama Pemerintah Kalurahan Gulurejo dalam meningkatkan pelayanan serta pembangunan di lingkungan masyarakat.`,
      ``,
      `Berdasarkan laporan dari lapangan (${item.pengirim_nama || "Pamong Kalurahan"}), ${poin}.`,
      ``,
      `Diharapkan kegiatan ini dapat memberikan manfaat nyata bagi warga ${pad} serta memperkuat semangat gotong royong dan kebersamaan di wilayah Kalurahan Gulurejo, Kapanewon Lendah, Kabupaten Kulon Progo.`
    ].join("\n");

    return { judulFinal, naskah };
  }

  // Penyempurnaan foto ringan langsung di browser (auto brightness/contrast/crop 16:9)
  function enhanceFotoDiBrowser(url) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        const targetW = 1280;
        const targetH = 720;
        const canvas = document.createElement("canvas");
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext("2d");

        // Hitung crop proporsional 16:9 (cover)
        const scale = Math.max(targetW / img.width, targetH / img.height);
        const sw = targetW / scale;
        const sh = targetH / scale;
        const sx = (img.width - sw) / 2;
        const sy = (img.height - sh) / 2;

        ctx.filter = "brightness(1.07) contrast(1.1) saturate(1.12)";
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);

        canvas.toBlob(
          (blob) => {
            if (!blob) return reject(new Error("Gagal memproses gambar"));
            resolve(blob);
          },
          "image/jpeg",
          0.86
        );
      };
      img.onerror = () => reject(new Error("Gagal memuat foto untuk disempurnakan"));
      img.src = url + (url.includes("?") ? "&" : "?") + "t=" + Date.now();
    });
  }

  function tutupModalRedaksi() {
    const m = document.getElementById("redaksiModal");
    if (m) m.remove();
  }

  window.bukaPanelRedaksi = async function () {
    const user = getUser();
    if (!user || user.role === "warga") {
      return showToast("Akses khusus Admin / Carik / Lurah.");
    }

    const roleUpper = String(user.role || "").toUpperCase();
    const isCarik = roleUpper.includes("CARIK") || roleUpper.includes("SEKDES");
    activeSubTab = isCarik ? "CARIK" : "SELEKSI";

    tutupModalRedaksi();

    const modal = document.createElement("div");
    modal.id = "redaksiModal";
    modal.style.cssText =
      "position:fixed;inset:0;z-index:9999;background:var(--bg);overflow-y:auto;padding:16px 14px 40px;";

    modal.innerHTML = `
      <div style="max-width:480px;margin:0 auto;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
          <div>
            <h2 style="font-size:20px;font-weight:800;margin:0;">Redaksi Berita</h2>
            <p class="muted" style="font-size:12px;margin:2px 0 0;">Kurasi Admin → Koreksi Carik → Web Desa</p>
          </div>
          <button id="btnTutupRedaksi" style="border:none;background:var(--surface);color:var(--text);border-radius:12px;padding:8px 13px;font-weight:800;font-size:16px;cursor:pointer;border:1px solid var(--border);">&times;</button>
        </div>

        <div class="pill-tabs" id="redaksiTabs" style="margin-bottom:14px;">
          <button class="pill ${activeSubTab === "SELEKSI" ? "active" : ""}" data-rtab="SELEKSI">Seleksi &amp; AI</button>
          <button class="pill ${activeSubTab === "CARIK" ? "active" : ""}" data-rtab="CARIK">Koreksi Carik</button>
          <button class="pill ${activeSubTab === "TERBIT" ? "active" : ""}" data-rtab="TERBIT">Siap Web / Terbit</button>
        </div>

        <div id="redaksiListBox">
          <p class="muted" style="text-align:center;padding:24px 0;">Memuat antrean berita...</p>
        </div>
      </div>
    `;
    document.body.appendChild(modal);

    document.getElementById("btnTutupRedaksi").onclick = tutupModalRedaksi;
    document.getElementById("redaksiTabs").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-rtab]");
      if (!btn) return;
      activeSubTab = btn.dataset.rtab;
      document.querySelectorAll("#redaksiTabs .pill").forEach((p) => p.classList.remove("active"));
      btn.classList.add("active");
      renderRedaksiList();
    });

    await muatRedaksi();
  };

  async function muatRedaksi() {
    const box = document.getElementById("redaksiListBox");
    if (!box) return;
    try {
      const data = await sbReq("simkal_berita?order=created_at.desc&select=*");
      redaksiCache = Array.isArray(data) ? data : [];
      renderRedaksiList();
    } catch (err) {
      box.innerHTML = `<p class="muted" style="text-align:center;padding:24px 0;">Gagal memuat data: ${escapeHtml(err.message)}</p>`;
    }
  }

  function renderRedaksiList() {
    const box = document.getElementById("redaksiListBox");
    if (!box) return;

    const list = redaksiCache.filter((b) => {
      if (activeSubTab === "SELEKSI") {
        return ["MENUNGGU_SELEKSI", "DIPILIH", "REVISI"].includes(b.status);
      }
      if (activeSubTab === "CARIK") return b.status === "MENUNGGU_KOREKSI";
      return b.status === "TERBIT";
    });

    if (!list.length) {
      box.innerHTML = `
        <div class="card" style="text-align:center;padding:28px 16px;">
          <div style="font-weight:700;font-size:14px;">Tidak ada berita pada tab ini</div>
          <p class="muted" style="font-size:12px;margin-top:4px;">Antrean kosong.</p>
        </div>
      `;
      return;
    }

    box.innerHTML = list
      .map((item) => {
        const foto = item.foto_enhanced_url || item.foto_1_url || "";
        const badgeColor =
          item.status === "TERBIT"
            ? "#059669"
            : item.status === "REVISI"
            ? "#dc2626"
            : "#d97706";

        if (activeSubTab === "SELEKSI") {
          return `
            <div class="card" style="padding:14px;margin-bottom:12px;">
              <img src="${foto}" style="width:100%;height:165px;object-fit:cover;border-radius:12px;margin-bottom:10px;background:var(--bg);" />
              <div style="font-size:11px;font-weight:800;color:${badgeColor};margin-bottom:4px;">${escapeHtml(item.status)} · ${escapeHtml(item.padukuhan || "Kalurahan")} · ${formatTanggal(item.created_at)}</div>
              <div style="font-size:15px;font-weight:800;margin-bottom:4px;">${escapeHtml(item.judul_final || item.judul_awal)}</div>
              <p class="muted" style="font-size:12.5px;margin-bottom:8px;">${escapeHtml(item.keterangan_awal)}</p>
              ${item.catatan_carik ? `<div style="background:#fef2f2;border:1px solid #fecaca;color:#991b1b;padding:8px 10px;border-radius:10px;font-size:12px;margin-bottom:8px;"><b>Catatan Carik:</b> ${escapeHtml(item.catatan_carik)}</div>` : ""}
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px;">
                <button type="button" onclick="window.redaksiOlahAI('${item.id}')" style="border:none;border-radius:10px;padding:10px;background:var(--primary);color:#fff;font-weight:700;font-size:12.5px;cursor:pointer;">Olah Naskah &amp; AI</button>
                <button type="button" onclick="window.redaksiUbahStatus('${item.id}','DITOLAK')" style="border:1px solid #fecaca;border-radius:10px;padding:10px;background:#fff;color:#dc2626;font-weight:700;font-size:12.5px;cursor:pointer;">Tolak / Arsip</button>
              </div>
            </div>
          `;
        }

        if (activeSubTab === "CARIK") {
          return `
            <div class="card" style="padding:14px;margin-bottom:12px;">
              <img src="${foto}" style="width:100%;height:165px;object-fit:cover;border-radius:12px;margin-bottom:10px;background:var(--bg);" />
              <div style="font-size:11px;font-weight:800;color:#1d4ed8;margin-bottom:4px;">Menunggu Koreksi Carik</div>
              <div style="font-size:15px;font-weight:800;margin-bottom:6px;">${escapeHtml(item.judul_final || item.judul_awal)}</div>
              <p style="font-size:12.5px;line-height:1.5;white-space:pre-line;margin-bottom:10px;">${escapeHtml(item.naskah_ai || item.keterangan_awal)}</p>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
                <button type="button" onclick="window.redaksiSetujuiTerbit('${item.id}')" style="border:none;border-radius:10px;padding:10px;background:#059669;color:#fff;font-weight:700;font-size:12.5px;cursor:pointer;">Setujui &amp; Terbit</button>
                <button type="button" onclick="window.redaksiMintaRevisi('${item.id}')" style="border:1px solid #fcd34d;border-radius:10px;padding:10px;background:#fffbeb;color:#92400e;font-weight:700;font-size:12.5px;cursor:pointer;">Minta Revisi</button>
              </div>
            </div>
          `;
        }

        return `
          <div class="card" style="padding:14px;margin-bottom:12px;">
            <img src="${foto}" style="width:100%;height:165px;object-fit:cover;border-radius:12px;margin-bottom:10px;background:var(--bg);" />
            <div style="font-size:11px;font-weight:800;color:#059669;margin-bottom:4px;">TERBIT · ${formatTanggal(item.published_at || item.created_at)}</div>
            <div style="font-size:15px;font-weight:800;margin-bottom:6px;">${escapeHtml(item.judul_final || item.judul_awal)}</div>
            <p style="font-size:12.5px;line-height:1.5;white-space:pre-line;margin-bottom:10px;">${escapeHtml(item.naskah_ai || item.keterangan_awal)}</p>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
              <button type="button" onclick="window.redaksiSalinOpenSID('${item.id}')" style="border:none;border-radius:10px;padding:10px;background:#1d4ed8;color:#fff;font-weight:700;font-size:12.5px;cursor:pointer;">Salin untuk OpenSID</button>
              <a href="${foto}" target="_blank" download style="text-align:center;text-decoration:none;border:1px solid var(--border);border-radius:10px;padding:10px;background:var(--surface);color:var(--text);font-weight:700;font-size:12.5px;">Unduh Foto</a>
            </div>
          </div>
        `;
      })
      .join("");
  }

  // Modal Olah Naskah AI & Enhance Foto
  window.redaksiOlahAI = function (id) {
    const item = redaksiCache.find((x) => x.id === id);
    if (!item) return;

    const draft = susunNaskahOtomatis(item);
    const judulVal = item.judul_final || draft.judulFinal;
    const naskahVal = item.naskah_ai || draft.naskah;
    const fotoVal = item.foto_enhanced_url || item.foto_1_url || "";

    const modal = document.createElement("div");
    modal.id = "olahAIModal";
    modal.style.cssText =
      "position:fixed;inset:0;z-index:10000;background:rgba(0,0,0,0.7);display:flex;align-items:flex-end;justify-content:center;";
    modal.innerHTML = `
      <div style="background:#fff;color:#0f172a;border-top-left-radius:22px;border-top-right-radius:22px;width:100%;max-width:480px;max-height:94vh;overflow-y:auto;padding:18px 16px 26px;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <strong style="font-size:16px;">Olah Naskah &amp; Foto Berita</strong>
          <button onclick="document.getElementById('olahAIModal').remove()" style="background:#f1f5f9;border:none;border-radius:10px;padding:6px 11px;font-weight:800;cursor:pointer;">&times;</button>
        </div>

        <img id="oaPreviewFoto" src="${fotoVal}" style="width:100%;height:180px;object-fit:cover;border-radius:12px;margin-bottom:8px;background:#e2e8f0;" />
        <button id="oaBtnEnhance" type="button" style="width:100%;padding:9px;border:1.5px solid #1d4ed8;background:#eff6ff;color:#1d4ed8;border-radius:10px;font-weight:700;font-size:12.5px;cursor:pointer;margin-bottom:12px;">
          Sempurnakan Foto (Cerah, Tajam &amp; 16:9)
        </button>

        <label style="display:block;font-size:11.5px;font-weight:700;color:#334155;margin-bottom:4px;">Judul Berita</label>
        <input id="oaJudul" type="text" value="${escapeHtml(judulVal)}" style="width:100%;padding:10px 12px;border-radius:10px;border:1.5px solid #cbd5e1;font-size:14px;box-sizing:border-box;margin-bottom:10px;" />

        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
          <label style="font-size:11.5px;font-weight:700;color:#334155;">Naskah Berita</label>
          <button id="oaBtnAuto" type="button" style="border:none;background:none;color:#065f46;font-size:11.5px;font-weight:800;cursor:pointer;">Susun Ulang Otomatis</button>
        </div>
        <textarea id="oaNaskah" rows="7" style="width:100%;padding:10px 12px;border-radius:10px;border:1.5px solid #cbd5e1;font-size:13.5px;line-height:1.5;box-sizing:border-box;margin-bottom:14px;">${escapeHtml(naskahVal)}</textarea>

        <button id="oaBtnKirimCarik" type="button" style="width:100%;padding:13px;border:none;border-radius:12px;background:#065f46;color:#fff;font-weight:700;font-size:14.5px;cursor:pointer;">
          Simpan &amp; Kirim ke Carik
        </button>
      </div>
    `;
    document.body.appendChild(modal);

    let newEnhancedUrl = item.foto_enhanced_url || null;

    document.getElementById("oaBtnAuto").onclick = () => {
      const fresh = susunNaskahOtomatis(item);
      document.getElementById("oaJudul").value = fresh.judulFinal;
      document.getElementById("oaNaskah").value = fresh.naskah;
      showToast("Naskah berita disusun ulang.");
    };

    document.getElementById("oaBtnEnhance").onclick = async () => {
      const btn = document.getElementById("oaBtnEnhance");
      btn.disabled = true;
      btn.textContent = "Memproses foto...";
      try {
        const blob = await enhanceFotoDiBrowser(item.foto_1_url);
        newEnhancedUrl = await uploadEnhancedFoto(blob, item.id);
        document.getElementById("oaPreviewFoto").src = newEnhancedUrl;
        showToast("Foto berhasil disempurnakan!");
      } catch (err) {
        showToast(err.message || "Gagal menyempurnakan foto.");
      }
      btn.disabled = false;
      btn.textContent = "Sempurnakan Foto (Cerah, Tajam & 16:9)";
    };

    document.getElementById("oaBtnKirimCarik").onclick = async () => {
      const judulFinal = document.getElementById("oaJudul").value.trim();
      const naskahAi = document.getElementById("oaNaskah").value.trim();
      if (!judulFinal || !naskahAi) return showToast("Judul dan naskah wajib diisi.");

      try {
        await sbReq(`simkal_berita?id=eq.${item.id}`, {
          method: "PATCH",
          headers: { Prefer: "return=minimal" },
          body: JSON.stringify({
            judul_final: judulFinal,
            naskah_ai: naskahAi,
            foto_enhanced_url: newEnhancedUrl,
            status: "MENUNGGU_KOREKSI"
          })
        });
        document.getElementById("olahAIModal").remove();
        showToast("Berita dikirim ke Carik untuk dikoreksi.");
        await muatRedaksi();
      } catch (err) {
        showToast(err.message || "Gagal menyimpan.");
      }
    };
  };

  window.redaksiUbahStatus = async function (id, status) {
    if (!confirm(`Ubah status berita menjadi ${status}?`)) return;
    try {
      await sbReq(`simkal_berita?id=eq.${id}`, {
        method: "PATCH",
        headers: { Prefer: "return=minimal" },
        body: JSON.stringify({ status })
      });
      showToast(`Status diubah ke ${status}.`);
      await muatRedaksi();
    } catch (err) {
      showToast(err.message || "Gagal mengubah status.");
    }
  };

  window.redaksiSetujuiTerbit = async function (id) {
    if (!confirm("Setujui dan terbitkan berita ini?")) return;
    try {
      await sbReq(`simkal_berita?id=eq.${id}`, {
        method: "PATCH",
        headers: { Prefer: "return=minimal" },
        body: JSON.stringify({
          status: "TERBIT",
          published_at: new Date().toISOString()
        })
      });
      showToast("Berita disetujui & siap tayang di web desa!");
      await muatRedaksi();
    } catch (err) {
      showToast(err.message || "Gagal menerbitkan berita.");
    }
  };

  window.redaksiMintaRevisi = async function (id) {
    const cat = prompt("Masukkan catatan revisi untuk Admin:");
    if (!cat) return;
    try {
      await sbReq(`simkal_berita?id=eq.${id}`, {
        method: "PATCH",
        headers: { Prefer: "return=minimal" },
        body: JSON.stringify({
          status: "REVISI",
          catatan_carik: cat.trim()
        })
      });
      showToast("Berita dikembalikan ke Admin untuk revisi.");
      await muatRedaksi();
    } catch (err) {
      showToast(err.message || "Gagal mengirim catatan revisi.");
    }
  };

  window.redaksiSalinOpenSID = async function (id) {
    const item = redaksiCache.find((x) => x.id === id);
    if (!item) return;
    const judul = item.judul_final || item.judul_awal || "";
    const isi = (item.naskah_ai || item.keterangan_awal || "")
      .split("\n\n")
      .map((p) => `<p>${p.trim()}</p>`)
      .join("\n");
    const teks = `JUDUL:\n${judul}\n\nISI (HTML OpenSID):\n${isi}`;

    try {
      await navigator.clipboard.writeText(teks);
      showToast("Judul & naskah HTML tersalin untuk OpenSID!");
    } catch (_e) {
      prompt("Salin teks berikut untuk OpenSID:", teks);
    }
  };

  // Sisipkan tombol "Redaksi Berita" otomatis di Drawer Menu
  document.addEventListener("click", (e) => {
    if (e.target.closest("#btnDrawerRedaksi")) {
      document.getElementById("btnCloseDrawer")?.click();
      window.bukaPanelRedaksi();
      return;
    }

    if (e.target.closest("#btnOpenDrawer")) {
      setTimeout(() => {
        const list = document.getElementById("drawerList");
        if (!list || document.getElementById("btnDrawerRedaksi")) return;
        const user = getUser();
        if (!user || user.role === "warga") return;
        const r = String(user.role || "").toUpperCase();
        if (!r.includes("ADMIN") && !r.includes("CARIK") && !r.includes("SEKDES") && !r.includes("LURAH")) {
          return;
        }

        const btn = document.createElement("button");
        btn.id = "btnDrawerRedaksi";
        btn.className = "drawer-item";
        btn.style.cssText =
          "width:100%;text-align:left;padding:12px 14px;border:none;border-radius:12px;background:#fef3c7;color:#92400e;font-weight:700;font-size:14px;margin-bottom:8px;cursor:pointer;";
        btn.textContent = "Redaksi Berita (Kurasi & Carik)";
        list.prepend(btn);
      }, 80);
    }
  });
})();
