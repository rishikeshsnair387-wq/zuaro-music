const SCRIPT_URL = "https://script.google.com/macros/s/AKfycbypFPBIopda_oOEvirzPj1NASxbRCI4Qmf9HlBQbqPgqC79pqPM4YyYCLnqOtM9ZJGl/exec";
const PAYOUT_MIN = 700;

function el(id) {
  return document.getElementById(id);
}

function toggleDashDrawer(open) {
  el("dashDrawer").classList.toggle("open", open);
  el("dashBackdrop").classList.toggle("open", open);
}

function formatCompact(num) {
  const n = Number(num) || 0;
  if (n >= 1000000) return (n / 1000000).toFixed(1).replace(/\.0$/, "") + "M";
  if (n >= 1000) return (n / 1000).toFixed(1).replace(/\.0$/, "") + "K";
  return String(n);
}

function renderRecent(list) {
  const box = el("recentContainer");
  box.textContent = "";
  if (!list.length) {
    const empty = document.createElement("div");
    empty.className = "empty-msg";
    empty.textContent = "No releases found yet. Tap + Submit New Release to add one.";
    box.appendChild(empty);
    return;
  }
  list.slice(0, 5).forEach(function (item) {
    const row = document.createElement("div");
    row.className = "rel-row";

    const art = document.createElement("div");
    art.className = "rel-art";
    art.textContent = (item.title || "Z").slice(0, 1).toUpperCase();

    const mid = document.createElement("div");
    mid.className = "rel-mid";
    const title = document.createElement("div");
    title.className = "rel-title";
    title.textContent = item.title || item.releaseId || "Untitled";
    const meta = document.createElement("div");
    meta.className = "rel-meta";
    meta.textContent = (item.status || "Pending Review") + " • " + (item.releaseDate || "3–7 Days");
    mid.appendChild(title);
    mid.appendChild(meta);

    const btn = document.createElement("a");
    btn.className = "pill-ghost";
    btn.href = "submit.html";
    btn.textContent = "View Details →";

    row.appendChild(art);
    row.appendChild(mid);
    row.appendChild(btn);
    box.appendChild(row);
  });
}

async function loadReleases() {
  const filterId = (el("filterInput").value || "").trim().toLowerCase();
  el("apiNote").textContent = "Syncing catalog...";
  try {
    const res = await fetch(SCRIPT_URL, { method: "GET" });
    const data = JSON.parse(await res.text());
    const raw = Array.isArray(data.releases) ? data.releases : [];
    const list = filterId
      ? raw.filter(function (r) {
          return String(r.releaseId || "").toLowerCase().indexOf(filterId) !== -1;
        })
      : raw;

    el("statReleases").textContent = String(list.length);
    const totalStreams = list.reduce(function (sum, r) {
      return sum + (Number(r.streams) || 0);
    }, 0);
    el("statStreams").textContent = formatCompact(totalStreams);
    el("quickPlays").textContent = formatCompact(totalStreams);

    const balance = Number(data.balance) || 0;
    el("statEarnings").textContent = "₹" + balance;
    el("balanceVal").textContent = "₹" + balance;
    const left = Math.max(0, PAYOUT_MIN - balance);
    el("payoutNote").textContent =
      left === 0
        ? "Eligible to withdraw (₹" + PAYOUT_MIN + " minimum met)"
        : "Reach ₹" + PAYOUT_MIN + " to get payout (₹" + left + " more)";
    el("withdrawBtn").disabled = balance < PAYOUT_MIN;
    renderRecent(list);
    renderPlatformAnalytics(data.analytics, list.length);
    el("apiNote").textContent = list.length + " release(s) synced";
  } catch (err) {
    renderPlatformAnalytics(null, 0);
    el("apiNote").textContent = "Sync error: " + err.message;
  }
}
function renderPlatformAnalytics(analytics, syncedReleaseCount) {
  const hasReleases = Number(syncedReleaseCount) > 0;
  const a = analytics || {};
  const map = {
    dspSpotifyVal: a.spotify,
    dspTiktokVal: a.tiktok,
    dspAppleVal: a.apple,
    dspYoutubeVal: a.youtube,
    dspDeezerVal: a.deezer
  };

  Object.keys(map).forEach((id) => {
    const node = document.getElementById(id);
    if (!node) return;

    const raw = map[id];
    const hasValue = hasReleases && raw !== null && raw !== undefined && raw !== "";

    if (!hasValue) {
      node.className = "z-dsp-empty";
      node.innerHTML = "&mdash; No data";
      return;
    }

    node.className = "z-dsp-val";
    node.textContent = formatCompact(raw);
  });
}
document.addEventListener("DOMContentLoaded", loadReleases);

document.addEventListener("DOMContentLoaded", loadReleases);
