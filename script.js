const $ = id => document.getElementById(id);

const frame = $("browserFrame");
const address = $("address");

let historyItems = [];
let videoLinks = [];
let historyIndex = -1;

const extensions = /\.(mp4|webm|m4v|mov|m3u8|mpd)$/i;

function normalizeURL(value) {
  let url = new URL(value);

  if (!["http:", "https:"].includes(url.protocol)) {
    throw new Error("Only HTTP and HTTPS websites are supported.");
  }

  return url.href;
}

function navigate(value, save = true) {
  try {
    const url = normalizeURL(value);

    address.value = url;
    frame.src = url;
    $("browserStatus").textContent = "Loading...";

    if (save) {
      historyItems = historyItems.slice(0, historyIndex + 1);
      historyItems.push(url);
      historyIndex++;
      renderHistory();
    }
  } catch (error) {
    alert(error.message || "Invalid website address.");
  }
}

$("go").onclick = () => {
  let value = address.value.trim();

  if (!/^https?:\/\//i.test(value)) {
    value = "https://" + value;
  }

  navigate(value);
};

$("back").onclick = () => {
  if (historyIndex > 0) {
    historyIndex--;
    navigate(historyItems[historyIndex], false);
  }
};

$("forward").onclick = () => {
  if (historyIndex < historyItems.length - 1) {
    historyIndex++;
    navigate(historyItems[historyIndex], false);
  }
};

$("refresh").onclick = () => {
  if (address.value) {
    frame.src = address.value;
  }
};

frame.onload = () => {
  $("browserStatus").textContent = "Page loaded";
};

$("external").onclick = () => {
  if (address.value) {
    window.open(address.value, "_blank", "noopener");
  }
};

function extractVideos(html, base) {
  const found = new Set();

  function add(value) {
    if (!value) return;

    value = value
      .replace(/&amp;/g, "&")
      .replace(/\\u0026/g, "&");

    try {
      const url = new URL(value, base);

      if (
        ["http:", "https:"].includes(url.protocol) &&
        extensions.test(url.pathname)
      ) {
        found.add(url.href);
      }
    } catch {}
  }

  const doc = new DOMParser().parseFromString(
    html, "text/html"
  );

  doc.querySelectorAll(
    "video, source, a, iframe, embed, object"
  ).forEach(element => {
    [
      "src", "href", "data-src",
      "data-video", "data-url"
    ].forEach(attr => {
      add(element.getAttribute(attr));
    });
  });

  doc.querySelectorAll("meta").forEach(meta => {
    if (/video/i.test(meta.getAttribute("property") || "")) {
      add(meta.content);
    }
  });

  // Search source for direct media URLs.
  const regex =
    /(?:https?:)?\/\/[^\s"'<>\\]+?\.(?:mp4|webm|m4v|mov|m3u8|mpd)(?:\?[^\s"'<>\\]*)?/gi;

  (html.match(regex) || []).forEach(add);

  videoLinks = [...found];
  renderResults();
}

async function scanWebsite() {
  const url = address.value.trim();

  if (!url) {
    alert("Open a website first.");
    return;
  }

  $("scanStatus").textContent = "Scanning website...";
  $("progressBar").style.width = "30%";

  try {
    const response = await fetch(url, {
      method: "GET",
      mode: "cors"
    });

    if (!response.ok) {
      throw new Error("HTTP " + response.status);
    }

    const html = await response.text();

    $("progressBar").style.width = "85%";

    extractVideos(html, url);

    $("progressBar").style.width = "100%";
    $("scanStatus").textContent =
      videoLinks.length + " video links found.";

  } catch (error) {
    $("scanStatus").textContent =
      "Scan blocked: Website may restrict CORS or network access. Try pasting its HTML source below.";
    $("progressBar").style.width = "0%";
  }
}

$("scan").onclick = scanWebsite;

$("scanSource").onclick = () => {
  const html = $("htmlSource").value;

  if (!html.trim()) {
    alert("Paste HTML source first.");
    return;
  }

  extractVideos(html, address.value || location.href);

  $("scanStatus").textContent =
    videoLinks.length + " links extracted from HTML.";
  $("progressBar").style.width = "100%";
};

function renderResults() {
  const list = $("resultsList");
  const filter = $("filter").value;
  const search = $("search").value.toLowerCa