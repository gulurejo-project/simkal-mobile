(function () {
  const BUCKET_NAME = "simkal-foto";
  let base64Kinerja = "";
  let blobKinerja = null;
  let hashFotoAktif = "";

  function showToast(msg) {
    const t = document.getElementById("toast");
    if (!t) return alert(msg);
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(window.__t);
    window.__t = setTimeout(() => t.classList.remove("show"), 2800);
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

  async function uploadFotoKinerja(blob, username) {
    const { supabaseUrl, supabaseAnonKey } = window.APP_CONFIG || {};
    const safeUser = String(username || "pamong").replace(/[^a-zA-Z0-9_-]/g, "_");
    const filePath = `kinerja/${safeUser}_${Date.now()}.jpg`;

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
      throw new Error(`Gagal upload foto: ${res.status} ${txt}`);
    }
    return `${supabaseUrl}/storage/v1/object/public/${BUCKET_NAME}/${filePath}`;
  }

  async function hitungHashFile(file) {
    try {
      const buffer = await file.arrayBuffer();
      const hashBuffer = await crypto.subtle.digest("SHA-256", buffer);
      return Array.from(new Uint8Array(hashBuffer))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
    } catch (_e) {
      return `FALLBACK_${file.name}_${file.size}_${file.lastModified}`;
    }
  }

  function getRiwayatHash() {
    try {
      return JSON.parse(localStorage.getItem("simkal_kinerja_hashes") || "[]");
    } catch (_e) {
      return [];
    }
  }

  function simpanHash(hash) {
    if (!hash) return;
    const list = getRiwayatHash();
    if (!list.includes(hash)) {
      list.push(hash);
      if (list.length > 300) list.shift();
      localStorage.setItem("simkal_kinerja_hashes", JSON.stringify(list));
    }
  }

  function tutupModalKinerja() {
    const m = document.getElementById("kinerjaModal");
    if (m) m.remove();
    base64Kinerja = "";
    blobKinerja = null;
    hashFotoAktif = "";
  }

  window.bukaModalKinerja = function () {
    const user = JSON.parse(localStorage.getItem("simkal_user") || "null");
    if (!user || user.role === "warga") {
      showToast("Login sebagai Pamong/Dukuh dulu untuk lapor kinerja");
      document.querySelector('[data-tab="profil"]')?.click();
      return;
    }

    tutupModalKinerja();

    const modal = document.createElement("div");
    modal.id = "kinerjaModal";
    modal.style.cssText =
      "position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,0.65);display:flex;align-items:flex-end;justify-content:center;";

    modal.innerHTML = `
      <div style="background:#fff;color:#0f172a;border-top-left-radius:22px;border-top-right-radius:22px;width:100%;max-width:480px;max-height:92vh;overflow-y:auto;padding:18px 16px 24px;box-shadow:0 -8px 30px rgba(0,0,0,0.25);">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
          <strong style="font-size:16px;">Lapor Kinerja / Dinas Luar / Izin</strong>
          <button id="btnTutupKin" style="background:#f1f5f9;border:none;border-radius:10px;padding:6px 11px;font-weight:800;cursor:pointer;">&times;</button>
        </div>

        <div style="margin-bottom:12px;">
          <label style="display:block;font-size:12px;font-weight:700;color:#334155;margin-bottom:5px;">Jenis Laporan</label>
          <select id="mkKategori" style="width:100%;padding:11px 12px;border-radius:12px;border:1.5px solid #cbd5e1;background:#f8fafc;font-size:14px;">
            <option value="KINERJA">Kinerja Harian / Lapangan</option>
            <option value="DINAS_LUAR">Dinas Luar (ACC Lurah)</option>
            <option value="IZIN">Izin / Sakit</option>
          </select>
        </div>

        <div style="margin-bottom:12px;">
          <label style="display:block;font-size:12px;font-weight:700;color:#334155;margin-bottom:5px;">Uraian Kegiatan / Keterangan</label>
          <textarea id="mkUraian" rows="3" placeholder="Contoh: Pendampingan penyaluran BLT DD di Padukuhan Kragilan..." style="width:100%;padding:11px 12px;border-radius:12px;border:1.5px solid #cbd5e1;background:#f8fafc;font-size:14px;box-sizing:border-box;"></textarea>
        </div>

        <div style="margin-bottom:14px;">
          <label style="display:block;font-size:12px;font-weight:700;color:#334155;margin-bottom:5px;">Foto Dokumentasi / Bukti</label>
          <div style="border:2px dashed #cbd5e1;border-radius:14px;padding:12px;background:#f8fafc;text-align:center;">
            <img id="mkPreview" style="width:100%;max-height:220px;object-fit:cover;border-radius:10px;display:none;margin-bottom:10px;" />
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
              <button type="button" id="mkBtnCam" style="padding:10px;border:1.5px solid #006b4f;background:#fff;color:#006b4f;border-radius:10px;font-weight:700;font-size:13px;cursor:pointer;">Kamera</button>
              <button type="button" id="mkBtnGal" style="padding:10px;border:1.5px solid #475569;background:#fff;color:#334155;border-radius:10px;font-weight:700;font-size:13px;cursor:pointer;">Galeri</button>
            </div>
            <p id="mkFotoHint" style="font-size:11px;color:#64748b;margin:8px 0 0;">Wajib foto untuk Kinerja Harian (anti-duplikat aktif).</p>
          </div>
          <input type="file" id="mkFileCam" accept="image/*" capture="environment" style="display:none;" />
          <input type="file" id="mkFileGal" accept="image/*" style="display:none;" />
        </div>

        <button type="button" id="mkBtnKirim" style="width:100%;padding:13px;border:none;border-radius:12px;background:#006b4f;color:#fff;font-weight:700;font-size:15px;cursor:pointer;">
          Kirim Laporan
        </button>
      </div>
    `;
    document.body.appendChild(modal);

    document.getElementById("btnTutupKin").onclick = tutupModalKinerja;
    const fCam = document.getElementById("mkFileCam");
    const fGal = document.getElementById("mkFileGal");
    document.getElementById("mkBtnCam").onclick = () => fCam.click();
    document.getElementById("mkBtnGal").onclick = () => fGal.click();

    async function handleFile(input) {
      const file = input.files[0];
      if (!file) return;

      const fileHash = await hitungHashFile(file);
      if (getRiwayatHash().includes(fileHash)) {
        input.value = "";
        base64Kinerja = "";
        blobKinerja = null;
        hashFotoAktif = "";
        document.getElementById("mkPreview").style.display = "none";
        showToast("Foto ini sudah pernah diunggah. Pilih foto lain.");
        return;
      }
      hashFotoAktif = fileHash;

      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement("canvas");
          const maxW = 900;
          const scale = Math.min(1, maxW / img.width);
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);

          base64Kinerja = canvas.toDataURL("image/jpeg", 0.78);
          canvas.toBlob(
            (b) => {
              blobKinerja = b;
            },
            "image/jpeg",
            0.78
          );

          const prev = document.getElementById("mkPreview");
          prev.src = base64Kinerja;
          prev.style.display = "block";
          document.getElementById("mkFotoHint").textContent = "Foto siap diunggah.";
        };
        img.src = e.target.result;
      };
      reader.readAsDataURL(file);
    }

    fCam.onchange = () => handleFile(fCam);
    fGal.onchange = () => handleFile(fGal);

    document.getElementById("mkBtnKirim").onclick = async () => {
      const kategori = document.getElementById("mkKategori").value;
      const uraian = document.getElementById("mkUraian").value.trim();
      if (!uraian) return showToast("Isi uraian kegiatan terlebih dahulu.");
      if (kategori === "KINERJA" && !blobKinerja) {
        return showToast("Lampirkan foto dokumentasi untuk Kinerja Harian.");
      }

      const btn = document.getElementById("mkBtnKirim");
      btn.disabled = true;
      btn.textContent = "Mengirim laporan...";

      try {
        let fotoUrl = null;
        if (blobKinerja) {
          fotoUrl = await uploadFotoKinerja(blobKinerja, user.username || user.name);
        }

        const now = new Date();
        const jamWib = now.toLocaleTimeString("id-ID", {
          hour: "2-digit",
          minute: "2-digit",
          hour12: false
        }).replace(".", ":");
        const tglIso = now.toISOString().slice(0, 10);

        const payload = {
          profile_id: user.id || null,
          username: user.username || user.name,
          nama: user.name,
          tanggal: tglIso,
          waktu: jamWib,
          kategori: kategori,
          uraian: uraian,
          foto_url: fotoUrl,
          foto_hash: hashFotoAktif || null,
          status_approval: kategori === "DINAS_LUAR" ? "PENDING" : "APPROVED"
        };

        await sbReq("simkal_kinerja", {
          method: "POST",
          headers: { Prefer: "return=minimal" },
          body: JSON.stringify(payload)
        });

        if (hashFotoAktif) simpanHash(hashFotoAktif);
        tutupModalKinerja();
        showToast(
          kategori === "DINAS_LUAR"
            ? "Dinas Luar terkirim, menunggu ACC Lurah."
            : "Laporan kinerja berhasil disimpan!"
        );
      } catch (err) {
        console.error(err);
        showToast(err.message || "Gagal menyimpan laporan.");
        btn.disabled = false;
        btn.textContent = "Kirim Laporan";
      }
    };
  };

    // Otomatis tambahkan tombol "Lapor Kinerja" di Drawer Menu saat dibuka
  document.addEventListener("click", (e) => {
    // 1. Jika user klik tombol Lapor Kinerja di dalam Drawer
    const btnMenu = e.target.closest("#btnDrawerLaporKinerja");
    if (btnMenu) {
      document.getElementById("btnCloseDrawer")?.click();
      window.bukaModalKinerja();
      return;
    }

    // 2. Saat tombol Menu (pojok kanan bawah) diklik, sisipkan tombol jika belum ada
    if (e.target.closest("#btnOpenDrawer")) {
      setTimeout(() => {
        const list = document.getElementById("drawerList");
        if (!list || document.getElementById("btnDrawerLaporKinerja")) return;
        const user = JSON.parse(localStorage.getItem("simkal_user") || "null");
        if (!user || user.role === "warga") return;

        const btn = document.createElement("button");
        btn.id = "btnDrawerLaporKinerja";
        btn.className = "drawer-item";
        btn.style.cssText =
          "width:100%;text-align:left;padding:12px 14px;border:none;border-radius:12px;background:#ecfdf5;color:#065f46;font-weight:700;font-size:14px;margin-bottom:8px;cursor:pointer;";
        btn.textContent = "Lapor Kinerja / Dinas Luar / Izin";
        list.prepend(btn);
      }, 60);
    }
  });
})();
