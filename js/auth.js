(function () {
  let currentUser = JSON.parse(localStorage.getItem("simkal_user") || "null");
  let activeSubMode = "sidukuh"; // khusus Dukuh: 'sidukuh' | 'epamong'

  const DUMMY_BERITA = [
    { date: "Des 2026", title: "Penyaluran Bantuan Beras Kalurahan Gulurejo", desc: "Pendistribusian berjalan lancar di Balai Kalurahan." },
    { date: "Des 2026", title: "Jadwal Pelayanan Administrasi Akhir Tahun", desc: "Pelayanan surat mandiri tetap dibuka secara daring." },
    { date: "Nov 2026", title: "Musyawarah Perencanaan Pembangunan Kalurahan", desc: "Rekap usulan dari seluruh Padukuhan telah dirangkum." }
  ];

  const DUMMY_INFO = [
    { date: "Aktif", title: "Jam Layanan Kantor Kalurahan", desc: "Senin–Kamis 08.00–15.00 WIB, Jumat 08.00–11.30 WIB." },
    { date: "Info", title: "Syarat Pengajuan Surat Mandiri", desc: "Siapkan NIK & PIN Layanan Mandiri atau hubungi Dukuh." }
  ];

  const MENU_PUBLIK = [
    { title: "Kabar Kalurahan", desc: "Berita dan pengumuman terbaru" },
    { title: "Layanan Surat", desc: "Syarat & pengajuan surat mandiri" },
    { title: "Pamong Kalurahan", desc: "Lurah, Carik, Jagabaya, Ulu-ulu, Dukuh" },
    { title: "Produk Hukum", desc: "Perkal, Perkallur, dan SK Lurah" },
    { title: "Pembangunan", desc: "Progres kegiatan fisik kalurahan" },
    { title: "Keuangan (APBKal)", desc: "Ringkasan transparansi anggaran" },
    { title: "UMKM / Lapak Warga", desc: "Produk warga Gulurejo" },
    { title: "Pengaduan", desc: "Lapor dan pantau tindak lanjut" }
  ];

  const MENU_PAMONG = [
    { title: "Presensi GPS", desc: "Absen masuk/pulang radius kantor" },
    { title: "Lapor Kinerja Harian", desc: "Catatan aktivitas & tukin" },
    { title: "Izin / Dinas Luar", desc: "Pengajuan & approval Lurah" },
    { title: "Agenda Disposisi", desc: "Surat masuk & undangan" }
  ];

  const MENU_DUKUH = [
    { title: "Input PAMPID", desc: "Lahir, mati, pindah, datang" },
    { title: "Pengurus RW / RT", desc: "Data ketua RW/RT & kontak WA" },
    { title: "Validasi Surat Warga", desc: "Cek pengajuan dari padukuhan" }
  ];

  const toastEl = document.getElementById("toast");
  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(window.__t);
    window.__t = setTimeout(() => toastEl.classList.remove("show"), 2200);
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

  function renderFeed(type = "berita") {
    const data = type === "info" ? DUMMY_INFO : DUMMY_BERITA;
    const list = document.getElementById("feedList");
    list.innerHTML = data.map(item => `
      <article class="news-card">
        <span class="date">${item.date}</span>
        <h4>${item.title}</h4>
        <p>${item.desc}</p>
      </article>
    `).join("");
  }

  function renderAgenda(mode = "layanan") {
    const box = document.getElementById("agendaContainer");
    if (currentUser && currentUser.role !== "warga" && mode === "internal") {
      box.innerHTML = `
        <div class="list-item"><div><h4>Undangan Rapat Kapanewon</h4><p>Surat Masuk · Besok 09.00 WIB</p></div></div>
        <div class="list-item"><div><h4>Monitoring Padukuhan</h4><p>Surat Tugas · Minggu ini</p></div></div>
      `;
      return;
    }
    if (mode === "publik") {
      box.innerHTML = `
        <div class="list-item"><div><h4>Posyandu Lansia & Balita</h4><p>Kegiatan Kalurahan · Jadwal rutin bulanan</p></div></div>
        <div class="list-item"><div><h4>Penyaluran Bantuan Pangan</h4><p>Balai Kalurahan · Sesuai undangan</p></div></div>
      `;
      return;
    }
    box.innerHTML = `
      <div class="list-item" onclick="document.querySelector('[data-tab=profil]').click()"><div><h4>Surat Keterangan Usaha (SKU)</h4><p>Ajukan mandiri · butuh login NIK</p></div><span>&rsaquo;</span></div>
      <div class="list-item" onclick="document.querySelector('[data-tab=profil]').click()"><div><h4>Surat Keterangan Tidak Mampu</h4><p>Ajukan mandiri · verifikasi Dukuh</p></div><span>&rsaquo;</span></div>
      <div class="list-item" onclick="document.querySelector('[data-tab=profil]').click()"><div><h4>Surat Keterangan Domisili</h4><p>Ajukan mandiri · proses kantor</p></div><span>&rsaquo;</span></div>
    `;
  }

  function renderDrawer() {
    const items = [];
    if (currentUser) {
      if (currentUser.role === "dukuh") {
        items.push(...(activeSubMode === "sidukuh" ? MENU_DUKUH : MENU_PAMONG));
      } else if (currentUser.role === "admin" || currentUser.role === "pamong") {
        items.push(...MENU_PAMONG);
      }
    }
    items.push(...MENU_PUBLIK);

    document.getElementById("drawerList").innerHTML = items.map(i => `
      <div class="list-item" data-menu-click="${i.title}">
        <div><h4>${i.title}</h4><p>${i.desc}</p></div>
        <span>&rsaquo;</span>
      </div>
    `).join("");

    document.querySelectorAll("[data-menu-click]").forEach(el => {
      el.addEventListener("click", () => {
        closeDrawer();
        showToast(`Menu "${el.dataset.menuClick}" siap dihubungkan`);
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
      document.getElementById("highlightDesc").textContent = "Senin–Kamis 08.00–15.00 WIB · Jumat 08.00–11.30 WIB";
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
  document.getElementById("btnRefreshFeed").addEventListener("click", () => { renderFeed(); showToast("Data diperbarui"); });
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

  // Dummy Login Warga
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

  // Dummy Login Pamong / Dukuh
  document.getElementById("loginFormPamong").addEventListener("submit", e => {
    e.preventDefault();
    const u = document.getElementById("inputUser").value.trim().toLowerCase();
    const p = document.getElementById("inputPass").value.trim();
    if (!u || !p) return showToast("Lengkapi username & password");
    const role = u.includes("dukuh") ? "dukuh" : (u.includes("admin") ? "admin" : "pamong");
    currentUser = { role, name: u === "dukuh.uji" ? "Dukuh Uji Coba" : (u === "admin.uji" ? "Admin Kalurahan" : u), meta: `Akun ${role.toUpperCase()} · mode uji coba` };
    localStorage.setItem("simkal_user", JSON.stringify(currentUser));
    syncUIByUser();
    switchTab("beranda");
    showToast(`Berhasil masuk sebagai ${role.toUpperCase()}`);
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
