(function () {
  let currentUser = JSON.parse(localStorage.getItem("simkal_user") || "null");
  let activeSubMode = "sidukuh"; // khusus Dukuh: 'sidukuh' | 'epamong'

  const ICONS = {
    news: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-2 2Zm0 0a2 2 0 0 1-2-2v-9c0-1.1.9-2 2-2h2"/><path d="M18 14h-8M15 18h-5M10 6h8v4h-8z"/></svg>`,
    doc: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>`,
    users: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
    scale: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1ZM2 16l3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"/><path d="M7 21h10M12 3v18M3 7h18"/></svg>`,
    build: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 21h18M5 21V7l8-4v18M19 21V11l-6-4"/></svg>`,
    chart: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>`,
    shop: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 9l1.5-5h15L21 9M5 9v11a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9"/></svg>`,
    alert: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>`,
    pin: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>`,
    check: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 11 12 14 22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>`,
    cal: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>`
  };

  // Helper REST API Supabase (tanpa perlu install library)
  async function sbFetch(path, options = {}) {
    const { supabaseUrl, supabaseAnonKey, useDummyMode } = window.APP_CONFIG || {};
    if (useDummyMode || !supabaseUrl || !supabaseAnonKey || supabaseUrl.includes("PASTE_")) {
      return null;
    }
    const res = await fetch(`${supabaseUrl}/rest/v1/${path}`, {
      ...options,
      headers: {
        apikey: supabaseAnonKey,
        Authorization: `Bearer ${supabaseAnonKey}`,
        "Content-Type": "application/json",
        ...(options.headers || {})
      }
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  }

  const DUMMY_BERITA = [
    { tanggal: "Des 2026", judul: "Penyaluran Bantuan Beras Kalurahan Gulurejo", ringkasan: "Pendistribusian berjalan lancar di Balai Kalurahan." },
    { tanggal: "Des 2026", judul: "Jadwal Pelayanan Administrasi Akhir Tahun", ringkasan: "Pelayanan surat mandiri tetap dibuka secara daring." }
  ];

  const DUMMY_INFO = [
    { tanggal: "Aktif", judul: "Jam Layanan Kantor Kalurahan", ringkasan: "Senin-Kamis 08.00-15.00 WIB, Jumat 08.00-11.30 WIB." }
  ];

  const MENU_PUBLIK = [
    { icon: "news", title: "Kabar Kalurahan", desc: "Berita dan pengumuman terbaru" },
    { icon: "doc", title: "Layanan Surat", desc: "Syarat & pengajuan surat mandiri" },
    { icon: "users", title: "Pamong Kalurahan", desc: "Lurah, Carik, Jagabaya, Ulu-ulu, Dukuh" },
    { icon: "scale", title: "Produk Hukum", desc: "Perkal, Perkallur, dan SK Lurah" },
    { icon: "build", title: "Pembangunan", desc: "Progres kegiatan fisik kalurahan" },
    { icon: "chart", title: "Keuangan (APBKal)", desc: "Ringkasan transparansi anggaran" },
    { icon: "shop", title: "UMKM / Lapak Warga", desc: "Produk warga Gulurejo" },
    { icon: "alert", title: "Pengaduan", desc: "Lapor dan pantau tindak lanjut" }
  ];

  const MENU_PAMONG = [
    { icon: "pin", title: "Presensi GPS", desc: "Absen masuk/pulang radius kantor" },
    { icon: "check", title: "Lapor Kinerja Harian", desc: "Catatan aktivitas & tukin" },
    { icon: "cal", title: "Izin / Dinas Luar", desc: "Pengajuan & approval Lurah" },
    { icon: "doc", title: "Agenda Disposisi", desc: "Surat masuk & undangan" }
  ];

  const MENU_DUKUH = [
    { icon: "users", title: "Input PAMPID", desc: "Lahir, mati, pindah, datang" },
    { icon: "users", title: "Pengurus RW / RT", desc: "Data ketua RW/RT & kontak WA" },
    { icon: "check", title: "Validasi Surat Warga", desc: "Cek pengajuan dari padukuhan" }
  ];

  const toastEl = document.getElementById("toast");
  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(window.__t);
    window.__t = setTimeout(() => toastEl.classList.remove("show"), 2400);
  }

  function applyTheme(mode) {
    const html = document.documentElement;
    if (mode === "auto") {
      const dark = window.matchMedia("(prefers-color-scheme: dark)").matches;
      html.setAttribute("data-theme", dark ? "dark" : "light");
    } else {
      html.setAttribute("data-theme", mode);
    }
    localStorage.setItem("simkal_theme", mode);
    document.querySelectorAll("[data-set-theme]").forEach(b =>
      b.classList.toggle("active", b.dataset.setTheme === mode)
    );
  }

  function applyAccent(accent) {
    document.documentElement.setAttribute("data-accent", accent);
    localStorage.setItem("simkal_accent", accent);
    document.querySelectorAll("[data-set-accent]").forEach(b =>
      b.classList.toggle("active", b.dataset.setAccent === accent)
    );
  }

  function switchTab(tab) {
    document.querySelectorAll(".tab-view").forEach(v => v.classList.remove("active"));
    document.getElementById(`view-${tab}`).classList.add("active");
    document.querySelectorAll(".nav-item[data-tab]").forEach(n =>
      n.classList.toggle("active", n.dataset.tab === tab)
    );

    const titles = {
      beranda: ["Beranda", "Informasi dan layanan Kalurahan Gulurejo"],
      agenda: [currentUser && currentUser.role !== "warga" ? "Agenda" : "Layanan", currentUser && currentUser.role !== "warga" ? "Jadwal, disposisi, dan surat" : "Pengajuan surat dan agenda publik"],
      profil: ["Profil", currentUser ? `Masuk sebagai ${currentUser.role.toUpperCase()}` : "Masuk Warga / Pamong & pengaturan"]
    };
    document.getElementById("pageTitle").textContent = titles[tab][0];
    document.getElementById("pageSubtitle").textContent = titles[tab][1];
  }

  async function renderFeed(type = "berita") {
    const list = document.getElementById("feedList");
    let rows = null;
    try {
      const kat = type === "info" ? "info" : "berita";
      rows = await sbFetch(`simkal_info?kategori=eq.${kat}&is_published=eq.true&order=created_at.desc&limit=10`);
    } catch (e) {
      showToast("Gagal tarik Supabase, pakai data lokal");
    }

    const data = rows && rows.length ? rows : (type === "info" ? DUMMY_INFO : DUMMY_BERITA);
    list.innerHTML = data.map(item => `
      <article class="news-card">
        <div class="news-thumb">
          <div class="thumb-icon">${ICONS.news}</div>
          <span class="date-badge">${item.tanggal || "Terbaru"}</span>
        </div>
        <div class="news-body">
          <h4>${item.judul}</h4>
          <p>${item.ringkasan || ""}</p>
        </div>
      </article>
    `).join("");
  }

  function renderListCard(iconKey, title, desc, onclickAttr = "") {
    return `
      <div class="list-item" ${onclickAttr}>
        <div class="item-icon">${ICONS[iconKey] || ICONS.doc}</div>
        <div class="item-text">
          <h4>${title}</h4>
          <p>${desc}</p>
        </div>
        <span class="item-chevron">&rsaquo;</span>
      </div>
    `;
  }

  async function renderAgenda(mode = "layanan") {
    const box = document.getElementById("agendaContainer");
    if (currentUser && currentUser.role !== "warga" && mode === "internal") {
      box.innerHTML =
        renderListCard("cal", "Undangan Rapat Kapanewon", "Surat Masuk · Besok 09.00 WIB") +
        renderListCard("doc", "Monitoring Padukuhan", "Surat Tugas · Minggu ini");
      return;
    }
    if (mode === "publik") {
      let rows = null;
      try {
        rows = await sbFetch(`simkal_info?kategori=eq.agenda_publik&is_published=eq.true&order=tanggal.desc&limit=10`);
      } catch (e) {}
      if (rows && rows.length) {
        box.innerHTML = rows.map(r => renderListCard("cal", r.judul, `${r.tanggal} · ${r.ringkasan || ""}`)).join("");
      } else {
        box.innerHTML =
          renderListCard("cal", "Posyandu Lansia & Balita", "Kegiatan Kalurahan · Jadwal rutin bulanan") +
          renderListCard("shop", "Penyaluran Bantuan Pangan", "Balai Kalurahan · Sesuai undangan");
      }
      return;
    }
    const goLogin = `onclick="document.querySelector('[data-tab=profil]').click()"`;
    box.innerHTML =
      renderListCard("doc", "Surat Keterangan Usaha (SKU)", "Ajukan mandiri · butuh login NIK", goLogin) +
      renderListCard("users", "Surat Keterangan Tidak Mampu", "Ajukan mandiri · verifikasi Dukuh", goLogin) +
      renderListCard("pin", "Surat Keterangan Domisili", "Ajukan mandiri · proses kantor", goLogin);
  }

  function renderDrawer() {
    const items = [];
    if (currentUser) {
      if (currentUser.role === "dukuh") {
        items.push(...(activeSubMode === "sidukuh" ? MENU_DUKUH : MENU_PAMONG));
      } else if (currentUser.role === "admin" || currentUser.role === "pamong" || currentUser.role === "lurah") {
        items.push(...MENU_PAMONG);
      }
    }
    items.push(...MENU_PUBLIK);

    document.getElementById("drawerList").innerHTML = items.map(i => `
      <div class="list-item" data-menu-click="${i.title}">
        <div class="item-icon">${ICONS[i.icon] || ICONS.doc}</div>
        <div class="item-text">
          <h4>${i.title}</h4>
          <p>${i.desc}</p>
        </div>
        <span class="item-chevron">&rsaquo;</span>
      </div>
    `).join("");

      document.querySelectorAll("[data-menu-click]").forEach(el => {
      el.addEventListener("click", () => {
        const namaMenu = el.dataset.menuClick;
        closeDrawer();
        if (namaMenu === "Presensi GPS" && typeof window.bukaModalPresensi === "function") {
          const btnEl = document.getElementById("highlightBtn");
          const isPulang = btnEl && btnEl.textContent.toLowerCase().includes("pulang");
          window.bukaModalPresensi(isPulang ? "pulang" : "masuk");
          return;
        }
        showToast(`Menu "${namaMenu}" siap dihubungkan`);
      });
    });
  }

  function syncUIByUser() {
    const loginCard = document.getElementById("loginCard");
    const activeCard = document.getElementById("profileActiveCard");
    const badge = document.getElementById("headerBadge");
    const avatar = document.getElementById("btnAvatar");
    const navAgendaLabel = document.getElementById("navAgendaLabel");
    const roleSwitchWrap = document.getElementById("roleSwitchWrap");

    if (!currentUser) {
      loginCard.classList.remove("hidden");
      activeCard.classList.add("hidden");
      badge.textContent = APP_CONFIG.region;
      avatar.textContent = "G";
      navAgendaLabel.textContent = "Layanan";
      document.getElementById("highlightTag").textContent = "INFO KALURAHAN";
      document.getElementById("highlightTitle").textContent = "Jam Layanan Kantor";
      document.getElementById("highlightDesc").textContent = "Senin-Kamis 08.00-15.00 WIB · Jumat 08.00-11.30 WIB";
      document.getElementById("highlightBtn").textContent = "Lihat info ›";
    } else {
      loginCard.classList.add("hidden");
      activeCard.classList.remove("hidden");
      document.getElementById("profileRoleLabel").textContent = currentUser.role.toUpperCase();
      document.getElementById("profileName").textContent = currentUser.name;
      document.getElementById("profileMeta").textContent = currentUser.meta;
      badge.textContent = currentUser.role === "dukuh" ? activeSubMode.toUpperCase() : currentUser.role.toUpperCase();
      avatar.textContent = currentUser.name.charAt(0).toUpperCase();
      navAgendaLabel.textContent = currentUser.role === "warga" ? "Layanan" : "Agenda";
      roleSwitchWrap.classList.toggle("hidden", currentUser.role !== "dukuh");

      if (currentUser.role === "warga") {
        document.getElementById("highlightTag").textContent = "LAYANAN MANDIRI";
        document.getElementById("highlightTitle").textContent = "Belum ada pengajuan aktif";
        document.getElementById("highlightDesc").textContent = "Ajukan surat dari tab Layanan tanpa antre di kantor.";
        document.getElementById("highlightBtn").textContent = "Ajukan surat ›";
      } else {
        document.getElementById("highlightTag").textContent = currentUser.role === "dukuh" ? `MODE ${activeSubMode.toUpperCase()}` : "E-PAMONG";
        document.getElementById("highlightTitle").textContent = "Belum Presensi Masuk";
        document.getElementById("highlightDesc").textContent = "Pastikan berada dalam radius Kantor Kalurahan Gulurejo.";
        document.getElementById("highlightBtn").textContent = "Presensi ›";
      }
    }
    renderAgenda(currentUser && currentUser.role !== "warga" ? "internal" : "layanan");
    renderDrawer();
  }

  // Drawer controls
  const drawer = document.getElementById("menuDrawer");
  const backdrop = document.getElementById("drawerBackdrop");
  const openDrawer = () => { drawer.classList.add("open"); backdrop.classList.add("open"); };
  const closeDrawer = () => { drawer.classList.remove("open"); backdrop.classList.remove("open"); };

  document.getElementById("btnOpenDrawer").addEventListener("click", openDrawer);
  document.getElementById("btnCloseDrawer").addEventListener("click", closeDrawer);
  document.getElementById("btnCloseDrawerBottom").addEventListener("click", closeDrawer);
  backdrop.addEventListener("click", closeDrawer);

  // Nav tabs
  document.querySelectorAll(".nav-item[data-tab]").forEach(btn =>
    btn.addEventListener("click", () => switchTab(btn.dataset.tab))
  );
  document.getElementById("btnAvatar").addEventListener("click", () => switchTab("profil"));
  document.getElementById("btnNotif").addEventListener("click", () => showToast("1 pengumuman aktif dari Kalurahan"));
  document.getElementById("btnRefreshFeed").addEventListener("click", () => { renderFeed(); showToast("Memuat ulang dari Supabase..."); });
  document.getElementById("btnInstallPwa").addEventListener("click", () => showToast("Siap dipasang setelah manifest.json & sw.js aktif"));

  // Feed filter
  document.querySelectorAll("[data-feed]").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-feed]").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      renderFeed(btn.dataset.feed);
    });
  });

  // Agenda filter
  document.querySelectorAll("[data-agenda]").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-agenda]").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      renderAgenda(btn.dataset.agenda);
    });
  });

  // Login tab switcher
  document.querySelectorAll("[data-login-mode]").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-login-mode]").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      const isWarga = btn.dataset.loginMode === "warga";
      document.getElementById("loginFormWarga").classList.toggle("hidden", !isWarga);
      document.getElementById("loginFormPamong").classList.toggle("hidden", isWarga);
    });
  });

  // Login Warga (sementara uji coba lokal sebelum sambung OpenSID)
  document.getElementById("loginFormWarga").addEventListener("submit", e => {
    e.preventDefault();
    const nik = document.getElementById("inputNik").value.trim();
    const pin = document.getElementById("inputPin").value.trim();
    if (nik.length !== 16 || pin.length < 4) return showToast("Isi 16 digit NIK & PIN");
    currentUser = { role: "warga", name: "Warga Uji Coba", meta: `NIK ${nik.slice(0,6)}******${nik.slice(-4)}` };
    localStorage.setItem("simkal_user", JSON.stringify(currentUser));
    syncUIByUser();
    switchTab("beranda");
    showToast("Berhasil masuk sebagai Warga");
  });

  // Login Pamong / Dukuh (cek langsung ke tabel simkal_profiles di Supabase)
  document.getElementById("loginFormPamong").addEventListener("submit", async e => {
    e.preventDefault();
    const u = document.getElementById("inputUser").value.trim().toLowerCase();
    const p = document.getElementById("inputPass").value.trim();
    if (!u || !p) return showToast("Lengkapi username & password");

    try {
      const rows = await sbFetch(`simkal_profiles?username=eq.${encodeURIComponent(u)}&is_active=eq.true&limit=1`);
      if (rows && rows.length) {
        const prof = rows[0];
        currentUser = {
          id: prof.id,
          role: prof.role,
          name: prof.nama,
          meta: `${prof.jabatan || prof.role.toUpperCase()}${prof.padukuhan ? " · " + prof.padukuhan : ""} (Supabase)`
        };
        localStorage.setItem("simkal_user", JSON.stringify(currentUser));
        syncUIByUser();
        switchTab("beranda");
        showToast(`Selamat datang, ${prof.nama}`);
        return;
      }
      showToast("Username tidak ditemukan di simkal_profiles");
    } catch (err) {
      showToast("Koneksi Supabase gagal, cek config.js");
    }
  });

  document.getElementById("btnSwitchMode").addEventListener("click", () => {
    activeSubMode = activeSubMode === "sidukuh" ? "epamong" : "sidukuh";
    syncUIByUser();
    showToast(`Mode berpindah ke ${activeSubMode.toUpperCase()}`);
  });

  document.getElementById("btnLogout").addEventListener("click", () => {
    currentUser = null;
    localStorage.removeItem("simkal_user");
    syncUIByUser();
    showToast("Anda telah keluar");
  });

  // Theme & Accent
  document.querySelectorAll("[data-set-theme]").forEach(btn =>
    btn.addEventListener("click", () => applyTheme(btn.dataset.setTheme))
  );
  document.querySelectorAll("[data-set-accent]").forEach(btn =>
    btn.addEventListener("click", () => applyAccent(btn.dataset.setAccent))
  );

  // Init
  applyTheme(localStorage.getItem("simkal_theme") || "light");
  applyAccent(localStorage.getItem("simkal_accent") || "green");
  renderFeed("berita");
  syncUIByUser();
})();
