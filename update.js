// Memasang mode offline dan menawarkan versi baru saat tersedia.
export async function initOffline() {
  if (!("serviceWorker" in navigator)) return;
  const bar = document.getElementById("update");
  let waiting = null;
  let reloading = false;
  const offer = (worker) => {
    waiting = worker;
    bar.hidden = false;
  };
  document.getElementById("reload").addEventListener("click", () => {
    reloading = true;
    waiting?.postMessage("activate");
  });
  navigator.serviceWorker.addEventListener("controllerchange", () => reloading && location.reload());

  let reg;
  try {
    reg = await navigator.serviceWorker.register("./sw.js");
  } catch {
    return; // Aplikasi tetap berjalan online.
  }
  if (reg.waiting && navigator.serviceWorker.controller) offer(reg.waiting);
  reg.addEventListener("updatefound", () => {
    const worker = reg.installing;
    worker.addEventListener("statechange", () => {
      if (worker.state === "installed" && navigator.serviceWorker.controller) offer(worker);
    });
  });
  // Aplikasi terpasang jarang dimuat ulang, jadi cek versi baru saat dibuka kembali.
  document.addEventListener("visibilitychange", () => document.hidden || reg.update().catch(() => {}));
}
