(() => {
    const form = document.querySelector('#formCadastroLocal');
    if (!form || !window.EloAuth) return;

    const fields = Object.fromEntries(['nome', 'email', 'telefone', 'profissao', 'outra-profissao', 'senha', 'confirmar-senha'].map((name) => [name, form.elements.namedItem(name)]));
    const terms = form.elements.namedItem('termos');
    const message = document.querySelector('#mensagemCadastro');
    const errors = new Map();

    Object.entries(fields).forEach(([name, field]) => {
        const wrapper = field.closest('.campo');
        if (!wrapper || name === 'outra-profissao') return;
        const feedback = document.createElement('small');
        feedback.className = 'campoMensagemValidacao';
        feedback.id = `erro-${name}`;
        feedback.setAttribute('aria-live', 'polite');
        wrapper.insertAdjacentElement('afterend', feedback);
        wrapper.dataset.validationField = name;
        errors.set(name, feedback);
        field.setAttribute('aria-describedby', feedback.id);
    });

    const showError = (name, text = '') => {
        const feedback = errors.get(name);
        const field = fields[name];
        const wrapper = field?.closest('.campo');
        if (feedback) feedback.textContent = text;
        if (wrapper) wrapper.setAttribute('aria-invalid', String(Boolean(text)));
        if (field) field.setAttribute('aria-invalid', String(Boolean(text)));
    };

    const formatPhone = (value) => {
        const digits = value.replace(/\D/g, '').slice(0, 11);
        if (!digits) return '';
        if (digits.length <= 2) return digits;
        const ddd = digits.slice(0, 2);
        const local = digits.slice(2);
        if (digits.length > 10) {
            const subscriber = local.slice(1);
            const formattedSubscriber = subscriber.length > 4
                ? `${subscriber.slice(0, 4)}-${subscriber.slice(4)}`
                : subscriber;
            return `${ddd} ${local.slice(0, 1)}${formattedSubscriber ? ` ${formattedSubscriber}` : ''}`;
        }
        const formattedLocal = local.length > 4
            ? `${local.slice(0, 4)}-${local.slice(4)}`
            : local;
        return `${ddd} ${formattedLocal}`;
    };

    fields.telefone.addEventListener('input', () => {
        fields.telefone.value = formatPhone(fields.telefone.value);
        validateField('telefone');
    });

    const professionOther = document.querySelector('[data-outra-profissao]');
    fields.profissao.addEventListener('change', () => {
        const isOther = fields.profissao.value === 'Outra';
        professionOther.hidden = !isOther;
        fields['outra-profissao'].required = isOther;
        if (isOther) fields['outra-profissao'].focus();
        showError('profissao');
    });

    const validateField = (name) => {
        const rawValue = fields[name].value;
        const value = ['senha', 'confirmar-senha'].includes(name) ? rawValue : rawValue.trim();
        let error = '';
        if (name === 'nome' && !/^[\p{L}\p{M} ]+$/u.test(value)) error = 'Use apenas letras e espaços no nome.';
        if (name === 'nome' && !value) error = 'Informe seu nome.';
        if (name === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) error = 'Informe um e-mail válido.';
        if (name === 'telefone' && ![10, 11].includes(value.replace(/\D/g, '').length)) error = 'Informe um telefone com DDD e 10 ou 11 números.';
        if (name === 'profissao' && !value) error = 'Selecione sua profissão.';
        if (name === 'profissao' && value === 'Outra' && !fields['outra-profissao'].value.trim()) error = 'Informe sua profissão.';
        if (name === 'senha' && !value) error = 'Informe uma senha.';
        if (name === 'confirmar-senha' && value !== fields.senha.value) error = 'As senhas precisam ser iguais.';
        showError(name, error);
        return !error;
    };

    ['nome', 'email', 'telefone', 'senha', 'confirmar-senha', 'outra-profissao'].forEach((name) => {
        fields[name].addEventListener('input', () => {
            if (name === 'outra-profissao') validateField('profissao');
            else validateField(name);
            if (name === 'senha' && fields['confirmar-senha'].value) validateField('confirmar-senha');
            message.textContent = '';
        });
        fields[name].addEventListener('blur', () => {
            if (name === 'outra-profissao') validateField('profissao');
            else validateField(name);
        });
    });

    form.querySelectorAll('.alternar-senha').forEach((button) => {
        button.addEventListener('click', () => {
            const input = button.parentElement.querySelector('input');
            const show = input.type === 'password';
            input.type = show ? 'text' : 'password';
            button.setAttribute('aria-label', show ? 'Ocultar senha' : 'Mostrar senha');
            button.innerHTML = `<i class="fa-regular ${show ? 'fa-eye' : 'fa-eye-slash'}" aria-hidden="true"></i>`;
        });
    });

    form.addEventListener('submit', (event) => {
        event.preventDefault();
        message.textContent = '';
        const valid = ['nome', 'email', 'telefone', 'profissao', 'senha', 'confirmar-senha'].map(validateField).every(Boolean);
        if (!terms.checked) {
            message.textContent = 'Aceite os termos de uso para concluir o cadastro.';
            terms.focus();
            return;
        }
        if (!valid) {
            const firstInvalid = form.querySelector('input[aria-invalid="true"], select[aria-invalid="true"]');
            firstInvalid?.focus();
            return;
        }

        const name = fields.nome.value.trim().replace(/\s+/g, ' ');
        const profession = fields.profissao.value === 'Outra'
            ? fields['outra-profissao'].value.trim()
            : fields.profissao.value;
        try {
            const profile = window.EloAuth.saveProfile({
                name,
                email: fields.email.value.trim(),
                phone: fields.telefone.value,
                profession,
                password: fields.senha.value,
                hideProfession: profession === 'Prefiro n\u00e3o informar',
                termsAcceptedAt: new Date().toISOString()
            }, true);
            window.EloAuth.startSession(profile);
            window.EloAuth.redirectAfterAccess('DashboardAjuda.html');
        } catch (error) {
            console.error('Não foi possível salvar o cadastro local.', error);
            message.textContent = 'Não foi possível salvar o cadastro neste navegador. Confira o espaço disponível e tente novamente.';
        }
    });
})();
