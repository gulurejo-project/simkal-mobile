(function () {
  const BUCKET_NAME = "simkal-foto";
  let videoStream = null;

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

  // Helper kirim/ambil data ke Supabase REST API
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

  // Upload foto Blob ke Supabase Storage (folder presensi/)
  async function uploadFoto(blob, username, tipe) {
    const { supabaseUrl, supabaseAnonKey } = window.APP_CONFIG || {};
    const safeUser = String(username || "pamong").replace(/[^a-zA-Z0-9_-]/g, "_");
    const filePath = `presensi/${safeUser}_${tipe}_${Date.now()}.jpg`;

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

  function showToast(msg) {
    const t = document.getElementById("toast");
    if (!t) return alert(msg);
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(window.__t);
    window.__t = setTimeout(() => t.classList.remove("show"), 2600);
  }

  function stopKamera() {
    if (videoStream) {
      videoStream.getTracks().forEach((track) => track.stop());
      videoStream = null;
    }
    const modal = document.getElementById("presensiCamModal");
    if (modal) modal.remove();
  }

  // Modal Kamera Selfie (otomatis dibuat via JS tanpa perlu edit index.html)
  function tampilkanModalKamera({ user, tipe, pos, jarak }) {
    stopKamera();

    const modal = document.createElement("div");
    modal.id = "presensiCamModal";
    modal.style.cssText =
      "position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,0.75);display:flex;align-items:center;justify-content:center;padding:16px;";

    modal.innerHTML = `
      <div style="background:#fff;color:#111;border-radius:16px;max-width:360px;width:100%;padding:16px;box-shadow:0 12px 32px rgba(0,0,0,0.3);text-align:center;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <strong style="font-size:16px;">Selfie Presensi ${tipe === "masuk" ? "Masuk" : "Pulang"}</strong>
          <button id="btnTutupCam" style="background:none;border:none;font-size:22px;cursor:pointer;color:#555;">&times;</button>
        </div>
        <p style="font-size:12px;color:#555;margin:0 0 10px;">Jarak: <b>${jarak}m</b> dari Kantor Kalurahan</p>
        <div style="position:relative;width:100%;aspect-ratio:3/4;background:#000;border-radius:12px;overflow:hidden;margin-bottom:12px;">
          <video id="camVideo" autoplay playsinline muted style="width:100%;height:100%;object-fit:cover;transform:scaleX(-1);"></video>
        </div>
        <button id="btnAmbilKirim" style="width:100%;padding:12px;border:none;border-radius:10px;background:#006b4f;color:#fff;font-weight:600;font-size:15px;cursor:pointer;">
          Ambil Foto &amp; Kirim
        </button>
      </div>
    `;
    document.body.appendChild(modal);

    const videoEl = document.getElementById("camVideo");
    const btnTutup = document.getElementById("btnTutupCam");
    const btnKirim = document.getElementById("btnAmbilKirim");

    btnTutup.onclick = stopKamera;

    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: "user" }, audio: false })
      .then((stream) => {
        videoStream = stream;
        videoEl.srcObject = stream;
      })
      .catch((err) => {
        console.error(err);
        showToast("Izin kamera ditolak atau kamera tidak tersedia.");
        stopKamera();
      });

    btnKirim.onclick = async () => {
      if (!videoStream) return showToast("Kamera belum siap.");
      btnKirim.disabled = true;
      btnKirim.textContent = "Menyimpan presensi...";

      try {
        // Ambil snapshot ke canvas & kompres JPEG (lebar maks 640px)
        const canvas = document.createElement("canvas");
        const maxW = 640;
        const scale = Math.min(1, maxW / (videoEl.videoWidth || 640));
        canvas.width = Math.round((videoEl.videoWidth || 640) * scale);
        canvas.height = Math.round((videoEl.videoHeight || 480) * scale);
        const ctx = canvas.getContext("2d");
        ctx.translate(canvas.width, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height);

        const blob = await new Promise((resolve) =>
          canvas.toBlob(resolve, "image/jpeg", 0.72)
        );

        const fotoUrl = await uploadFoto(blob, user.username || user.name, tipe);
        const nowIso = new Date().toISOString();

        const payload = {
          profile_id: user.id || null,
          username: user.username || user.name,
          nama: user.name,
          tipe: tipe,
          latitude: pos.lat,
          longitude: pos.lng,
          jarak_meter: jarak,
          status: "hadir",
          foto_url: fotoUrl,
          ...(tipe === "masuk" ? { jam_masuk: nowIso } : { jam_pulang: nowIso })
        };

        await sbReq("simkal_presensi", {
          method: "POST",
          headers: { Prefer: "return=minimal" },
          body: JSON.stringify(payload)
        });

        stopKamera();

        const titleEl = document.getElementById("highlightTitle");
        const descEl = document.getElementById("highlightDesc");
        const btnEl = document.getElementById("highlightBtn");
        const jam = new Date().toLocaleTimeString("id-ID", {
          hour: "2-digit",
          minute: "2-digit"
        });

        if (titleEl && descEl && btnEl) {
          titleEl.textContent =
            tipe === "masuk" ? `Sudah Presensi (${jam})` : `Sudah Pulang (${jam})`;
          descEl.textContent = `Jarak ${jarak}m dari Kantor Kalurahan · tersimpan dengan foto.`;
          btnEl.textContent =
            tipe === "masuk" ? "Presensi Pulang ›" : "Presensi Selesai";
        }
        showToast(`Presensi ${tipe} berhasil! (${jarak}m)`);
      } catch (err) {
        console.error(err);
        showToast(err.message || "Gagal menyimpan presensi");
        btnKirim.disabled = false;
        btnKirim.textContent = "Ambil Foto & Kirim";
      }
    };
  }

  // Fungsi utama presensi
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

      tampilkanModalKamera({ user, tipe, pos, jarak });
    } catch (err) {
      console.error(err);
      showToast(err.message || "Gagal presensi");
    }
  };

  // Langsung pasang listener tanpa menunggu DOMContentLoaded
  document.addEventListener("click", (e) => {
    const btn = e.target.closest("#highlightBtn");
    if (!btn) return;
    const user = JSON.parse(localStorage.getItem("simkal_user") || "null");
    if (user && user.role !== "warga") {
      const isPulang = btn.textContent.toLowerCase().includes("pulang");
      window.bukaModalPresensi(isPulang ? "pulang" : "masuk");
    }
  });
})();
