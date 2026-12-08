(function () {
    const injectSrc = "https://cdn.botpress.cloud/webchat/v5.0/inject.js";
    const botSrc = "https://files.bpcontent.cloud/2026/12/05/17/20261205171540-P2X2WH41.js";
    const injectMarker = 'script[data-elodelas-botpress="inject"]';
    const botMarker = 'script[data-elodelas-botpress="bot"]';
    const webchatSelector = ".bpWebchat.bpFABWebchat";
    const containerSelector = ".bpContainer.bpFont";
    const insideSelector = `${webchatSelector}, ${containerSelector}, ${webchatSelector} *, ${containerSelector} *`;
    const launcherSelector = ".bpFabContainer, .bpFabWrapper";

    let webchatOpen = false;
    let documentObserver = null;
    let shadowObserver = null;
    let shadowRoot = null;
    let rootPoll = null;

    function getViewport() {
        const viewport = window.visualViewport;
        return {
            width: viewport ? viewport.width : window.innerWidth,
            height: viewport ? viewport.height : window.innerHeight,
        };
    }

    function setImportant(element, property, value) {
        element.style.setProperty(property, value, "important");
    }

    function applySizing() {
        if (!shadowRoot) return;

        const { width: viewportWidth, height: viewportHeight } = getViewport();
        const isMobile = viewportWidth <= 600;
        const sideMargin = isMobile ? 12 : 20;
        const bottomMargin = isMobile ? 16 : 20;
        const maxWidth = Math.max(0, viewportWidth - sideMargin * 2);
        const maxHeight = Math.max(0, viewportHeight - (isMobile ? 32 : 40));
        const width = isMobile ? maxWidth : Math.min(390, maxWidth);
        const height = isMobile ? maxHeight : Math.min(570, maxHeight);

        const webchat = shadowRoot.querySelector(webchatSelector);
        if (webchat) {
            setImportant(webchat, "position", "fixed");
            setImportant(webchat, "width", `${width}px`);
            setImportant(webchat, "height", `${height}px`);
            setImportant(webchat, "max-width", `${maxWidth}px`);
            setImportant(webchat, "max-height", `${maxHeight}px`);
            setImportant(webchat, "top", "auto");
            setImportant(webchat, "left", "auto");
            setImportant(webchat, "right", `${sideMargin}px`);
            setImportant(webchat, "bottom", `${bottomMargin}px`);
            setImportant(webchat, "z-index", "10001");
            setImportant(webchat, "box-sizing", "border-box");
        }

        const container = shadowRoot.querySelector(containerSelector);
        if (container) {
            setImportant(container, "width", "100%");
            setImportant(container, "height", "100%");
            setImportant(container, "max-width", `${maxWidth}px`);
            setImportant(container, "max-height", `${maxHeight}px`);
            setImportant(container, "box-sizing", "border-box");
        }
    }

    function applyToTree(node) {
        if (!(node instanceof Element)) return;
        applySizing();
        if (node.querySelector(webchatSelector) || node.querySelector(containerSelector)) {
            applySizing();
        }
    }

    function observeShadowRoot(root) {
        if (shadowRoot === root) return;

        shadowRoot = root;
        if (documentObserver) {
            documentObserver.disconnect();
            documentObserver = null;
        }
        if (rootPoll) {
            window.clearInterval(rootPoll);
            rootPoll = null;
        }

        applySizing();
        shadowObserver = new MutationObserver((records) => {
            for (const record of records) {
                if (record.type === "attributes") {
                    applySizing();
                } else {
                    record.addedNodes.forEach(applyToTree);
                }
            }
        });
        shadowObserver.observe(shadowRoot, {
            attributes: true,
            attributeFilter: ["class"],
            childList: true,
            subtree: true,
        });

        window.addEventListener("resize", applySizing);
        window.addEventListener("orientationchange", applySizing);
        if (window.visualViewport) {
            window.visualViewport.addEventListener("resize", applySizing);
        }
    }

    function findShadowRoot() {
        const host = document.querySelector("#fab-root");
        if (host && host.shadowRoot) {
            setImportant(host, "z-index", "10001");
            observeShadowRoot(host.shadowRoot);
            return true;
        }
        return false;
    }

    function watchForShadowRoot() {
        if (findShadowRoot()) return;

        documentObserver = new MutationObserver(() => {
            if (findShadowRoot() && documentObserver) {
                documentObserver.disconnect();
                documentObserver = null;
            }
        });
        documentObserver.observe(document.documentElement, { childList: true, subtree: true });

        // The host can be added before Botpress attaches its open Shadow DOM.
        rootPoll = window.setInterval(findShadowRoot, 100);
    }

    function handleOutsideClick(event) {
        if (!webchatOpen || !window.botpress || typeof window.botpress.close !== "function") return;

        const path = typeof event.composedPath === "function" ? event.composedPath() : [event.target];
        const matchesPath = (selector) => path.some((node) =>
            node instanceof Element && node.matches(selector)
        );

        if (!matchesPath(insideSelector) && !matchesPath(launcherSelector)) {
            window.botpress.close();
        }
    }

    if (document.querySelector(injectMarker)) return;

    const injectScript = document.createElement("script");
    injectScript.src = injectSrc;
    injectScript.dataset.elodelasBotpress = "inject";
    injectScript.onload = function () {
        watchForShadowRoot();

        if (window.botpress && typeof window.botpress.on === "function") {
            window.botpress.on("webchat:opened", function () {
                webchatOpen = true;
            });
            window.botpress.on("webchat:closed", function () {
                webchatOpen = false;
            });
        }

        document.addEventListener("pointerdown", handleOutsideClick, true);

        if (document.querySelector(botMarker)) return;

        const botScript = document.createElement("script");
        botScript.src = botSrc;
        botScript.defer = true;
        botScript.dataset.elodelasBotpress = "bot";
        document.body.appendChild(botScript);
    };

    document.head.appendChild(injectScript);
})();
