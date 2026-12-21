(function () {
  const BUCKET_NAME = "simkal-foto";
  let blobFoto1 = null;
  let blobFoto2 = null;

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
          <strong style="font-size:16px;">Kirim Bahan Berita Desa</strong>
          <button id="btnTutupBerita" style="background:#f1f5f9;border:none;border-radius:10px;padding:6px 11px;font-weight:800;cursor:pointer;">&times;</button>
        </div>

        <p style="font-size:12px;color:#64748b;margin:0 0 12px;">
          Foto &amp; keterangan ini akan masuk ke <b>Admin</b> untuk diseleksi, disusun dengan AI, dan dikoreksi <b>Carik</b> sebelum tayang di web desa.
        </p>

        <div style="margin-bottom:12px;">
          <label style="display:block;font-size:12px;font-weight:700;color:#334155;margin-bottom:5px;">Judul Singkat / Lokasi Kegiatan</label>
          <input id="mbJudul" type="text" placeholder="Contoh: Rabat Beton Padukuhan Kragilan RT 010" style="width:100%;padding:11px 12px;border-radius:12px;border:1.5px solid #cbd5e1;background:#f8fafc;font-size:14px;box-sizing:border-box;" />
        </div>

        <div style="margin-bottom:12px;">
          <label style="display:block;font-size:12px;font-weight:700;color:#334155;margin-bottom:5px;">Keterangan / Poin Penting</label>
          <textarea id="mbKet" rows="3" placeholder="Tuliskan poin singkat: kapan dilaksanakan, sumber dana/kegiatan, siapa yang hadir, dan manfaatnya..." style="width:100%;padding:11px 12px;border-radius:12px;border:1.5px solid #cbd5e1;background:#f8fafc;font-size:14px;box-sizing:border-box;"></textarea>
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
      } catch (err) {
        console.error(err);
        showToast(err.message || "Gagal mengirim berita.");
        btn.disabled = false;
        btn.textContent = "Kirim ke Admin Redaksi";
      }
    };
  };

  // Tambahkan tombol "Kirim Berita" otomatis di Drawer Menu
  document.addEventListener("click", (e) => {
    if (e.target.closest("#btnDrawerKirimBerita")) {
      document.getElementById("btnCloseDrawer")?.click();
      window.bukaModalBerita();
      return;
    }

    if (e.target.closest("#btnOpenDrawer")) {
      setTimeout(() => {
        const list = document.getElementById("drawerList");
        if (!list || document.getElementById("btnDrawerKirimBerita")) return;
        const user = getUser();
        if (!user || user.role === "warga") return;

        const btn = document.createElement("button");
        btn.id = "btnDrawerKirimBerita";
        btn.className = "drawer-item";
        btn.style.cssText =
          "width:100%;text-align:left;padding:12px 14px;border:none;border-radius:12px;background:#eff6ff;color:#1d4ed8;font-weight:700;font-size:14px;margin-bottom:8px;cursor:pointer;";
        btn.textContent = "Kirim Berita Desa (Foto + Ket)";
        list.prepend(btn);
      }, 70);
    }
  });
})();
