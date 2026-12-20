const isLocal =
  window.location.hostname === "localhost" ||
  window.location.hostname === "127.0.0.1";

window.APP_CONFIG = {
  appName: "SIMKAL Gulurejo",
  region: "Lendah · KP",
  supabaseUrl: "https://ketqjwhbbkldycgdmtxw.supabase.co",
  supabaseAnonKey: "sb_publishable_TmzvUwBhW80QnD_uJic99g_3zYAK_0e",
  // Otomatis pakai localhost saat uji coba di PC, dan pakai domain asli saat online
  opensidApiUrl: isLocal
    ? "http://localhost/opensid/api-gulurejo.php" // <-- sesuaikan nama folder localhost kamu
    : "https://gulurejo-kulonprogo.desa.id/api-gulurejo.php",
  useDummyMode: false,

  officeLat: -7.912127,
  officeLng: 110.262553,
  officeRadiusMeters: 10000000,

};
