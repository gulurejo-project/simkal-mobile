(function () {
  function showToast(msg) {
    const t = document.getElementById("toast");
    if (!t) return alert(msg);
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(window.__t);
    window.__t = setTimeout(() => t.classList.remove("show"), 2600);
  }

  function getUser() {
    try {
      return JSON.parse(localStorage.getItem("simkal_user") || "null");
    } catch (_e) {
      return null;
    }
  }

  async function sbGet(path) {
    const { supabaseUrl, supabaseAnonKey } = window.APP_CONFIG || {};
    if (!supabaseUrl || !supabaseAnonKey) return [];
    const headers = { apikey: supabaseAnonKey };
    if (supabaseAnonKey.startsWith("eyJ")) {
      headers.Authorization = `Bearer ${supabaseAnonKey}`;
    }
    const res = await fetch(`${supabaseUrl}/rest/v1/${path}`, { headers });
    if (!res.ok) return [];
    const text = await res.text();
    return text ? JSON.parse(text) : [];
  }

  function formatJam(iso) {
    if (!iso) return "--:--";
    try {
      return new Date(iso)
        .toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", hour12: false })
        .replace(".", ":");
    } catch (_e) {
      return "--:--";
    }
  }

  function escapeHtml(s) {
    return String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function renderDashboardPamong() {
    const user = getUser();
    const beranda = document.getElementById("view-beranda");
    if (!beranda) return;

    const existing = document.getElementById("pamongCockpit");

    // Sembunyikan konten publik (Berita/Info warga) saat mode Pamong/Dukuh
    const publicEls = beranda.querySelectorAll(".pill-tabs, #highlightCard, .section-head, #feedList");
    const isPamong = user && user.role !== "warga";
    publicEls.forEach((el) => {
      el.style.display = isPamong ? "none" : "";
    });

    // Jika belum login atau warga -> kembalikan tampilan publik
    if (!user || user.role === "warga") {
      if (existing) existing.remove();
      return;
    }

    const roleUpper = String(user.role || "").toUpperCase();
    const isDukuhOrSiduk =
      roleUpper.includes("DUKUH") ||
      roleUpper.includes("KAMITUWA") ||
      roleUpper.includes("ADMIN");
    const isLurah = roleUpper.includes("LURAH");

    let box = existing;
    if (!box) {
      box = document.createElement("div");
      box.id = "pamongCockpit";
      box.style.marginBottom = "14px";
      beranda.prepend(box);
    }

    const todayStr = new Date().toLocaleDateString("id-ID", {
      weekday: "long",
      day: "numeric",
      month: "short",
      year: "numeric"
    });

    box.innerHTML = `
      <!-- KARTU PRESENSI HARIAN -->
      <div class="card" style="padding:16px;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
          <div>
            <span class="section-kicker" style="margin:0;">KEHADIRAN HARI INI</span>
            <h3 style="font-size:16px;font-weight:800;margin-top:2px;">${escapeHtml(user.name || user.username)}</h3>
          </div>
          <span style="font-size:11px;font-weight:700;background:var(--primary-soft);color:var(--primary);padding:4px 10px;border-radius:999px;">
            ${todayStr}
          </span>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:12px;">
          <div style="background:var(--bg);border:1px solid var(--border);border-radius:14px;padding:11px 12px;">
            <div style="font-size:10px;font-weight:800;color:var(--muted);letter-spacing:0.05em;">PRESENSI MASUK</div>
            <div id="dashJamMasuk" style="font-size:20px;font-weight:800;margin-top:2px;">--:--</div>
            <div id="dashStatMasuk" style="font-size:11px;color:var(--muted);font-weight:600;">Belum presensi</div>
          </div>
          <div style="background:var(--bg);border:1px solid var(--border);border-radius:14px;padding:11px 12px;">
            <div style="font-size:10px;font-weight:800;color:var(--muted);letter-spacing:0.05em;">PRESENSI PULANG</div>
            <div id="dashJamPulang" style="font-size:20px;font-weight:800;margin-top:2px;">--:--</div>
            <div id="dashStatPulang" style="font-size:11px;color:var(--muted);font-weight:600;">Belum presensi</div>
          </div>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:9px;">
          <button id="dashBtnMasuk" style="border:none;border-radius:13px;padding:12px 10px;background:linear-gradient(135deg,#065f46,#059669);color:#fff;font-weight:700;font-size:13px;cursor:pointer;box-shadow:0 4px 12px rgba(6,95,70,0.2);">
            Presensi Masuk
          </button>
          <button id="dashBtnPulang" style="border:none;border-radius:13px;padding:12px 10px;background:linear-gradient(135deg,#b45309,#d97706);color:#fff;font-weight:700;font-size:13px;cursor:pointer;box-shadow:0 4px 12px rgba(217,119,6,0.2);">
            Presensi Pulang
          </button>
        </div>
      </div>

      <!-- PROGRESS BAR CAPAIAN BULAN INI -->
      <div class="card" id="dashProgressCard" style="padding:14px 16px;background:linear-gradient(135deg,var(--primary-soft) 0%,var(--surface) 100%);cursor:pointer;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:7px;">
          <span style="font-size:12px;font-weight:800;color:var(--primary);">Capaian Kinerja Bulan Ini</span>
          <span id="dashPersen" style="font-size:13px;font-weight:800;color:var(--primary);">0%</span>
        </div>
        <div style="width:100%;height:9px;background:rgba(15,23,42,0.08);border-radius:999px;overflow:hidden;">
          <div id="dashProgressFill" style="width:0%;height:100%;background:linear-gradient(90deg,var(--primary),var(--primary-2));border-radius:999px;transition:width 0.45s ease;"></div>
        </div>
        <div id="dashSubStat" style="font-size:11px;color:var(--muted);font-weight:600;margin-top:7px;">
          Memuat rekap bulan ini...
        </div>
      </div>

      <!-- PERINGATAN APPROVAL KHUSUS LURAH -->
      ${
        isLurah
          ? `<div class="card" id="dashLurahAlert" style="display:none;padding:12px 14px;background:#fffbeb;border:1px solid #fcd34d;color:#92400e;font-size:12.5px;font-weight:700;cursor:pointer;"></div>`
          : ""
      }

      <!-- GRID AKSI CEPAT -->
      <div class="card" style="padding:14px;">
        <span class="section-kicker" style="margin-bottom:10px;">AKSI CEPAT</span>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:9px;">
          <button id="qaLaporKinerja" style="display:flex;align-items:center;gap:9px;border:1px solid var(--border);background:var(--bg);color:var(--text);padding:12px;border-radius:14px;font-weight:700;font-size:12.5px;cursor:pointer;text-align:left;">
            <span style="width:32px;height:32px;border-radius:10px;background:var(--primary-soft);color:var(--primary);display:grid;place-items:center;font-size:15px;flex-shrink:0;">📸</span>
            <span>Lapor Kinerja</span>
          </button>
          <button id="qaPantauanTim" style="display:flex;align-items:center;gap:9px;border:1px solid var(--border);background:var(--bg);color:var(--text);padding:12px;border-radius:14px;font-weight:700;font-size:12.5px;cursor:pointer;text-align:left;">
            <span style="width:32px;height:32px;border-radius:10px;background:#eff6ff;color:#1d4ed8;display:grid;place-items:center;font-size:15px;flex-shrink:0;">👥</span>
            <span>Pantauan Tim</span>
          </button>
          <button id="qaSurat" style="display:flex;align-items:center;gap:9px;border:1px solid var(--border);background:var(--bg);color:var(--text);padding:12px;border-radius:14px;font-weight:700;font-size:12.5px;cursor:pointer;text-align:left;">
            <span style="width:32px;height:32px;border-radius:10px;background:#fef3c7;color:#b45309;display:grid;place-items:center;font-size:15px;flex-shrink:0;">📨</span>
            <span>Surat &amp; Agenda</span>
          </button>
          <button id="qaSiduk" style="display:flex;align-items:center;gap:9px;border:1px solid var(--border);background:var(--bg);color:var(--text);padding:12px;border-radius:14px;font-weight:700;font-size:12.5px;cursor:pointer;text-align:left;">
            <span style="width:32px;height:32px;border-radius:10px;background:${isDukuhOrSiduk ? "#f0fdfa" : "#f1f5f9"};color:${isDukuhOrSiduk ? "#0f766e" : "#475569"};display:grid;place-items:center;font-size:15px;flex-shrink:0;">${isDukuhOrSiduk ? "🏡" : "📊"}</span>
            <span>${isDukuhOrSiduk ? "SIDUK Warga" : "Rekap Bulan"}</span>
          </button>
        </div>
      </div>

      <!-- AKTIVITAS SAYA HARI INI -->
      <div class="card" style="padding:14px 16px;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
          <span class="section-kicker" style="margin:0;">AKTIVITAS SAYA HARI INI</span>
          <button id="btnDashTambahKin" class="btn-outline-sm" style="padding:4px 10px;font-size:11px;">+ Lapor</button>
        </div>
        <div id="dashAktivitasList">
          <p class="muted" style="font-size:12px;text-align:center;padding:8px 0;">Belum ada laporan kegiatan hari ini.</p>
        </div>
      </div>
    `;

    // Pasang aksi tombol
    document.getElementById("dashBtnMasuk").onclick = () => {
      if (typeof window.bukaModalPresensi === "function") window.bukaModalPresensi("masuk");
    };
    document.getElementById("dashBtnPulang").onclick = () => {
      if (typeof window.bukaModalPresensi === "function") window.bukaModalPresensi("pulang");
    };
    document.getElementById("qaLaporKinerja").onclick = () => {
      if (typeof window.bukaModalKinerja === "function") window.bukaModalKinerja();
      else showToast("Modul Lapor Kinerja belum dimuat.");
    };
    document.getElementById("btnDashTambahKin").onclick = () => {
      if (typeof window.bukaModalKinerja === "function") window.bukaModalKinerja();
    };
    document.getElementById("qaPantauanTim").onclick = () => {
      showToast("Modul Pantauan Tim segera hadir.");
    };
    document.getElementById("qaSurat").onclick = () => {
      document.querySelector('[data-tab="agenda"]')?.click();
    };
    document.getElementById("qaSiduk").onclick = () => {
      showToast(isDukuhOrSiduk ? "Modul SIDUK segera diintegrasikan." : "Modul Rekap Bulanan segera hadir.");
    };
    document.getElementById("dashProgressCard").onclick = () => {
      showToast("Rincian Rekap Bulanan segera hadir.");
    };

    muatDataDashboard(user, isLurah);
  }

  async function muatDataDashboard(user, isLurah) {
    const todayIso = new Date().toISOString().slice(0, 10);
    const monthStart = todayIso.slice(0, 7) + "-01";
    const uname = encodeURIComponent(user.username || user.name || "");

    // 1. Presensi bulan ini
    const presList = await sbGet(
      `simkal_presensi?username=eq.${uname}&tanggal=gte.${monthStart}&select=tanggal,tipe,jam_masuk,jam_pulang,status`
    );

    const todayMasuk = presList.find((p) => p.tanggal === todayIso && (p.tipe === "masuk" || p.jam_masuk));
    const todayPulang = presList.find((p) => p.tanggal === todayIso && (p.tipe === "pulang" || p.jam_pulang));

    const elJamMasuk = document.getElementById("dashJamMasuk");
    const elStatMasuk = document.getElementById("dashStatMasuk");
    const elJamPulang = document.getElementById("dashJamPulang");
    const elStatPulang = document.getElementById("dashStatPulang");
    const btnMasuk = document.getElementById("dashBtnMasuk");
    const btnPulang = document.getElementById("dashBtnPulang");

    if (todayMasuk && elJamMasuk) {
      elJamMasuk.textContent = formatJam(todayMasuk.jam_masuk);
      elStatMasuk.textContent = "Sudah presensi";
      elStatMasuk.style.color = "#059669";
      btnMasuk.disabled = true;
      btnMasuk.style.opacity = "0.5";
    }
    if (todayPulang && elJamPulang) {
      elJamPulang.textContent = formatJam(todayPulang.jam_pulang);
      elStatPulang.textContent = "Sudah pulang";
      elStatPulang.style.color = "#d97706";
      btnPulang.disabled = true;
      btnPulang.style.opacity = "0.5";
    }

    // 2. Kinerja bulan ini
    const kinList = await sbGet(
      `simkal_kinerja?username=eq.${uname}&tanggal=gte.${monthStart}&order=created_at.desc&select=tanggal,waktu,kategori,uraian,foto_url,status_approval`
    );

    const masukDays = new Set(presList.filter((p) => p.tipe === "masuk" || p.jam_masuk).map((p) => p.tanggal)).size;
    const pulangDays = new Set(presList.filter((p) => p.tipe === "pulang" || p.jam_pulang).map((p) => p.tanggal)).size;
    const fotoCount = kinList.filter((k) => k.kategori === "KINERJA").length;

    const targetHari = 20;
    const targetFoto = 30;
    const skorMasuk = Math.min(25, (masukDays / targetHari) * 25);
    const skorPulang = Math.min(25, (pulangDays / targetHari) * 25);
    const skorKin = Math.min(50, (fotoCount / targetFoto) * 50);
    const totalPersen = Math.round(skorMasuk + skorPulang + skorKin);

    const elPersen = document.getElementById("dashPersen");
    const elFill = document.getElementById("dashProgressFill");
    const elSub = document.getElementById("dashSubStat");
    if (elPersen && elFill && elSub) {
      elPersen.textContent = `${totalPersen}%`;
      elFill.style.width = `${Math.min(100, totalPersen)}%`;
      elSub.textContent = `Masuk: ${masukDays}/${targetHari} hr · Pulang: ${pulangDays}/${targetHari} hr · Foto: ${fotoCount}/${targetFoto}`;
    }

    // 3. Aktivitas hari ini
    const todayKin = kinList.filter((k) => k.tanggal === todayIso);
    const actBox = document.getElementById("dashAktivitasList");
    if (actBox && todayKin.length > 0) {
      actBox.innerHTML = todayKin
        .slice(0, 5)
        .map(
          (k) => `
          <div style="display:flex;gap:10px;align-items:center;padding:8px 0;border-bottom:1px solid var(--border);">
            ${
              k.foto_url
                ? `<img src="${k.foto_url}" style="width:44px;height:44px;border-radius:10px;object-fit:cover;flex-shrink:0;" />`
                : `<div style="width:44px;height:44px;border-radius:10px;background:var(--primary-soft);color:var(--primary);display:grid;place-items:center;font-weight:800;flex-shrink:0;">📝</div>`
            }
            <div style="flex:1;min-width:0;">
              <div style="font-size:12.5px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(k.uraian)}</div>
              <div style="font-size:11px;color:var(--muted);">${escapeHtml(k.kategori.replace("_", " "))} · ${escapeHtml(k.waktu || "")} · <b>${escapeHtml(k.status_approval)}</b></div>
            </div>
          </div>
        `
        )
        .join("");
    }

    // 4. Hitung pending Dinas Luar khusus Lurah
    if (isLurah) {
      const pend = await sbGet("simkal_kinerja?status_approval=eq.PENDING&select=id");
      const alertEl = document.getElementById("dashLurahAlert");
      if (alertEl && pend.length > 0) {
        alertEl.style.display = "block";
        alertEl.textContent = `Ada ${pend.length} pengajuan Dinas Luar menunggu ACC Lurah.`;
      }
    }
  }

  // Jalankan saat halaman siap & setiap kali tab Beranda diklik
  document.addEventListener("DOMContentLoaded", renderDashboardPamong);
  window.addEventListener("load", renderDashboardPamong);
  document.addEventListener("click", (e) => {
    if (e.target.closest('[data-tab="beranda"]')) {
      setTimeout(renderDashboardPamong, 60);
    }
  });

  // Expose untuk refresh manual setelah presensi/lapor kinerja selesai
  window.refreshDashboardPamong = renderDashboardPamong;

  // Pantau perubahan status login/logout di localStorage secara otomatis
  let lastUserKey = localStorage.getItem("simkal_user") || "";
  setInterval(() => {
    const currentKey = localStorage.getItem("simkal_user") || "";
    if (currentKey !== lastUserKey) {
      lastUserKey = currentKey;
      renderDashboardPamong();
    }
  }, 300);
})();
