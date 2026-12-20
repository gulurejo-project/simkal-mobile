(function () {
  // Hitung jarak 2 koordinat GPS dalam meter (rumus Haversine)
  function hitungJarakMeter(lat1, lon1, lat2, lon2) {
    const R = 6371000;
    const toRad = (deg) => (deg * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(lat1)) *
        Math.cos(toRad(lat2)) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return Math.round(R * c);
  }

  // Ambil posisi GPS perangkat
  function getGPS() {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        return reject(new Error("Browser tidak mendukung GPS."));
      }
      navigator.geolocation.getCurrentPosition(
        (pos) =>
          resolve({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            acc: Math.round(pos.coords.accuracy)
          }),
        (err) => {
          if (err.code === 1) reject(new Error("Izin lokasi/GPS ditolak di HP."));
          else reject(new Error("Gagal mendapatkan sinyal GPS."));
        },
        { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
      );
    });
  }

  // Helper kirim/ambil data ke Supabase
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
    if (res.status === 204) return null;
    return res.json();
  }

  function showToast(msg) {
    const t = document.getElementById("toast");
    if (!t) return alert(msg);
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(window.__t);
    window.__t = setTimeout(() => t.classList.remove("show"), 2600);
  }

  // Fungsi utama yang dipanggil saat tombol Presensi diklik
  window.bukaModalPresensi = async function (tipe = "masuk") {
    const user = JSON.parse(localStorage.getItem("simkal_user") || "null");
    if (!user || user.role === "warga") {
      showToast("Login sebagai Pamong/Dukuh dulu untuk presensi");
      document.querySelector('[data-tab="profil"]')?.click();
      return;
    }

    const cfg = window.APP_CONFIG || {};
    const officeLat = cfg.officeLat ?? -7.912127;
    const officeLng = cfg.officeLng ?? 110.262553;
    const maxRadius = cfg.officeRadiusMeters ?? 100;

    showToast("Mencari titik GPS...");
    try {
      const pos = await getGPS();
      const jarak = hitungJarakMeter(pos.lat, pos.lng, officeLat, officeLng);

      if (jarak > maxRadius) {
        showToast(`Di luar radius! Jarak: ${jarak}m (maks ${maxRadius}m)`);
        return;
      }

      const payload = {
        profile_id: user.id || null,
        username: user.username || user.name,
        nama: user.name,
        tipe: tipe, // 'masuk' | 'pulang'
        latitude: pos.lat,
        longitude: pos.lng,
        jarak_meter: jarak,
        status: "hadir"
      };

      await sbReq("simkal_presensi", {
        method: "POST",
        headers: { Prefer: "return=minimal" },
        body: JSON.stringify(payload)
      });

      const titleEl = document.getElementById("highlightTitle");
      const descEl = document.getElementById("highlightDesc");
      const btnEl = document.getElementById("highlightBtn");
      const jam = new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });

      if (titleEl && descEl && btnEl) {
        titleEl.textContent = tipe === "masuk" ? `Sudah Presensi (${jam})` : `Sudah Pulang (${jam})`;
        descEl.textContent = `Jarak ${jarak}m dari Kantor Kalurahan · tersimpan di Supabase.`;
        btnEl.textContent = tipe === "masuk" ? "Presensi Pulang ›" : "Presensi Selesai";
      }
      showToast(`Presensi ${tipe} berhasil! (${jarak}m)`);
    } catch (err) {
      console.error(err);
      showToast(err.message || "Gagal presensi");
    }
  };

  // Sambungkan tombol di kartu highlight Beranda
  document.addEventListener("DOMContentLoaded", () => {
    const btn = document.getElementById("highlightBtn");
    if (btn) {
      btn.addEventListener("click", () => {
        const user = JSON.parse(localStorage.getItem("simkal_user") || "null");
        if (user && user.role !== "warga") {
          const isPulang = btn.textContent.toLowerCase().includes("pulang");
          window.bukaModalPresensi(isPulang ? "pulang" : "masuk");
        }
      });
    }
  });
})();
