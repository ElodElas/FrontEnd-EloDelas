(function () {
    const pluginSrc = "https://vlibras.gov.br/app/vlibras-plugin.js";
    const pluginMarker = "data-elodelas-vlibras";

    if (
        document.getElementById("vlibras-access-wrapper") ||
        document.querySelector(`script[${pluginMarker}]`) ||
        document.querySelector(`script[src="${pluginSrc}"]`)
    ) {
        return;
    }

    const pluginScript = document.createElement("script");
    pluginScript.src = pluginSrc;
    pluginScript.async = true;
    pluginScript.setAttribute(pluginMarker, "");
    pluginScript.addEventListener("error", function () {
        console.error("Não foi possível carregar o widget oficial do VLibras.");
    });

    document.head.appendChild(pluginScript);
})();
