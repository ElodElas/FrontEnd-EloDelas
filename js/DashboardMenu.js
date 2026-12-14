(() => {
    const dashboardProtecao = document.querySelector('main.dashboardProtecao');
    const desktopToggle = document.getElementById('alternarNavegacaoPrincipal');

    if (dashboardProtecao && desktopToggle) {
        const sidebar = document.getElementById('barraNavegacaoPrincipal');
        const navigationLinks = sidebar?.querySelectorAll('.itemNavegacao') ?? [];
        const profileLink = sidebar?.querySelector('.usuario');
        const setCollapsed = (collapsed) => {
            dashboardProtecao.classList.toggle('navegacaoRecolhida', collapsed);
            desktopToggle.setAttribute('aria-expanded', String(!collapsed));
            desktopToggle.setAttribute('aria-label', collapsed ? 'Expandir navegação' : 'Recolher navegação');
            desktopToggle.title = collapsed ? 'Expandir navegação' : 'Recolher navegação';
            window.setTimeout(() => window.dispatchEvent(new Event('dashboard:layoutchange')), 260);
        };

        navigationLinks.forEach((link) => {
            const label = link.querySelector('span')?.textContent?.trim();
            if (label) {
                link.title = label;
                link.setAttribute('aria-label', label);
            }
            link.addEventListener('click', (event) => {
                if (!dashboardProtecao.classList.contains('navegacaoRecolhida')) return;
                event.preventDefault();
                setCollapsed(false);
                window.setTimeout(() => link.focus(), 260);
            });
        });
        if (profileLink) {
            const profileDescription = [...(profileLink.querySelector('.dadosUsuario')?.children ?? [])]
                .map((item) => item.textContent.trim())
                .filter(Boolean)
                .join(' · ');
            const profileLabel = profileDescription ? `Abrir perfil: ${profileDescription}` : 'Abrir meu perfil';
            profileLink.title = profileLabel;
            profileLink.setAttribute('aria-label', profileLabel);
        }

        desktopToggle.addEventListener('click', () => {
            setCollapsed(desktopToggle.getAttribute('aria-expanded') === 'true');
        });
        window.addEventListener('resize', () => {
            if (window.innerWidth <= 850 && dashboardProtecao.classList.contains('navegacaoRecolhida')) {
                setCollapsed(false);
            }
        });
    }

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
