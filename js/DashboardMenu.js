(() => {
    const mobileHeader = document.querySelector('.mobileDashboardHeader');
    const menuToggle = document.querySelector('.dashboardMenuToggle');
    const backdrop = document.querySelector('.dashboardMenuBackdrop');
    const sidebar = document.querySelector('.barraLateral, .barraLateralComunidade');

    if (!mobileHeader || !menuToggle || !backdrop || !sidebar) return;

    sidebar.inert = window.innerWidth <= 850;

    const setOpen = (open) => {
        sidebar.classList.toggle('dashboardDrawerOpen', open);
        sidebar.inert = !open && window.innerWidth <= 850;
        backdrop.hidden = !open;
        document.body.classList.toggle('dashboardDrawerActive', open);
        menuToggle.setAttribute('aria-expanded', String(open));
        menuToggle.setAttribute('aria-label', open ? 'Fechar navegação' : 'Abrir navegação');
        menuToggle.focus();
    };

    menuToggle.addEventListener('click', () => {
        setOpen(menuToggle.getAttribute('aria-expanded') !== 'true');
    });
    backdrop.addEventListener('click', () => setOpen(false));
    sidebar.addEventListener('click', (event) => {
        if (event.target.closest('a')) setOpen(false);
    });
    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && sidebar.classList.contains('dashboardDrawerOpen')) {
            setOpen(false);
        }
    });
    window.addEventListener('resize', () => {
        const isOpen = sidebar.classList.contains('dashboardDrawerOpen');
        if (window.innerWidth > 850) {
            if (isOpen) {
                sidebar.classList.remove('dashboardDrawerOpen');
                backdrop.hidden = true;
                document.body.classList.remove('dashboardDrawerActive');
                menuToggle.setAttribute('aria-expanded', 'false');
            }
            sidebar.inert = false;
        } else if (!isOpen) {
            sidebar.inert = true;
        }
    });
})();
