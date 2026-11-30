(() => {
    const button = document.querySelector('.botao-entrar');
    const email = document.querySelector('#emailLoginLocal');
    const password = document.querySelector('#senhaLoginLocal');
    const message = document.querySelector('#mensagemLoginLocal');
    if (!button || !window.EloAuth) return;

    button.type = 'button';
    button.addEventListener('click', () => {
        const profile = window.EloAuth.getProfile();
        if (!profile) {
            message.textContent = 'Ainda não há cadastro neste navegador. Cadastre-se para continuar.';
            return;
        }
        if (email.value.trim().toLowerCase() !== String(profile.email || '').toLowerCase() || password.value !== profile.password) {
            message.textContent = 'E-mail ou senha não conferem com o cadastro local.';
            return;
        }
        window.EloAuth.startSession(profile);
        window.EloAuth.redirectAfterAccess('DashboardAjuda.html');
    });
})();
