(() => {
    'use strict';

    const PROFILE_KEY = 'eloDelas_profile_v1';
    const SESSION_KEY = 'eloDelas_access_v1';
    const RETURN_KEY = 'eloDelas_returnTo_v1';
    const PROTECTED_PAGES = new Set([
        'DashboardAjuda.html',
        'DashboardComunidade.html',
        'DashboardOportunidade.html',
        'DashboardProtecao.html',
        'PerfilUsuaria.html'
    ]);

    const readProfile = () => {
        try {
            const profile = JSON.parse(localStorage.getItem(PROFILE_KEY) || 'null');
            return profile && typeof profile === 'object' ? profile : null;
        } catch (error) {
            return null;
        }
    };

    const getProfile = () => readProfile();

    const saveProfile = (data, replace = false) => {
        const existing = replace ? null : readProfile();
        const profile = {
            ...(existing || {}),
            ...data,
            id: data.id || existing?.id || `local-${Date.now()}`,
            updatedAt: new Date().toISOString()
        };
        localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
        return profile;
    };

    const startSession = (profile = readProfile()) => {
        if (!profile?.id) return false;
        sessionStorage.setItem(SESSION_KEY, profile.id);
        return true;
    };

    const hasSession = () => {
        const profile = readProfile();
        return Boolean(profile?.id && sessionStorage.getItem(SESSION_KEY) === profile.id);
    };

    const endSession = () => {
        sessionStorage.removeItem(SESSION_KEY);
        window.location.replace('index.html');
    };

    const safeReturnTarget = (candidate) => {
        if (!candidate) return '';
        try {
            const url = new URL(candidate, window.location.href);
            const page = url.pathname.split('/').pop();
            if (url.origin !== window.location.origin || !PROTECTED_PAGES.has(page)) return '';
            return `${url.pathname}${url.search}${url.hash}`;
        } catch (error) {
            return '';
        }
    };

    const getReturnTarget = () => {
        const fromQuery = safeReturnTarget(new URLSearchParams(window.location.search).get('returnTo'));
        if (fromQuery) return fromQuery;
        return safeReturnTarget(sessionStorage.getItem(RETURN_KEY));
    };

    const redirectAfterAccess = (fallback = 'DashboardAjuda.html') => {
        const target = getReturnTarget() || fallback;
        sessionStorage.removeItem(RETURN_KEY);
        window.location.replace(target);
    };

    const redirectToSignup = (target) => {
        const safeTarget = safeReturnTarget(target);
        if (safeTarget) sessionStorage.setItem(RETURN_KEY, safeTarget);
        const query = safeTarget ? `?returnTo=${encodeURIComponent(safeTarget)}` : '';
        window.location.assign(`PagCadastro.html${query}`);
    };

    const applyProfileToPage = (profile) => {
        if (!profile) return;
        const name = profile.name || 'Usuária';
        const profession = profile.profession === 'Prefiro n\u00e3o informar' ? '' : (profile.profession || '');
        const signedIn = hasSession();

        document.querySelectorAll('[data-auth-guest]').forEach((element) => {
            element.hidden = signedIn;
        });
        document.querySelectorAll('[data-account-nav]').forEach((element) => {
            element.hidden = !signedIn;
            if (!signedIn) return;
            element.setAttribute('aria-label', `Abrir perfil de ${name}`);
            const avatar = element.querySelector('[data-account-avatar]');
            if (avatar) {
                if (profile.profilePhoto) {
                    const image = document.createElement('img');
                    image.src = profile.profilePhoto;
                    image.alt = '';
                    avatar.replaceChildren(image);
                } else {
                    avatar.textContent = name.charAt(0).toUpperCase();
                }
            }
            const accountName = element.querySelector('[data-account-name]');
            if (accountName) accountName.textContent = name.split(/\s+/)[0];
        });

        document.querySelectorAll('.saudacaoUsuario h1, .saudacaoComunidade h1, .saudacaoProtecao h1, .cabecalhoPerfil h1').forEach((heading) => {
            const decoration = heading.querySelector('span');
            const greeting = document.createTextNode(`Olá, ${name}! `);
            if (decoration) heading.replaceChildren(greeting, decoration);
            else heading.textContent = `Olá, ${name}!${heading.textContent.includes('♡') ? ' ♡' : ''}`;
        });

        document.querySelectorAll('.dadosUsuario strong, .dadosUsuarioComunidade strong').forEach((node) => { node.textContent = name; });
        document.querySelectorAll('.dadosUsuario small, .dadosUsuarioComunidade small').forEach((node) => { node.textContent = profession; });
        document.querySelectorAll('.usuario, .usuarioComunidade').forEach((node) => {
            node.setAttribute('aria-label', `Abrir perfil de ${name}`);
        });

        document.querySelectorAll('.avatar, .avatarComunidade').forEach((avatar) => {
            if (profile.profilePhoto) {
                const image = document.createElement('img');
                image.src = profile.profilePhoto;
                image.alt = '';
                avatar.replaceChildren(image);
            } else {
                avatar.textContent = name.charAt(0).toUpperCase();
            }
        });
    };

    const auth = { PROFILE_KEY, SESSION_KEY, getProfile, saveProfile, startSession, hasSession, endSession, safeReturnTarget, getReturnTarget, redirectAfterAccess, redirectToSignup };
    window.EloAuth = auth;

    const currentPage = window.location.pathname.split('/').pop();
    const isProtectedPage = PROTECTED_PAGES.has(currentPage);
    if (isProtectedPage && !hasSession()) {
        redirectToSignup(window.location.href);
        return;
    }

    if (isProtectedPage) document.body.removeAttribute('data-auth-required');
    applyProfileToPage(getProfile());

    document.addEventListener('click', (event) => {
        if (hasSession()) return;
        const button = event.target.closest('[data-protected-href]');
        const link = event.target.closest('a[href]');
        const target = button?.dataset.protectedHref || link?.href;
        if (!target) return;
        const safeTarget = safeReturnTarget(target);
        if (!safeTarget) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        redirectToSignup(safeTarget);
    }, true);
})();
