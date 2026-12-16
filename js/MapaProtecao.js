let maplibregl = null;
for (const url of [
    "https://unpkg.com/maplibre-gl@6.22.0/dist/maplibre-gl.mjs",
    "https://cdn.jsdelivr.net/npm/maplibre-gl@6.22.0/dist/maplibre-gl.mjs"
]) {
    try { maplibregl = await import(url); break; } catch (_) { /* Tenta o CDN de contingência. */ }
}

(() => {
    "use strict";

    const root = document.getElementById("mapaNavegacao");
    if (!root) return;
    if (typeof maplibregl?.supported === "function" && !maplibregl.supported()) {
        const status = document.getElementById("statusMapa");
        if (status) status.textContent = "Seu navegador ou dispositivo não oferece suporte gráfico para este mapa. Atualize o navegador ou tente em outro dispositivo.";
        return;
    }
    if (!maplibregl?.Map) {
        const status = document.getElementById("statusMapa");
        if (status) status.textContent = "Não foi possível carregar a biblioteca do mapa. Verifique sua conexão, atualize a página e tente novamente.";
        return;
    }

    const el = id => document.getElementById(id);
    const api = {
        geocode: "https://nominatim.openstreetmap.org/search",
        overpass: ["https://ovp.dresel.systems/api-sa/interpreter", "https://overpass-api.de/api/interpreter"],
        routes: {
            car: ["https://routing.openstreetmap.de/routed-car", "https://router.project-osrm.org"],
            foot: ["https://routing.openstreetmap.de/routed-foot"],
            bike: ["https://routing.openstreetmap.de/routed-bike"]
        }
    };
    const categories = [
        { id: "delegacia", label: "Delegacias", icon: "DE", color: "#963F6D", match: ["delegacia", "police"] },
        { id: "posto_policial", label: "Postos policiais", icon: "PP", color: "#7A3D72", match: ["posto policial", "base policial", "police checkpoint"] },
        { id: "unidade_policial", label: "Outras unidades policiais", icon: "P", color: "#5D527C", match: ["amenity police"] },
        { id: "deam", label: "DEAM / DDM", icon: "D", color: "#C33479", match: ["deam", "ddm", "delegacia da mulher"] },
        { id: "hospital", label: "Hospitais", icon: "H", color: "#A64887", match: ["hospital"] },
        { id: "upa", label: "UPA", icon: "U", color: "#6D5AA8", match: ["upa", "pronto atendimento"] },
        { id: "ubs", label: "UBS e postos", icon: "UB", color: "#397C76", match: ["ubs", "unidade basica", "posto de saude", "health_post"] },
        { id: "saude", label: "Outros centros de saúde", icon: "+", color: "#579184", match: ["clinic", "healthcare"] },
        { id: "cras", label: "CRAS", icon: "C", color: "#7754A3", match: ["cras"] },
        { id: "creas", label: "CREAS", icon: "CR", color: "#634488", match: ["creas"] },
        { id: "social", label: "Assistência social", icon: "A", color: "#8A70B1", match: ["social_facility", "assistencia social"] },
        { id: "centro_mulher", label: "Centros da Mulher", icon: "M", color: "#D04582", match: ["cram", "casa da mulher", "atendimento a mulher", "centro de referencia.*mulher"] },
        { id: "justica", label: "Justiça e direitos", icon: "J", color: "#AE762F", match: ["courthouse", "defensoria", "ministerio publico", "promotoria", "juizado"] }
    ];
    const categoryById = Object.fromEntries(categories.map(category => [category.id, category]));
    const state = {
        searchResults: [], searchCenter: null, places: [], placesPromise: null, placesLoaded: false, searchRadiusUsed: null,
        selected: null, origin: null, manualOrigin: null, gpsLocation: null, selectedFilters: new Set(), cache: new Map(), searchCache: new Map(),
        lastGeocodeAt: 0, searchRequestNo: 0, lastRouteAt: 0, routeQueue: Promise.resolve(), routeToken: 0, requestNo: 0, route: null, routeMode: "car",
        simulationFrame: 0, simulationStart: 0, simulationElapsed: 0, simulationDuration: 45000, simulationSpeed: 0.5,
        gpsWatch: null, gpsMarker: null, gpsStarted: false, lastRerouteAt: 0, view3d: false,
        choosingOriginOnMap: false, destinationMarker: null, popup: null, openAccordion: "servicos"
    };

    const map = new maplibregl.Map({
        container: root, style: "https://tiles.openfreemap.org/styles/liberty",
        center: [-46.6333, -23.5505], zoom: 4, pitch: 0,
        attributionControl: true, cooperativeGestures: true
    });
    window.addEventListener("dashboard:layoutchange", () => requestAnimationFrame(() => map.resize()));
    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), "top-right");
    map.addControl(new maplibregl.ScaleControl({ unit: "metric" }), "bottom-left");
    map.on("error", event => {
        if (event?.error && !root.dataset.mapError) {
            root.dataset.mapError = "true";
            setStatus("O mapa base não carregou. Verifique a conexão e tente atualizar a página.", "erro");
        }
    });
    map.on("load", () => {
        styleMap();
        addDataLayers();
        renderPlaces();
        setStatus("Pesquise um lugar, selecione uma categoria ou use Buscar perto de mim.");
        window.setTimeout(() => map.resize(), 80);
    });

    function setStatus(message, kind = "") {
        const status = el("statusMapa");
        if (!status) return;
        status.textContent = message;
        status.className = `buscaMapaStatus${kind ? ` ${kind}` : ""}`;
    }

    function normalize(value) {
        return String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR").trim();
    }

    function styleMap() {
        for (const layer of map.getStyle().layers || []) {
            try {
                const id = layer.id.toLowerCase();
                if (layer.type === "background") map.setPaintProperty(layer.id, "background-color", "#FBF5F6");
                if (layer.type === "fill" && /(water)/.test(id)) map.setPaintProperty(layer.id, "fill-color", "#C8E4F1");
                if (layer.type === "fill" && /(park|grass|wood|landcover)/.test(id)) map.setPaintProperty(layer.id, "fill-color", "#D9E9D8");
                if (layer.type === "fill" && /(building)/.test(id)) map.setPaintProperty(layer.id, "fill-color", "#E6D4E0");
                if (layer.type === "line" && /(road|street|transportation)/.test(id)) map.setPaintProperty(layer.id, "line-color", "#FDFBFC");
                if (layer.type === "symbol" && layer.layout?.["text-field"]) map.setPaintProperty(layer.id, "text-color", "#573A55");
            } catch (_) { /* Algumas camadas do estilo têm propriedades fixas. */ }
        }
    }

    function addDataLayers() {
        map.addSource("locais", { type: "geojson", data: emptyCollection(), cluster: true, clusterRadius: 38, clusterMaxZoom: 12 });
        map.addLayer({ id: "locais-cluster", type: "circle", source: "locais", filter: ["has", "point_count"], paint: { "circle-color": "#903963", "circle-radius": ["step", ["get", "point_count"], 18, 10, 23, 30, 29], "circle-stroke-width": 3, "circle-stroke-color": "#fff" } });
        map.addLayer({ id: "locais-cluster-label", type: "symbol", source: "locais", filter: ["has", "point_count"], layout: { "text-field": ["get", "point_count_abbreviated"], "text-size": 12 }, paint: { "text-color": "#fff" } });
        map.addLayer({ id: "locais-pins", type: "circle", source: "locais", filter: ["!has", "point_count"], paint: { "circle-radius": 14, "circle-color": ["get", "color"], "circle-stroke-width": 3, "circle-stroke-color": "#fff", "circle-opacity": 1 } });
        map.addLayer({ id: "locais-pin-label", type: "symbol", source: "locais", filter: ["!has", "point_count"], layout: { "text-field": ["get", "icon"], "text-size": 9, "text-font": ["Noto Sans Bold"], "text-allow-overlap": true }, paint: { "text-color": "#fff" } });
        map.addSource("rota", { type: "geojson", data: emptyCollection() });
        map.addLayer({ id: "rota-fundo", type: "line", source: "rota", paint: { "line-color": "#fff", "line-width": 11, "line-opacity": .85, "line-blur": 1 } });
        map.addLayer({ id: "rota-linha", type: "line", source: "rota", paint: { "line-color": "#C62E79", "line-width": 6, "line-opacity": .98 } });
        map.addSource("rota-progresso", { type: "geojson", data: emptyCollection() });
        map.addLayer({ id: "rota-percorrida", type: "line", source: "rota-progresso", paint: { "line-color": "#713A87", "line-width": 7, "line-opacity": .95 } });
        map.addSource("openfreemap-3d", { type: "vector", url: "https://tiles.openfreemap.org/planet" });
        const labelId = map.getStyle().layers.find(layer => layer.type === "symbol" && layer.layout?.["text-field"])?.id;
        map.addLayer({
            id: "predios-3d", source: "openfreemap-3d", "source-layer": "building", type: "fill-extrusion", minzoom: 14,
            layout: { visibility: state.view3d ? "visible" : "none" }, filter: ["!=", ["get", "hide_3d"], true],
            paint: {
                "fill-extrusion-color": ["interpolate", ["linear"], ["to-number", ["get", "render_height"], 0], 0, "#F0DCE8", 30, "#D6A8C4", 120, "#9B6B9B"],
                "fill-extrusion-height": ["interpolate", ["linear"], ["zoom"], 14, 0, 15.5, ["to-number", ["get", "render_height"], 0]],
                "fill-extrusion-base": ["to-number", ["coalesce", ["get", "render_min_height"], 0]], "fill-extrusion-opacity": .92
            }
        }, labelId);
        map.on("click", "locais-pins", event => {
            const feature = event.features?.[0];
            if (feature) selectPlace(placeFromFeature(feature));
        });
        map.on("click", "locais-cluster", event => {
            const feature = map.queryRenderedFeatures(event.point, { layers: ["locais-cluster"] })[0];
            if (!feature) return;
            map.getSource("locais").getClusterExpansionZoom(feature.properties.cluster_id, (error, zoom) => {
                if (!error) map.easeTo({ center: feature.geometry.coordinates, zoom });
            });
        });
        map.on("mouseenter", "locais-pins", () => { map.getCanvas().style.cursor = "pointer"; });
        map.on("mouseleave", "locais-pins", () => { map.getCanvas().style.cursor = ""; });
        map.on("click", event => {
            if (!state.choosingOriginOnMap || map.queryRenderedFeatures(event.point, { layers: ["locais-pins", "locais-cluster"] }).length) return;
            state.origin = { lat: event.lngLat.lat, lon: event.lngLat.lng, label: "ponto escolhido no mapa", isUser: true };
            state.manualOrigin = state.origin;
            state.searchCenter = state.manualOrigin; state.placesLoaded = false; state.places = [];
            showUserMarker(state.origin);
            state.choosingOriginOnMap = false; el("definirOrigemMapa").classList.remove("ativo");
            renderPlaces();
            startPlaceSearch(state.origin);
        });
        map.on("dragend", () => { el("buscarAreaMapa").hidden = false; });
    }

    function emptyCollection() { return { type: "FeatureCollection", features: [] }; }

    function placeFeature(place) {
        return { type: "Feature", id: place.id, geometry: { type: "Point", coordinates: [place.lon, place.lat] }, properties: { id: place.id, name: place.name, category: place.category, label: place.categoryLabel, color: categoryById[place.category]?.color || "#903963", icon: categoryById[place.category]?.icon || "?" } };
    }

    function placeFromFeature(feature) {
        return state.places.find(place => place.id === String(feature.properties.id)) || null;
    }

    function searchReference() {
        if (state.manualOrigin) return state.manualOrigin;
        if (state.gpsLocation) return state.gpsLocation;
        if (state.searchCenter) return state.searchCenter;
        const center = map.getCenter();
        return { lat: center.lat, lon: center.lng, label: "área visível do mapa" };
    }

    function haversine(a, b) {
        const rad = degrees => degrees * Math.PI / 180;
        const dLat = rad(b.lat - a.lat), dLon = rad(b.lon - a.lon);
        const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
        return 6371000 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
    }

    function distanceText(meters) {
        return meters < 1000 ? `${Math.round(meters)} m` : `${(meters / 1000).toFixed(1).replace(".", ",")} km`;
    }

    function renderFilters() {
        const box = el("filtrosMapa");
        box.replaceChildren();
        for (const category of categories) {
            const label = document.createElement("label");
            label.className = "filtroElas";
            label.style.setProperty("--cor-filtro", category.color);
            const input = document.createElement("input");
            input.type = "checkbox"; input.value = category.id; input.checked = state.selectedFilters.has(category.id);
            const icon = document.createElement("span"); icon.className = "iconeFiltroElas"; icon.textContent = category.icon;
            const text = document.createElement("span"); text.textContent = category.label;
            label.append(input, icon, text); box.append(label);
            input.addEventListener("change", () => {
                input.checked ? state.selectedFilters.add(category.id) : state.selectedFilters.delete(category.id);
                renderPlaces();
                ensurePlacesForCurrentArea();
            });
        }
    }

    function setAccordionOpen(id, toggle = true) {
        const nextOpen = toggle && state.openAccordion === id ? null : id;
        state.openAccordion = nextOpen;
        document.querySelectorAll("[data-acordeao]").forEach(section => {
            const sectionId = section.dataset.acordeao;
            const expanded = sectionId === nextOpen;
            const button = section.querySelector("[data-acordeao-toggle]");
            const content = section.querySelector(".conteudoAcordeao");
            section.classList.toggle("aberto", expanded);
            button.setAttribute("aria-expanded", String(expanded));
            content.hidden = !expanded;
        });
    }

    function renderPlaces() {
        const filtered = state.places.filter(place => state.selectedFilters.has(place.category));
        const geojson = emptyCollection();
        geojson.features = filtered.map(placeFeature);
        if (map.getSource("locais")) map.getSource("locais").setData(geojson);
        el("contagemLocais").textContent = String(filtered.length);
        el("contagemFiltrosAtivos").textContent = `${state.selectedFilters.size} ${state.selectedFilters.size === 1 ? "filtro" : "filtros"}`;
        el("contagemSelecionado").textContent = state.selected ? "1 local" : "0 locais";
        if (state.placesLoaded) {
            const summary = state.selectedFilters.size
                ? `${filtered.length} local(is) visível(is) para as categorias selecionadas; ${state.places.length} encontrado(s) na área.`
                : `${state.places.length} local(is) encontrado(s) na área. Selecione categorias para exibir marcadores.`;
            const requestedRadius = Number(el("raioBusca").value);
            const partialNotice = state.searchRadiusUsed && state.searchRadiusUsed < requestedRadius
                ? ` A consulta completa demorou; estes resultados cobrem os primeiros ${state.searchRadiusUsed / 1000} km.`
                : "";
            setStatus(`${summary}${partialNotice}`, "sucesso");
        }
        const list = el("listaEstabelecimentos"); list.replaceChildren();
        if (!filtered.length) {
            const empty = document.createElement("p"); empty.className = "listaVazia";
            empty.textContent = state.places.length ? "Nenhum local nesta combinação de filtros." : "Nenhum serviço mapeado nesta área. Isso não confirma que não existam unidades na cidade.";
            list.append(empty); return;
        }
        for (const place of filtered) {
            const card = document.createElement("button"); card.type = "button"; card.className = `itemLocal${state.selected?.id === place.id ? " selecionado" : ""}`;
            card.style.setProperty("--cor-item", categoryById[place.category]?.color || "#903963");
            const name = document.createElement("strong"); name.textContent = place.name;
            const type = document.createElement("span"); type.textContent = place.categoryLabel;
            const address = place.address ? document.createElement("small") : null;
            if (address) { address.className = "itemLocalEndereco"; address.textContent = place.address; }
            const optionalInfo = [place.phone && `Telefone: ${place.phone}`, place.hours && `Horário: ${place.hours}`].filter(Boolean);
            const distance = document.createElement("small"); distance.textContent = place.distance ? `${distanceText(place.distance)} em linha reta` : "Distância aproximada indisponível";
            card.append(name, type);
            if (address) card.append(address);
            optionalInfo.forEach(value => { const detail = document.createElement("small"); detail.className = "itemLocalDetalhe"; detail.textContent = value; card.append(detail); });
            card.append(distance); card.addEventListener("click", () => selectPlace(place)); list.append(card);
        }
    }

    function classify(tags) {
        const name = normalize([tags.name, tags["name:pt"], tags.operator].filter(Boolean).join(" "));
        const has = word => name.includes(word);
        if (tags.social_facility === "shelter" || tags.social_facility === "group_home" || tags["social_facility:for"] === "women" || /\b(abrigo|casa abrigo|acolhimento|shelter)\b/.test(name)) return null;
        if (/\b(deam|ddm|delegacia da mulher|delegacia especializada.*mulher)\b/.test(name)) return ["deam", "Delegacia Especializada à Mulher (confirmar unidade)"];
        if (["checkpoint", "community_police", "traffic_police", "patrol"].includes(normalize(tags.police)) || /\b(ppm|posto policial|posto da pm|posto de policiamento|base policial|base da pm|base comunitaria da policia|base comunitaria de seguranca)\b/.test(name)) return ["posto_policial", "Posto policial (identificado pelos dados OSM)"];
        if (/\b(delegacia|distrito policial|police station)\b/.test(name)) return ["delegacia", "Delegacia (identificada pelo nome OSM)"];
        if (tags.amenity === "police" || tags.police) return ["unidade_policial", "Unidade policial (subtipo não informado no OSM)"];
        if (/\b(upa|pronto atendimento)\b/.test(name) || tags.healthcare === "urgent_care") return ["upa", "UPA / pronto atendimento"];
        if (/\b(ubs|unidade basica|posto de saude)\b/.test(name) || tags.amenity === "health_post") return ["ubs", "UBS / posto de saúde"];
        if (tags.amenity === "hospital" || tags.healthcare === "hospital" || has("hospital")) return ["hospital", "Hospital"];
        if (tags.amenity === "clinic" || tags.amenity === "doctors" || ["clinic", "doctor", "health_post"].includes(tags.healthcare)) return ["saude", "Centro de saúde"];
        if (has("cras")) return ["cras", "CRAS (identificado pelo nome)"];
        if (has("creas")) return ["creas", "CREAS (identificado pelo nome)"];
        if (/\b(cram|casa da mulher|atendimento a mulher|centro de referencia.*mulher)\b/.test(name)) return ["centro_mulher", "Atendimento à mulher (identificado pelo nome)"];
        if (tags.amenity === "social_facility" || has("assistencia social")) return ["social", "Assistência social"];
        if (tags.amenity === "courthouse" || /defensoria|ministerio publico|promotoria|juizado/.test(name)) return ["justica", "Justiça e direitos"];
        if (/\bcasa da mulher brasileira\b/.test(name)) return ["centro_mulher", "Casa da Mulher Brasileira (identificada pelo nome)"];
        return null;
    }

    function overpassQuery(point, radius) {
        const usesArea = point.boundary && Number.isFinite(point.osmId);
        const offset = point.osmType === "way" ? 2400000000 : 3600000000;
        const area = usesArea ? `area(${point.osmId + offset})->.regiao;` : "";
        const scope = usesArea ? "(area.regiao)" : `(around:${radius},${point.lat},${point.lon})`;
        const clauses = [
            `nwr${scope}[amenity~"^(police|hospital|clinic|doctors|health_post|social_facility|courthouse)$"];`,
            `nwr${scope}[healthcare~"^(hospital|clinic|doctor|health_post|urgent_care|centre)$"];`,
            `nwr${scope}[police];`
        ];
        return `[out:json][timeout:18];${area}(${clauses.join("")});out center tags;`;
    }

    function convertPlaces(elements, point) {
        const result = new Map();
        for (const element of elements) {
            const tags = element.tags || {};
            const classification = classify(tags);
            const lat = Number(element.lat ?? element.center?.lat), lon = Number(element.lon ?? element.center?.lon);
            if (!classification || !Number.isFinite(lat) || !Number.isFinite(lon)) continue;
            const distance = haversine(point, { lat, lon });
            if (!point.boundary && distance > Number(el("raioBusca").value)) continue;
            const id = `${element.type}/${element.id}`;
            const address = [tags["addr:street"], tags["addr:housenumber"], tags["addr:suburb"], tags["addr:city"]].filter(Boolean).join(", ");
            result.set(id, { id, lat, lon, distance, name: tags.name || tags["name:pt"] || "Estabelecimento sem nome informado", category: classification[0], categoryLabel: classification[1], address, phone: tags.phone || tags["contact:phone"] || "", hours: tags.opening_hours || "", operator: tags.operator || "", website: tags.website || tags["contact:website"] || "", source: "OpenStreetMap" });
        }
        const unique = [];
        [...result.values()].sort((a, b) => a.distance - b.distance).forEach(place => {
            const key = normalize(place.name);
            const duplicate = unique.some(existing => key.length > 3 && normalize(existing.name) === key && haversine(place, existing) < 45);
            if (!duplicate) unique.push(place);
        });
        return unique;
    }

    async function findPlaces(point) {
        state.searchCenter = point;
        state.placesLoaded = false;
        state.searchRadiusUsed = null;
        state.requestNo += 1;
        const request = state.requestNo;
        const radius = Number(el("raioBusca").value);
        el("raioBusca").disabled = Boolean(point.boundary);
        if (point.isUser) showUserMarker(point);
        map.flyTo({ center: [point.lon, point.lat], zoom: point.boundary ? 12 : radius > 20000 ? 12 : 13, pitch: state.view3d ? 56 : 0, essential: true });
        setStatus("Buscando locais da região…");
        const cacheKey = point.boundary ? `area:${point.osmType}:${point.osmId}` : `${point.lat.toFixed(3)}:${point.lon.toFixed(3)}:${radius}`;
        try {
            const cached = state.cache.get(cacheKey);
            let elements = Array.isArray(cached) ? cached : cached?.elements;
            let radiusUsed = Array.isArray(cached) ? radius : cached?.radiusUsed;
            if (!elements) {
                let data = null, lastError = null;
                const searchRadii = point.boundary || radius <= 8000 ? [radius] : [...new Set([radius, 8000])];
                for (const searchRadius of searchRadii) {
                    for (const endpoint of api.overpass) {
                        try {
                            const endpointTimeout = endpoint.includes("overpass-api.de") ? 6000 : 21000;
                            const response = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8", Accept: "application/json" }, body: new URLSearchParams({ data: overpassQuery(point, searchRadius) }), signal: AbortSignal.timeout(endpointTimeout) });
                            if (!response.ok) throw new Error(`Overpass respondeu HTTP ${response.status}`);
                            const result = await response.json();
                            if (result.remark) throw new Error(result.remark);
                            data = result;
                            radiusUsed = searchRadius;
                            break;
                        } catch (error) {
                            lastError = error;
                            console.warn(`Consulta Overpass em ${searchRadius / 1000} km falhou; tentando contingência.`, endpoint, error);
                        }
                    }
                    if (data) break;
                }
                if (!data) throw lastError || new Error("Nenhuma instância Overpass respondeu");
                elements = data.elements || [];
                state.cache.set(cacheKey, { elements, radiusUsed });
            }
            if (request !== state.requestNo) return;
            state.searchRadiusUsed = radiusUsed || radius;
            state.places = convertPlaces(elements, point);
            state.placesLoaded = true;
            renderPlaces();
        } catch (error) {
            if (request !== state.requestNo) return;
            console.error("Falha ao buscar estabelecimentos no Overpass:", error);
            state.places = []; renderPlaces();
            setStatus(`A busca falhou: ${error.message || "serviço temporariamente indisponível"}. Não foi possível verificar os serviços nesta área.`, "erro");
        }
    }

    function startPlaceSearch(point) {
        state.placesPromise = null;
        const request = findPlaces(point);
        state.placesPromise = request;
        request.finally(() => { if (state.placesPromise === request) state.placesPromise = null; });
        return request;
    }

    function ensurePlacesForCurrentArea() {
        if (!state.selectedFilters.size || state.placesLoaded) return Promise.resolve();
        if (state.placesPromise) return state.placesPromise;
        return startPlaceSearch(searchReference());
    }

    function showUserMarker(point) {
        if (!state.gpsMarker) {
            const node = document.createElement("div"); node.className = "pontoOrigemMapa";
            state.gpsMarker = new maplibregl.Marker({ element: node }).setLngLat([point.lon, point.lat]).addTo(map);
        } else state.gpsMarker.setLngLat([point.lon, point.lat]);
    }

    function selectPlace(place, { openPopup = true } = {}) {
        if (!place) return;
        state.selected = place;
        if (!state.destinationMarker) {
            const marker = document.createElement("div"); marker.className = "marcadorDestinoSelecionado"; marker.setAttribute("aria-label", "Destino selecionado");
            state.destinationMarker = new maplibregl.Marker({ element: marker, anchor: "bottom" }).setLngLat([place.lon, place.lat]).addTo(map);
        } else state.destinationMarker.setLngLat([place.lon, place.lat]);
        const detail = el("detalheDestino"); detail.replaceChildren(); detail.hidden = false;
        const eyebrow = document.createElement("span"); eyebrow.className = "detalheEyebrow"; eyebrow.textContent = place.categoryLabel;
        const title = document.createElement("h3"); title.textContent = place.name;
        detail.append(eyebrow, title);
        [place.address, place.distance ? `${distanceText(place.distance)} em linha reta` : "", place.phone ? `Telefone: ${place.phone}` : "", place.operator ? `Operador: ${place.operator}` : "", place.hours ? `Horário informado: ${place.hours}` : "", `Fonte: ${place.source}`].filter(Boolean).forEach(value => { const p = document.createElement("p"); p.textContent = value; detail.append(p); });
        const row = document.createElement("div"); row.className = "acoesDestino";
        const mode = document.createElement("select"); mode.setAttribute("aria-label", "Meio de deslocamento");
        [["car", "Carro"], ["foot", "A pé"], ["bike", "Bicicleta"]].forEach(([value, label]) => { const option = document.createElement("option"); option.value = value; option.textContent = label; mode.append(option); });
        mode.value = state.routeMode; mode.addEventListener("change", () => state.routeMode = mode.value);
        const route = document.createElement("button"); route.type = "button"; route.className = "acaoPrimariaMapa"; route.innerHTML = '<i class="fa-solid fa-route"></i> Traçar rota';
        route.addEventListener("click", () => state.origin ? calculateRoute(place, mode.value) : requestRouteFromCurrentLocation(place, mode.value));
        const google = document.createElement("a"); google.href = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${place.lat},${place.lon}`)}`; google.target = "_blank"; google.rel = "noopener noreferrer"; google.textContent = "Google Maps";
        row.append(mode, route, google); el("acoesRota").replaceChildren(row);
        el("statusRotaAcordeao").textContent = "Destino selecionado";
        renderPlaces();
        setAccordionOpen("selecionado", false);
        map.flyTo({ center: [place.lon, place.lat], zoom: Math.max(map.getZoom(), 15), pitch: state.view3d ? 58 : 0, duration: 850 });
        state.popup?.remove();
        state.popup = null;
        if (openPopup) state.popup = new maplibregl.Popup({ closeButton: true, offset: 24, className: "popupMapaElas" }).setLngLat([place.lon, place.lat]).setDOMContent(popupNode(place)).addTo(map);
    }

    function popupNode(place) {
        const content = document.createElement("div");
        const heading = document.createElement("strong"); heading.textContent = place.name;
        const kind = document.createElement("p"); kind.textContent = place.categoryLabel;
        const button = document.createElement("button"); button.type = "button"; button.textContent = "Ver detalhes e rota";
        button.addEventListener("click", event => {
            event.preventDefault();
            event.stopPropagation();
            selectPlace(place, { openPopup: false });
            if (state.origin) calculateRoute(place, state.routeMode);
            else requestRouteFromCurrentLocation(place, state.routeMode);
        });
        content.append(heading, kind, button); return content;
    }

    async function calculateRoute(place, mode, from = state.origin) {
        if (!from) { setStatus("Antes da rota, toque em Buscar perto de mim ou marque o início no mapa.", "erro"); return; }
        stopSimulation();
        const routeToken = ++state.routeToken;
        state.routeMode = mode; state.selected = place; state.route = null; state.simulationElapsed = 0;
        el("painelPercurso").hidden = false; setStatus(`Calculando rota ${mode === "foot" ? "a pé" : mode === "bike" ? "de bicicleta" : "de carro"}…`);
        const urls = (api.routes[mode] || api.routes.car).map(server =>
            `${server}/route/v1/driving/${from.lon},${from.lat};${place.lon},${place.lat}?overview=full&geometries=geojson`
        );
        try {
            const request = state.routeQueue.then(async () => {
                const wait = Math.max(0, 1100 - (Date.now() - state.lastRouteAt));
                if (wait) await new Promise(resolve => setTimeout(resolve, wait));
                state.lastRouteAt = Date.now();
                let lastError;
                for (const url of urls) {
                    try {
                        const response = await fetch(url, { signal: AbortSignal.timeout(25000) });
                        if (!response.ok) throw new Error(`Roteador respondeu HTTP ${response.status}`);
                        const data = await response.json();
                        if (data.code && data.code !== "Ok") throw new Error(data.message || `Roteador: ${data.code}`);
                        return data;
                    } catch (error) {
                        lastError = error;
                        console.warn("Servidor de rota indisponível; tentando a próxima opção.", error);
                    }
                }
                throw lastError || new Error("Nenhum servidor de rota disponível");
            });
            state.routeQueue = request.catch(() => {});
            const data = await request, route = data.routes?.[0];
            if (!route?.geometry?.coordinates?.length) throw new Error("Rota ausente");
            if (routeToken !== state.routeToken) return;
            const coords = route.geometry.coordinates;
            const segmentLengths = []; let geometryDistance = 0;
            for (let i = 1; i < coords.length; i++) { const length = haversine({ lon: coords[i - 1][0], lat: coords[i - 1][1] }, { lon: coords[i][0], lat: coords[i][1] }); segmentLengths.push(length); geometryDistance += length; }
            state.route = { ...route, place, mode, coords, segmentLengths, geometryDistance };
            map.getSource("rota").setData({ type: "Feature", properties: {}, geometry: route.geometry });
            map.getSource("rota-progresso").setData(emptyCollection());
            map.fitBounds([[from.lon, from.lat], [place.lon, place.lat]], { padding: { top: 90, bottom: 170, left: 60, right: 60 }, maxZoom: 16, duration: 900 });
            el("resumoDistancia").textContent = `${(route.distance / 1000).toFixed(1).replace(".", ",")} km`;
            el("resumoDuracao").textContent = formatDuration(route.duration);
            el("resumoProgresso").textContent = `${from.label || "Origem"} → ${place.name} · rota pelas ruas`;
            el("iniciarSimulacao").hidden = false; el("pausarSimulacao").hidden = true; el("reiniciarSimulacao").hidden = true;
            el("statusRotaAcordeao").textContent = "Rota pronta";
            setAccordionOpen("rota", false);
            setStatus("Rota pronta. Você pode simular o percurso ou iniciar a navegação por GPS.", "sucesso");
        } catch (error) {
            console.error("Falha ao calcular a rota:", error);
            if (routeToken === state.routeToken) {
                el("painelPercurso").hidden = true;
                setStatus("Os serviços de rota estão indisponíveis agora. Tente novamente ou abra o destino no Google Maps.", "erro");
            }
        }
    }

    function formatDuration(seconds) {
        const mins = Math.max(1, Math.round(seconds / 60));
        return mins < 60 ? `${mins} min` : `${Math.floor(mins / 60)} h ${mins % 60} min`;
    }

    function requestRouteFromCurrentLocation(place, mode) {
        if (!navigator.geolocation) { setStatus("GPS indisponível. Marque o início no mapa para traçar a rota.", "erro"); return; }
        setStatus("Autorize a localização para traçar a rota. Se preferir, marque o início no mapa.");
        navigator.geolocation.getCurrentPosition(position => {
            const point = { lat: position.coords.latitude, lon: position.coords.longitude, label: "sua localização", isUser: true };
            state.origin = point; showUserMarker(point); calculateRoute(place, mode, point);
        }, error => {
            const reason = error.code === 1 ? "Permissão de localização negada." : "Não foi possível obter sua localização.";
            setStatus(`${reason} Use “Marcar início no mapa” para escolher outra origem.`, "erro");
        }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 10000 });
    }
    function routePosition(progress) {
        const coords = state.route.coords, lengths = state.route.segmentLengths, total = state.route.geometryDistance;
        let target = total * progress;
        for (let i = 0; i < lengths.length; i++) {
            if (target <= lengths[i]) {
                const t = lengths[i] ? target / lengths[i] : 0;
                const a = coords[i], b = coords[i + 1];
                const bearing = Math.atan2(Math.sin((b[0] - a[0]) * Math.PI / 180) * Math.cos(b[1] * Math.PI / 180), Math.cos(a[1] * Math.PI / 180) * Math.sin(b[1] * Math.PI / 180) - Math.sin(a[1] * Math.PI / 180) * Math.cos(b[1] * Math.PI / 180) * Math.cos((b[0] - a[0]) * Math.PI / 180)) * 180 / Math.PI;
                const completed = coords.slice(0, i + 1); completed.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
                return { coordinate: completed[completed.length - 1], bearing, traveled: total * progress, remaining: total * (1 - progress), completed };
            }
            target -= lengths[i];
        }
        return { coordinate: coords.at(-1), bearing: map.getBearing(), traveled: total, remaining: 0, completed: coords };
    }

    function animateRoute(now) {
        if (!state.route) return;
        const progress = Math.min(1, (state.simulationElapsed + (now - state.simulationStart) * state.simulationSpeed) / state.simulationDuration);
        const position = routePosition(progress);
        moveTravelMarker(position.coordinate, position.bearing);
        map.jumpTo({ center: position.coordinate, bearing: position.bearing, pitch: state.view3d ? 62 : 0, zoom: Math.max(map.getZoom(), state.view3d ? 16 : 15) });
        map.getSource("rota-progresso").setData({ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: position.completed } });
        el("resumoProgresso").textContent = `Simulação · ${Math.round(progress * 100)}% · faltam ${distanceText(position.remaining)}`;
        if (progress < 1) state.simulationFrame = requestAnimationFrame(animateRoute);
        else { state.simulationFrame = 0; el("resumoProgresso").textContent = "Simulação concluída · destino alcançado"; el("pausarSimulacao").hidden = true; el("iniciarSimulacao").hidden = false; el("iniciarSimulacao").innerHTML = '<i class="fa-solid fa-play"></i> Simular novamente'; }
    }

    function moveTravelMarker(coordinate, bearing) {
        if (!state.travelMarker) {
            const node = document.createElement("div"); node.className = "marcadorPercurso"; node.innerHTML = '<i class="fa-solid fa-location-arrow"></i>';
            state.travelMarker = new maplibregl.Marker({ element: node, rotationAlignment: "map", pitchAlignment: "map" }).setLngLat(coordinate).addTo(map);
        } else state.travelMarker.setLngLat(coordinate);
        state.travelMarker.setRotation(bearing || 0);
    }

    function stopSimulation(reset = false) {
        if (state.simulationFrame) cancelAnimationFrame(state.simulationFrame);
        state.simulationFrame = 0; state.simulationElapsed = 0;
        if (state.travelMarker) { state.travelMarker.remove(); state.travelMarker = null; }
        map.getSource("rota-progresso")?.setData(emptyCollection());
        el("pausarSimulacao").hidden = true; el("reiniciarSimulacao").hidden = true;
        if (reset && state.route) map.fitBounds(state.route.geometry.coordinates.reduce((bounds, coordinate) => bounds.extend(coordinate), new maplibregl.LngLatBounds()), { padding: 70, duration: 600 });
    }

    function beginGpsNavigation() {
        if (!navigator.geolocation) { setStatus("Este dispositivo não oferece GPS pelo navegador.", "erro"); return; }
        if (!state.selected) { setStatus("Selecione um destino antes de iniciar a navegação.", "erro"); return; }
        stopSimulation(); state.gpsStarted = false;
        setStatus("Aguardando localização GPS… Mantenha esta página aberta.");
        state.gpsWatch = navigator.geolocation.watchPosition(async position => {
            const current = { lat: position.coords.latitude, lon: position.coords.longitude, label: "posição GPS", isUser: true };
            showUserMarker(current); map.easeTo({ center: [current.lon, current.lat], zoom: Math.max(map.getZoom(), 16), pitch: state.view3d ? 60 : 35, duration: 450 });
            if (!state.gpsStarted) {
                state.gpsStarted = true; state.origin = current;
                await calculateRoute(state.selected, state.routeMode, current);
                el("navegarGps").hidden = true; el("pararGps").hidden = false;
                return;
            }
            if (!state.route) return;
            const nearest = Math.min(...state.route.coords.map(coord => haversine(current, { lon: coord[0], lat: coord[1] })));
            const now = Date.now();
            if (nearest > Math.max(100, position.coords.accuracy || 0) && now - state.lastRerouteAt > 15000) {
                state.lastRerouteAt = now; state.origin = current;
                setStatus("Você saiu do trajeto. Recalculando rota…");
                await calculateRoute(state.selected, state.routeMode, current);
            } else setStatus(`Navegação GPS ativa · precisão aproximada de ${Math.round(position.coords.accuracy || 0)} m.`, "sucesso");
        }, error => {
            const message = error.code === 1 ? "Permissão de GPS negada. Autorize a localização no navegador para navegar." : error.code === 3 ? "O GPS demorou para responder. Tente novamente em uma área aberta." : "GPS indisponível. Verifique o sinal e tente novamente.";
            setStatus(message, "erro"); stopGpsNavigation();
        }, { enableHighAccuracy: true, timeout: 20000, maximumAge: 3000 });
    }

    function stopGpsNavigation() {
        if (state.gpsWatch !== null) navigator.geolocation.clearWatch(state.gpsWatch);
        state.gpsWatch = null; state.gpsStarted = false; el("navegarGps").hidden = false; el("pararGps").hidden = true;
        if (state.gpsMarker) { state.gpsMarker.remove(); state.gpsMarker = null; }
    }

    function setMapMode(mode) {
        state.view3d = mode === "3d";
        map.easeTo({ pitch: state.view3d ? 58 : 0, bearing: state.view3d ? -18 : 0, zoom: Math.max(map.getZoom(), state.view3d ? 15 : 4), duration: 900 });
        if (map.loaded() && map.getLayer("predios-3d")) map.setLayoutProperty("predios-3d", "visibility", state.view3d ? "visible" : "none");
        document.querySelectorAll("[data-modo-mapa]").forEach(button => button.classList.toggle("ativo", button.dataset.modoMapa === mode));
    }

    function resultCategory(result) {
        const classification = classify({
            name: result.name || result.display_name || "",
            amenity: result.category === "amenity" ? result.type : "",
            healthcare: result.category === "healthcare" ? result.type : "",
            police: result.category === "police" ? result.type : ""
        });
        return classification || ["local", result.type ? result.type.replaceAll("_", " ") : "Local pesquisado"];
    }

    function renderSearchResults(results) {
        const box = el("resultadosBuscaLugar");
        box.replaceChildren();
        if (!results.length) {
            const empty = document.createElement("p"); empty.className = "listaVazia";
            empty.textContent = "Nenhum resultado encontrado. Tente outro nome, endereço ou inclua a cidade.";
            box.append(empty); box.hidden = false; return;
        }
        results.forEach((result, index) => {
            const button = document.createElement("button"); button.type = "button"; button.dataset.resultIndex = String(index);
            const name = document.createElement("strong"); name.textContent = result.name || result.display_name.split(",")[0];
            const address = document.createElement("span"); address.textContent = result.display_name;
            button.append(name, address); box.append(button);
        });
        box.hidden = false;
    }

    async function searchLocations(rawQuery) {
        const query = rawQuery.trim();
        if (query.length < 3) { setStatus("Digite pelo menos três caracteres para pesquisar um lugar.", "erro"); return; }
        const requestNo = ++state.searchRequestNo;
        el("resultadosBuscaLugar").hidden = true;
        setStatus("Pesquisando lugares e endereços…");
        try {
            let results = state.searchCache.get(normalize(query));
            if (!results) {
                const wait = Math.max(0, 1100 - (Date.now() - state.lastGeocodeAt));
                if (wait) await new Promise(resolve => setTimeout(resolve, wait));
                const params = new URLSearchParams({ q: `${query}, Brasil`, countrycodes: "br", format: "jsonv2", addressdetails: "1", limit: "6", "accept-language": "pt-BR" });
                state.lastGeocodeAt = Date.now();
                const response = await fetch(`${api.geocode}?${params}`, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(20000) });
                if (!response.ok) throw new Error(`Pesquisa indisponível (${response.status})`);
                results = await response.json();
                state.searchCache.set(normalize(query), results);
            }
            if (requestNo !== state.searchRequestNo) return;
            state.searchResults = results;
            renderSearchResults(results);
            setStatus(results.length ? `${results.length} resultado(s). Escolha o local correto na lista.` : "Nenhum local encontrado para essa pesquisa.", results.length ? "sucesso" : "erro");
        } catch (error) {
            if (requestNo !== state.searchRequestNo) return;
            console.error("Falha ao pesquisar estabelecimento no Nominatim:", error);
            renderSearchResults([]);
            setStatus(`A pesquisa falhou: ${error.message || "serviço temporariamente indisponível"}. Verifique a conexão e tente novamente.`, "erro");
        }
    }

    function chooseSearchResult(result) {
        el("resultadosBuscaLugar").hidden = true;
        const [category, categoryLabel] = resultCategory(result);
        const point = { lat: Number(result.lat), lon: Number(result.lon) };
        if (!Number.isFinite(point.lat) || !Number.isFinite(point.lon)) { setStatus("Este resultado não tem coordenadas válidas.", "erro"); return; }
        const place = {
            id: `${result.osm_type || "search"}/${result.osm_id || normalize(result.display_name)}`,
            ...point,
            name: result.name || result.display_name.split(",")[0],
            address: result.display_name,
            category, categoryLabel, source: "OpenStreetMap / Nominatim",
            distance: state.origin ? haversine(state.origin, point) : null,
            phone: "", operator: "", hours: ""
        };
        state.searchCenter = { ...point, label: place.name };
        state.placesLoaded = false; state.placesPromise = null;
        map.flyTo({ center: [point.lon, point.lat], zoom: 16, pitch: state.view3d ? 58 : 0, duration: 850 });
        selectPlace(place);
        if (state.selectedFilters.size) ensurePlacesForCurrentArea();
    }

    function bindEvents() {
        renderFilters();
        document.querySelectorAll("[data-acordeao-toggle]").forEach(button => {
            button.addEventListener("click", () => setAccordionOpen(button.dataset.acordeaoToggle));
        });
        setAccordionOpen("servicos", false);
        el("buscaLocal").addEventListener("input", () => {
            state.searchRequestNo += 1;
            el("resultadosBuscaLugar").hidden = true;
        });
        el("formBuscaLugar").addEventListener("submit", event => {
            event.preventDefault();
            searchLocations(el("buscaLocal").value);
        });
        el("resultadosBuscaLugar").addEventListener("click", event => {
            const button = event.target.closest("[data-result-index]");
            if (button) chooseSearchResult(state.searchResults[Number(button.dataset.resultIndex)]);
        });
        el("usarLocalizacao").addEventListener("click", () => {
            if (!navigator.geolocation) return setStatus("Seu navegador não oferece geolocalização. Marque o início no mapa.", "erro");
            setStatus("Aguardando permissão de localização…");
            navigator.geolocation.getCurrentPosition(position => {
                const point = { lat: position.coords.latitude, lon: position.coords.longitude, label: "sua localização", isUser: true };
                state.gpsLocation = point;
                if (!state.manualOrigin) state.origin = point;
                const reference = searchReference();
                state.searchCenter = reference; state.placesLoaded = false; state.places = [];
                if (!state.manualOrigin) showUserMarker(point);
                renderPlaces(); startPlaceSearch(reference);
            }, error => setStatus(error.code === 1 ? "Permissão negada. Você pode pesquisar um lugar." : "Não foi possível obter sua localização. Tente novamente.", "erro"), { enableHighAccuracy: false, timeout: 15000, maximumAge: 60000 });
        });
        el("definirOrigemMapa").addEventListener("click", event => {
            state.choosingOriginOnMap = !state.choosingOriginOnMap;
            event.currentTarget.classList.toggle("ativo", state.choosingOriginOnMap);
            setStatus(state.choosingOriginOnMap ? "Toque no mapa para definir o início do percurso." : "Seleção de origem cancelada.");
        });
        el("raioBusca").addEventListener("change", () => {
            state.placesLoaded = false;
            if (state.selectedFilters.size) { state.placesPromise = null; ensurePlacesForCurrentArea(); }
        });
        el("buscarAreaMapa").addEventListener("click", () => {
            const center = map.getCenter(); el("buscarAreaMapa").hidden = true;
            state.searchCenter = { lat: center.lat, lon: center.lng, label: "área atual do mapa" }; state.placesLoaded = false;
            if (state.selectedFilters.size) { state.placesPromise = null; ensurePlacesForCurrentArea(); }
            else setStatus("Área atualizada. Selecione uma categoria para buscar locais.");
        });
        el("selecionarTodosFiltros").addEventListener("click", () => { state.selectedFilters = new Set(categories.map(category => category.id)); document.querySelectorAll(".filtroElas input").forEach(input => input.checked = true); renderPlaces(); ensurePlacesForCurrentArea(); });
        el("limparFiltros").addEventListener("click", () => { state.selectedFilters.clear(); document.querySelectorAll(".filtroElas input").forEach(input => input.checked = false); renderPlaces(); });
        document.querySelectorAll("[data-modo-mapa]").forEach(button => button.addEventListener("click", () => setMapMode(button.dataset.modoMapa)));
        el("centralizarMapa").addEventListener("click", () => state.origin ? map.flyTo({ center: [state.origin.lon, state.origin.lat], zoom: 15, duration: 700 }) : map.flyTo({ center: [-46.6333, -23.5505], zoom: 11, duration: 700 }));
        el("orientacaoMapa").addEventListener("click", () => map.easeTo({ bearing: 0, pitch: state.view3d ? 58 : 0, duration: 500 }));
        el("velocidadeSimulacao").addEventListener("change", event => {
            const now = performance.now();
            if (state.simulationFrame) {
                state.simulationElapsed += (now - state.simulationStart) * state.simulationSpeed;
                state.simulationStart = now;
            }
            state.simulationSpeed = Number(event.currentTarget.value) || 0.5;
        });
        el("iniciarSimulacao").addEventListener("click", () => {
            if (!state.route) return;
            if (state.simulationElapsed === 0) state.simulationDuration = Math.max(25000, Math.min(90000, state.route.duration * 1000 / 18));
            state.simulationSpeed = Number(el("velocidadeSimulacao").value) || 0.5;
            state.simulationStart = performance.now(); state.simulationFrame = requestAnimationFrame(animateRoute);
            el("iniciarSimulacao").hidden = true; el("pausarSimulacao").hidden = false; el("reiniciarSimulacao").hidden = false;
            setStatus("Simulando o percurso pela geometria real da rota.", "sucesso");
        });
        el("pausarSimulacao").addEventListener("click", () => { if (state.simulationFrame) { state.simulationElapsed += (performance.now() - state.simulationStart) * state.simulationSpeed; cancelAnimationFrame(state.simulationFrame); state.simulationFrame = 0; el("pausarSimulacao").hidden = true; el("iniciarSimulacao").hidden = false; el("iniciarSimulacao").innerHTML = '<i class="fa-solid fa-play"></i> Continuar'; } });
        el("reiniciarSimulacao").addEventListener("click", () => { stopSimulation(); el("iniciarSimulacao").hidden = false; el("iniciarSimulacao").innerHTML = '<i class="fa-solid fa-play"></i> Simular'; });
        el("pararPercurso").addEventListener("click", () => { stopSimulation(true); stopGpsNavigation(); state.route = null; map.getSource("rota")?.setData(emptyCollection()); el("painelPercurso").hidden = true; setStatus("Percurso encerrado. Continue explorando os locais."); });
        el("navegarGps").addEventListener("click", beginGpsNavigation);
        el("pararGps").addEventListener("click", () => { stopGpsNavigation(); setStatus("Navegação GPS encerrada."); });
        el("raioBusca").disabled = false;
    }

    bindEvents();
})();
