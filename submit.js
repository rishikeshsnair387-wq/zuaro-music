const SCRIPT_URL = "https://script.google.com/macros/s/AKfycbypFPBIopda_oOEvirzPj1NASxbRCI4Qmf9HlBQbqPgqC79pqPM4YyYCLnqOtM9ZJGl/exec";
const SLICE_SIZE = 2 * 1024 * 1024;
const FOLDER_KEY = "zuaro_active_folder_id";

let releaseType = "Single";
let releaseId = "ZUARO-" + Date.now();
let activeFolderId = localStorage.getItem(FOLDER_KEY) || "";
let artDone = false;
let trackDone = false;

function byId(id) {
  return document.getElementById(id);
}

function toggleSide(open) {
  byId("sidebar").classList.toggle("open", open);
  byId("backdrop").classList.toggle("open", open);
}

function pickType(t, openPanel) {
  releaseType = t;
  byId("typeBadge").textContent = t.toUpperCase();
  const els = document.querySelectorAll("[data-t]");
  for (let i = 0; i < els.length; i++) {
    els[i].classList.toggle("active", els[i].getAttribute("data-t") === t);
  }
  if (openPanel) goPanel("p-type");
}

function goPanel(id) {
  const panels = document.querySelectorAll(".panel");
  for (let i = 0; i < panels.length; i++) {
    panels[i].classList.toggle("active", panels[i].id === id);
  }
  const items = document.querySelectorAll(".side-item");
  for (let i = 0; i < items.length; i++) {
    items[i].classList.toggle("active", items[i].getAttribute("data-p") === id);
  }
  if (id === "p-submit") drawSummary();
  toggleSide(false);
  window.scrollTo(0, 0);
}

function drawSummary() {
  const box = byId("summaryBox");
  box.textContent = "";
  const rows = [
    ["Type", releaseType.toLowerCase()],
    ["Title", byId("releaseTitle").value.trim() || "Not set"],
    ["Artist", byId("primaryArtist").value.trim() || "Not set"],
    ["Release", (byId("releaseDate").value || "Not set") + " " + byId("releaseTime").value + " (" + byId("timeZone").value + ")"],
    ["Language", byId("language").value],
    ["C Line", byId("cLine").value.trim() || "Not set"],
    ["P Line", byId("pLine").value.trim() || "Not set"],
    ["Artwork", artDone ? "Uploaded" : "Pending"],
    ["WAV Track", trackDone ? "Uploaded" : "Pending"]
  ];
  for (let i = 0; i < rows.length; i++) {
    const d = document.createElement("div");
    const s = document.createElement("strong");
    s.textContent = rows[i][0] + ": ";
    d.appendChild(s);
    d.appendChild(document.createTextNode(rows[i][1]));
    box.appendChild(d);
  }
}

function setMsg(id, msg, cls) {
  const el = byId(id);
  el.textContent = msg;
  el.className = "status" + (cls ? " " + cls : "");
}

async function postJson(payload) {
  const res = await fetch(SCRIPT_URL, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify(payload)
  });
  const data = JSON.parse(await res.text());
  if (!res.ok || data.success === false || data.ok === false || data.error) {
    throw new Error(data.error || "Request failed.");
  }
  if (data.folderId) {
    activeFolderId = data.folderId;
    localStorage.setItem(FOLDER_KEY, activeFolderId);
  }
  return data;
}

async function uploadDirect(file, kind, barId, msgId) {
  const mimeType = file.type || (kind === "track" ? "audio/wav" : "image/jpeg");
  const title = byId("releaseTitle").value.trim() || "Release";
  byId(barId).style.width = "0%";
  setMsg(msgId, "Starting direct Drive upload...");

  const init = await postJson({
    action: "initUpload",
    kind: kind,
    releaseId: releaseId,
    folderId: activeFolderId,
    title: title,
    fileName: file.name,
    mimeType: mimeType,
    fileSize: file.size
  });

  let offset = 0;
  while (offset < file.size) {
    const end = Math.min(offset + SLICE_SIZE, file.size);
    const slice = file.slice(offset, end);
    const res = await fetch(init.uploadUrl, {
      method: "PUT",
      headers: {
        "Content-Range": "bytes " + offset + "-" + (end - 1) + "/" + file.size
      },
      body: slice
    });
    if (res.status !== 308 && !res.ok) {
      throw new Error("Drive upload failed at " + Math.round((offset / file.size) * 100) + "%");
    }
    offset = end;
    const pct = Math.round((offset / file.size) * 100);
    byId(barId).style.width = pct + "%";
    setMsg(msgId, "Uploading to ZUARO UPLOADS: " + pct + "%");
  }
  return init;
}

async function uploadArt() {
  try {
    const file = byId("artworkInput").files.item(0);
    if (!file) throw new Error("Choose a cover image first.");
    activeFolderId = "";
    localStorage.removeItem(FOLDER_KEY);
    releaseId = "ZUARO-" + Date.now();
    byId("upArtBtn").disabled = true;
    await uploadDirect(file, "artwork", "artBar", "artStatus");
    artDone = true;
    setMsg("artStatus", "Artwork uploaded. Track upload unlocked.", "ok");
    byId("trackInput").disabled = false;
    byId("upTrackBtn").disabled = false;
    setMsg("trackStatus", "Ready for your .wav file.");
  } catch (e) {
    setMsg("artStatus", e.message, "err");
  } finally {
    byId("upArtBtn").disabled = false;
  }
}

async function uploadTrack() {
  try {
    if (!artDone) throw new Error("Upload artwork first.");
    const file = byId("trackInput").files.item(0);
    if (!file) throw new Error("Choose a .wav file first.");
    byId("upTrackBtn").disabled = true;
    await uploadDirect(file, "track", "trackBar", "trackStatus");
    trackDone = true;
    setMsg("trackStatus", "WAV track uploaded.", "ok");
  } catch (e) {
    setMsg("trackStatus", e.message, "err");
  } finally {
    byId("upTrackBtn").disabled = false;
  }
}

async function submitAll() {
  try {
    const title = byId("releaseTitle").value.trim();
    const artist = byId("primaryArtist").value.trim();
    const releaseDate = byId("releaseDate").value;
    if (!title || !artist || !releaseDate) {
      throw new Error("Fill in Release Title, Primary Artist, and Release Date.");
    }
    if (!artDone || !trackDone) {
      throw new Error("Upload both Artwork and WAV Track first.");
    }
    byId("submitBtn").disabled = true;
    setMsg("finalStatus", "Submitting release...");

    const lyricist = byId("lyricist").value.trim();
    const composer = byId("composer").value.trim();
    const musicProducer = byId("producer").value.trim();
    const mixMaster = byId("mixMaster").value.trim();
    const featuredArtists = byId("featuredArtists").value.trim();

    const creditLines = [];
    if (lyricist) creditLines.push("Lyricist: " + lyricist);
    if (composer) creditLines.push("Composer: " + composer);
    if (musicProducer) creditLines.push("Music Producer: " + musicProducer);

    await postJson({
      action: "submitRelease",
      releaseId: releaseId,
      folderId: activeFolderId,
      releaseType: releaseType.toLowerCase(),
      title: title,
      artist: artist,
      email: "",
      genre: byId("genre").value.trim(),
      releaseDate: releaseDate,
      releaseTime: byId("releaseTime").value,
      timeZone: byId("timeZone").value,
      language: byId("language").value,
      cLine: byId("cLine").value.trim(),
      pLine: byId("pLine").value.trim(),
      explicit: byId("explicitFlag").value,
      upc: byId("upcCode").value.trim(),
      plan: byId("plan").value,
      trackTitle: byId("trackTitle").value.trim() || title,
      isrc: byId("isrcCode").value.trim(),
      credits: creditLines.join("\n"),
      creditsMap: {
        lyricist: lyricist,
        composer: composer,
        musicProducer: musicProducer,
        masteringEngineer: mixMaster,
        mixingEngineer: mixMaster,
        recordingEngineer: "",
        vocalist: featuredArtists,
        songwriter: lyricist,
        arranger: "",
        executiveProducer: ""
      },
      notes: byId("extraCredits").value.trim(),
      status: "Pending Review"
    });

    localStorage.removeItem(FOLDER_KEY);
    setMsg("finalStatus", "Submitted for quality check! Release ID: " + releaseId, "ok");
  } catch (e) {
    setMsg("finalStatus", e.message, "err");
    byId("submitBtn").disabled = false;
  }
}
