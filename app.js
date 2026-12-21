(() => {
  "use strict";
  const SOURCES = {
    gpsFull: "https://stops.lt/vilnius/gps_full.txt",
    gps: "https://stops.lt/vilnius/gps.txt",
    vehicleJson: "https://visimarsrutai.lt/gtfs-realtime/vehicle_positions.json",
    vehiclePb: "https://visimarsrutai.lt/gtfs-realtime/vehicle_positions.pb"
  };
  const REFRESH_MS = 20000;
  const map = L.map("map", { zoomControl:false, preferCanvas:true }).setView([54.6872,25.2797], 12);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom:19, attribution:"© OpenStreetMap contributors"
  }).addTo(map);
  const markerLayer = L.layerGroup().addTo(map);
  const markerById = new Map();
  let vehicles = [];
  let activeFilter = "all";
  let searchTerm = "";
  let lastUpdated = 0;
  let loading = false;

  const $ = id => document.getElementById(id);
  const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const num = value => Number.parseFloat(value);
  const scaledCoord = value => {
    const n = num(value);
    if (!Number.isFinite(n)) return NaN;
    return Math.abs(n) > 180 ? n / 1000000 : n;
  };
  function parseGpsFull(text) {
    const lines = text.trim().split(/\r?\n/);
    if (!lines.length) return [];
    const headers = lines.shift().split(",").map(x => x.trim());
    const idx = Object.fromEntries(headers.map((h,i) => [h,i]));
    return lines.map(line => {
      const c = line.split(",");
      const get = key => c[idx[key]] ?? "";
      const category = get("Transportas");
      const lat = scaledCoord(get("Platuma"));
      const lon = scaledCoord(get("Ilguma"));
      if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < 53 || lat > 57 || lon < 20 || lon > 28) return null;
      return {
        id: get("ReisoID") || get("MasinosNumeris") + "-" + get("Marsrutas"),
        route: get("Marsrutas"),
        fleet: get("MasinosNumeris"),
        lat, lon, speed: num(get("Greitis")) || 0,
        bearing: num(get("Azimutas")) || 0,
        destination: get("KryptiesPavadinimas"),
        type: /troleib/i.test(category) ? "trolley" : "bus",
        category, trip: get("ReisoIdGTFS"), delay: get("NuokrypisSekundemis")
      };
    }).filter(Boolean);
  }
  function parseGps(text) {
    return text.trim().split(/\r?\n/).map(line => {
      const c = line.split(",");
      if (c.length < 8) return null;
      // gps.txt: type, route, longitude, latitude, speed, bearing, fleet number, ...
      const lon = scaledCoord(c[2]), lat = scaledCoord(c[3]);
      if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < 53 || lat > 57 || lon < 20 || lon > 28) return null;
      return {id:c[6]+"-"+c[1], route:c[1], fleet:c[6], lon, lat, speed:num(c[4])||0, bearing:num(c[5])||0, type:"bus", destination:"", category:""};
    }).filter(Boolean);
  }
  async function fetchText(url) {
    const response = await fetch(url, {cache:"no-store"});
    if (!response.ok) throw new Error("HTTP " + response.status);
    return response.text();
  }
  async function loadVehicles() {
    if (loading) return;
    loading = true;
    $("sourceStatus").textContent = "Gaunami GPS duomenys";
    $("footerStatus").textContent = "Atnaujinami duomenys";
    try {
      let result;
      try {
        result = parseGpsFull(await fetchText(SOURCES.gpsFull));
        if (!result.length) throw new Error("Tuščias GPS_FULL");
      } catch (primaryError) {
        result = parseGps(await fetchText(SOURCES.gps));
        if (!result.length) throw primaryError;
      }
      vehicles = result;
      lastUpdated = Date.now();
      render();
      const time = new Date(lastUpdated).toLocaleTimeString("lt-LT",{hour:"2-digit",minute:"2-digit",second:"2-digit"});
      $("updatedAt").textContent = time;
      $("sourceStatus").textContent = "GPS duomenys gauti";
      $("footerStatus").textContent = "Duomenys atnaujinti sėkmingai";
    } catch (error) {
      $("sourceStatus").textContent = "Nepavyko gauti GPS";
      $("footerStatus").textContent = "Šaltinis nepasiekiamas arba blokuoja užklausą (CORS)";
      if (!vehicles.length) $("vehicleList").innerHTML = `<div class="empty-state"><strong>Duomenų gauti nepavyko</strong><small>${escapeHtml(error.message)}. Pabandyk vėliau arba patikrink šaltinio prieinamumą.</small></div>`;
    } finally { loading = false; }
  }
  function visibleVehicles() {
    return vehicles.filter(v => {
      const typeMatch = activeFilter === "all" || v.type === activeFilter;
      const text = `${v.route} ${v.fleet} ${v.destination}`.toLowerCase();
      return typeMatch && (!searchTerm || text.includes(searchTerm));
    });
  }
  function markerIcon(v) {
    const cls = v.type === "trolley" ? "trolley" : "";
    const route = escapeHtml(v.route || "•");
    return L.divIcon({className:"vehicle-marker "+cls, html:`<span><b>${route}</b></span>`, iconSize:[26,26], iconAnchor:[13,25], popupAnchor:[0,-23]});
  }
  function renderMarkers(list) {
    const keep = new Set();
    list.forEach(v => {
      const key = String(v.id);
      keep.add(key);
      const popup = `<div><b>${escapeHtml(v.type==="trolley"?"Troleibusas":"Autobusas")} ${escapeHtml(v.fleet)}</b><br>Maršrutas: <b>${escapeHtml(v.route)}</b><br>${v.destination ? "Kryptis: "+escapeHtml(v.destination)+"<br>" : ""}Greitis: ${Math.round(v.speed)} km/h</div>`;
      let marker = markerById.get(key);
      if (!marker) {
        marker = L.marker([v.lat,v.lon], {icon:markerIcon(v)}).bindPopup(popup);
        marker.addTo(markerLayer); markerById.set(key,marker);
      } else {
        marker.setLatLng([v.lat,v.lon]); marker.setIcon(markerIcon(v)); marker.setPopupContent(popup);
      }
    });
    for (const [key,marker] of markerById) if (!keep.has(key)) { markerLayer.removeLayer(marker); markerById.delete(key); }
  }
  function renderList(list) {
    if (!list.length) {
      $("vehicleList").innerHTML = `<div class="empty-state"><strong>Transporto nerasta</strong><small>Pakeisk paieškos žodį arba filtrą.</small></div>`;
      return;
    }
    const sorted = [...list].sort((a,b) => String(a.route).localeCompare(String(b.route),"lt",{numeric:true}) || String(a.fleet).localeCompare(String(b.fleet),"lt",{numeric:true}));
    $("vehicleList").innerHTML = sorted.slice(0,150).map(v => `<div class="vehicle-item" data-id="${escapeHtml(v.id)}"><span class="route-badge ${v.type==="trolley"?"trolley":""}">${escapeHtml(v.route)}</span><span class="vehicle-info"><strong>${escapeHtml(v.type==="trolley"?"Troleibusas":"Autobusas")} ${escapeHtml(v.fleet)}</strong><small>${escapeHtml(v.destination || "Vilnius")}</small></span><span class="vehicle-speed">${Math.round(v.speed)} km/h</span></div>`).join("");
    $("vehicleList").querySelectorAll(".vehicle-item").forEach(el => el.addEventListener("click", () => {
      const v = vehicles.find(x => String(x.id) === el.dataset.id);
      if (v) { map.setView([v.lat,v.lon],16); const marker=markerById.get(String(v.id)); if(marker) marker.openPopup(); }
    }));
  }
  function render() {
    const list = visibleVehicles();
    renderMarkers(list); renderList(list);
    $("vehicleCount").textContent = list.length;
    $("allCount").textContent = vehicles.length;
    $("busCount").textContent = vehicles.filter(v=>v.type==="bus").length;
    $("trolleyCount").textContent = vehicles.filter(v=>v.type==="trolley").length;
  }
  document.querySelectorAll(".filter").forEach(btn => btn.addEventListener("click", () => {
    activeFilter=btn.dataset.filter;
    document.querySelectorAll(".filter").forEach(b=>b.classList.toggle("active",b===btn));
    render();
  }));
  $("searchInput").addEventListener("input", e => { searchTerm=e.target.value.trim().toLowerCase(); render(); });
  $("clearSearch").addEventListener("click", () => { $("searchInput").value=""; searchTerm=""; activeFilter="all"; document.querySelectorAll(".filter").forEach(b=>b.classList.toggle("active",b.dataset.filter==="all")); render(); });
  $("refreshBtn").addEventListener("click",loadVehicles);
  $("locateBtn").addEventListener("click",()=>map.setView([54.6872,25.2797],12));
  $("zoomInBtn").addEventListener("click",()=>map.zoomIn());
  $("zoomOutBtn").addEventListener("click",()=>map.zoomOut());
  loadVehicles();
  window.setInterval(loadVehicles, REFRESH_MS);
})();