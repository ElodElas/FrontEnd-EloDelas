(() => {
    const dashboard = document.querySelector('main.dashboardAjuda, main.dashboardComunidade, main.dashboardOportunidade, main.dashboardProtecao, main.dashboardPerfil');
    if (!dashboard) return;

    const cardSelector = [
        'article',
        '.cardAcesso',
        '.itemVaga',
        '.cursoDestaqueBotao',
        '.cartaoFoto',
        '.cartaoDocumento',
        '.bannerProtecao',
        '.painelMapa'
    ].join(',');

    if (!('IntersectionObserver' in window)) {
        dashboard.querySelectorAll(cardSelector).forEach((card) => card.classList.add('scrollRevealVisible'));
        return;
    }

    const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            entry.target.classList.add('scrollRevealVisible');
            observer.unobserve(entry.target);
        });
    }, { threshold: 0.05, rootMargin: '0px' });

    const observeCards = (root) => {
        const cards = [];
        if (root instanceof Element && root.matches(cardSelector)) cards.push(root);
        if (root.querySelectorAll) cards.push(...root.querySelectorAll(cardSelector));
        cards.forEach((card) => {
            if (card.classList.contains('scrollRevealCard')) return;
            card.classList.add('scrollRevealCard');
            observer.observe(card);
        });
    };

    observeCards(dashboard);
    const mutations = new MutationObserver((records) => {
        records.forEach((record) => record.addedNodes.forEach((node) => {
            if (node instanceof Element) observeCards(node);
        }));
    });
    mutations.observe(dashboard, { childList: true, subtree: true });
})();
