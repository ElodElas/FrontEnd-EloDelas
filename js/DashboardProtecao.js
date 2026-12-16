(() => {
    "use strict";

    const modalRoot = document.getElementById("modalRootProtecao");

    if (modalRoot) {
        setupChannelsModal();
    }

    setupEmergencyFlow();

    function setupEmergencyFlow() {
        const trigger = document.getElementById('botaoEmergencia');
        const content = document.querySelector('.conteudoProtecao');
        if (!trigger || !content) return;

        const EMAILJS_SERVICE_ID = 'service_msxsnfs';
        const EMAILJS_TEMPLATE_ID = 'template_iumm3au';
        const EMAILJS_PUBLIC_KEY = '9YO9S6xcAwNPi5Aj-';
        const EMERGENCY_DRAFT_KEY = 'eloDelas_emergencyDraft_v1';
        const DEMO_ALERTS_STORAGE_PREFIX = 'eloDelas_alertas_demo_v1:';
        const GEOCODER_URL = 'https://nominatim.openstreetmap.org/reverse';
        let flowInProgress = false;
        let flowToken = 0;
        let activeAlert = null;
        let activeDialog = null;
        let emailInProgress = false;
        let emailJsInitError = null;
        let activeEmailContext = null;
        let activeCommunityAlertId = null;
        let dialogSequence = 0;

        if (window.emailjs?.init) {
            try {
                window.emailjs.init({
                    publicKey: EMAILJS_PUBLIC_KEY,
                    limitRate: { id: 'elo-delas-emergency', throttle: 10000 }
                });
            } catch (error) {
                emailJsInitError = error;
                console.warn('Não foi possível inicializar o EmailJS.', error);
            }
        } else {
            emailJsInitError = new Error('A biblioteca oficial do EmailJS não foi carregada.');
        }

        function openDialog({ title, text, actions, details = '', attribution = false }) {
            if (activeDialog) activeDialog.finish('cancel');
            const root = document.getElementById('modalRootProtecao');
            const previousFocus = document.activeElement;
            const overlay = document.createElement('div');
            const dialogId = `dialogoEmergencia${++dialogSequence}`;
            overlay.className = 'modalEmergenciaOverlay aberto';
            overlay.innerHTML = `
                <section class="modalEmergencia" role="dialog" aria-modal="true" aria-labelledby="${dialogId}Titulo" aria-describedby="${dialogId}Texto">
                    <span class="modalEmergenciaIcone" aria-hidden="true"><i class="fa-solid fa-shield-heart"></i></span>
                    <h2 id="${dialogId}Titulo"></h2>
                    <p id="${dialogId}Texto"></p>
                    ${details ? '<p class="modalEmergenciaDetalhe"></p>' : ''}
                    ${attribution ? '<p class="modalEmergenciaAtribuicao">Geocodificação por <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap contributors</a>. <a href="https://operations.osmfoundation.org/policies/nominatim/" target="_blank" rel="noopener noreferrer">Política do serviço</a>.</p>' : ''}
                    <div class="modalEmergenciaAcoes"></div>
                </section>`;
            const dialog = overlay.querySelector('.modalEmergencia');
            dialog.querySelector('h2').textContent = title;
            dialog.querySelector(`#${dialogId}Texto`).textContent = text;
            if (details) dialog.querySelector('.modalEmergenciaDetalhe').textContent = details;
            const actionContainer = dialog.querySelector('.modalEmergenciaAcoes');
            actions.forEach((action, index) => {
                const button = document.createElement('button');
                button.type = 'button';
                button.className = `botaoModalEmergencia${action.primary ? ' primario' : ''}`;
                button.textContent = action.label;
                button.addEventListener('click', () => finish(action.value));
                actionContainer.append(button);
                if (index === 0) button.dataset.initialFocus = 'true';
            });

            let resolveDialog;
            const promise = new Promise(resolve => { resolveDialog = resolve; });
            const onKeyDown = event => {
                if (event.key === 'Escape') {
                    event.preventDefault();
                    finish('cancel');
                }
                if (event.key === 'Tab') {
                    const buttons = [...dialog.querySelectorAll('button, a[href]')];
                    if (!buttons.length) return;
                    const first = buttons[0];
                    const last = buttons[buttons.length - 1];
                    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
                    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
                }
            };
            const finish = value => {
                if (activeDialog?.overlay !== overlay) return;
                activeDialog = null;
                document.removeEventListener('keydown', onKeyDown);
                document.body.classList.remove('modalProtecaoAberto');
                overlay.remove();
                resolveDialog(value);
                if (previousFocus?.isConnected) window.requestAnimationFrame(() => previousFocus.focus());
            };

            overlay.addEventListener('click', event => {
                if (event.target === overlay) finish('cancel');
            });
            root.append(overlay);
            activeDialog = { overlay, finish };
            document.body.classList.add('modalProtecaoAberto');
            document.addEventListener('keydown', onKeyDown);
            dialog.querySelector('[data-initial-focus="true"]')?.focus();
            return { promise, finish };
        }

        function getProfile() {
            return window.EloAuth?.getProfile?.() || {};
        }

        function communityAlertsStorageKey() {
            const ownerId = String(getProfile().id || 'local-user');
            return `${DEMO_ALERTS_STORAGE_PREFIX}${encodeURIComponent(ownerId)}`;
        }

        function getBroadForumRegion(location) {
            if (!location) return '';
            const normalize = value => String(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
            const parts = location.split(',').map(part => part.trim());
            const locality = normalize(parts[0] || '');
            const city = normalize(parts[1] || '');
            if (city.includes('sao paulo') || (parts.length < 3 && locality.includes('sao paulo'))) {
                const zones = {
                    'Zona Sul': ['santo amaro', 'vila mariana', 'moema', 'jabaquara', 'ipiranga', 'campo limpo', 'capela do socorro', 'cidade ademar', 'mbói mirim', "m'boi mirim", 'parelheiros', 'saúde', 'brooklin', 'interlagos', 'grajaú', 'jardim angela'],
                    'Zona Oeste': ['butantã', 'pinheiros', 'lapa', 'perdizes', 'pompeia', 'vila sonia', 'raposo tavares', 'rio pequeno', 'jaguare'],
                    'Zona Norte': ['casa verde', 'freguesia do ó', 'brasilandia', 'jaçana', 'tremembe', 'santana', 'tucuruvi', 'vila medeiros', 'perus', 'anhanguera'],
                    'Zona Leste': ['aricanduva', 'formosa', 'carrão', 'guaianases', 'itaim paulista', 'itaquera', 'mooca', 'penha', 'são mateus', 'são miguel', 'ermelino matarazzo', 'vila prudente', 'são lucas', 'cidade tiradentes'],
                    'Centro': ['sé', 'republica', 'bela vista', 'liberdade', 'consolação', 'santa cecilia', 'bom retiro', 'pari', 'brás']
                };
                for (const [zone, districts] of Object.entries(zones)) {
                    if (districts.some(district => locality.includes(normalize(district)))) return `${zone}, São Paulo`;
                }
                return 'São Paulo, SP';
            }
            const broadCity = parts.length >= 3 ? parts[1] : parts[0];
            const broadState = parts.length >= 3 ? parts[2] : parts[1];
            return [broadCity, broadState].filter(Boolean).join(', ');
        }

        function createCommunityDemoAlert(alertDate, location) {
            const profile = getProfile();
            const ownerId = String(profile.id || 'local-user');
            const key = `${DEMO_ALERTS_STORAGE_PREFIX}${encodeURIComponent(ownerId)}`;
            const alerts = JSON.parse(localStorage.getItem(key) || '[]');
            if (!Array.isArray(alerts)) throw new Error('Formato inválido no armazenamento dos alertas locais.');
            const id = `demo-alert-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
            alerts.unshift({ id, ownerId, createdAt: alertDate.getTime(), status: 'ativo', region: getBroadForumRegion(location) });
            localStorage.setItem(key, JSON.stringify(alerts.slice(0, 20)));
            return id;
        }

        function endCommunityDemoAlert(alertId) {
            if (!alertId) return false;
            const alerts = JSON.parse(localStorage.getItem(communityAlertsStorageKey()) || '[]');
            if (!Array.isArray(alerts)) return false;
            const alert = alerts.find(item => item.id === alertId);
            if (!alert) return false;
            alert.status = 'encerrado';
            alert.endedAt = Date.now();
            localStorage.setItem(communityAlertsStorageKey(), JSON.stringify(alerts));
            return true;
        }

        function getValidContact() {
            const contact = getProfile().trustedContact;
            if (!contact || !contact.name || !contact.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.email)) return null;
            return contact;
        }

        async function reverseGeocode(latitude, longitude, token) {
            // Reduz a precisão no dispositivo antes de enviar a posição aproximada ao geocodificador.
            const latitudeApprox = Math.round(latitude * 100) / 100;
            const longitudeApprox = Math.round(longitude * 100) / 100;
            const query = new URLSearchParams({
                format: 'jsonv2',
                lat: String(latitudeApprox),
                lon: String(longitudeApprox),
                zoom: '12',
                addressdetails: '1',
                'accept-language': 'pt-BR'
            });
            const controller = new AbortController();
            const timeout = window.setTimeout(() => controller.abort(), 7000);
            try {
                const response = await fetch(`${GEOCODER_URL}?${query}`, { signal: controller.signal, headers: { Accept: 'application/json' } });
                if (!response.ok || token !== flowToken) return null;
                const result = await response.json();
                if (token !== flowToken) return null;
                const address = result.address || {};
                const neighbourhood = address.neighbourhood || address.suburb || address.quarter || address.city_district || '';
                const city = address.city || address.town || address.village || address.municipality || address.county || '';
                const region = [neighbourhood, city, address.state].filter((item, index, items) => item && items.indexOf(item) === index);
                return region.length ? region.join(', ') : null;
            } catch (error) {
                return null;
            } finally {
                window.clearTimeout(timeout);
            }
        }

        function locateApproximateRegion(token) {
            if (!navigator.geolocation) return Promise.resolve(null);
            return new Promise(resolve => {
                navigator.geolocation.getCurrentPosition(async position => {
                    if (token !== flowToken) return resolve(null);
                    resolve(await reverseGeocode(position.coords.latitude, position.coords.longitude, token));
                }, () => resolve(null), { enableHighAccuracy: false, timeout: 15000, maximumAge: 0 });
            });
        }

        function activateLocalAlert(emailStatus, alertDate = new Date(), location = null) {
            if (activeAlert) {
                updateAlertStatus(emailStatus);
                return;
            }
            const profile = getProfile();
            const now = alertDate instanceof Date ? alertDate : new Date(alertDate);
            const alert = document.createElement('section');
            alert.className = 'alertaEmergenciaLocal';
            alert.setAttribute('role', 'status');
            alert.setAttribute('aria-live', 'polite');
            alert.innerHTML = `
                <div class="alertaEmergenciaCabecalho"><span class="alertaEmergenciaSelo"><i class="fa-solid fa-circle-exclamation" aria-hidden="true"></i> ALERTA DE EMERGÊNCIA</span><span class="alertaEmergenciaAtivo">Ativo</span></div>
                <h2>Alerta de emergência iniciado</h2>
                <p class="alertaEmergenciaResumo"></p>
                <p class="alertaEmergenciaAviso">Este alerta é local e não notifica autoridades.</p>
                <p class="alertaEmergenciaForum"></p>
                <p class="alertaEmergenciaEmail"></p>
                <button type="button" class="botaoReenviarAlerta" hidden><i class="fa-solid fa-rotate-right" aria-hidden="true"></i> Tentar enviar e-mail novamente</button>
                <button type="button" class="botaoEncerrarAlerta"><i class="fa-solid fa-check" aria-hidden="true"></i> Encerrar alerta</button>`;
            alert.querySelector('.alertaEmergenciaResumo').textContent = `${profile.name || 'Usuária'} iniciou o alerta em ${new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(now)}.`;
            const forumStatus = alert.querySelector('.alertaEmergenciaForum');
            try {
                activeCommunityAlertId = createCommunityDemoAlert(now, location);
                forumStatus.textContent = 'Alerta adicionado ao fórum deste perfil.';
            } catch (error) {
                activeCommunityAlertId = null;
                console.error('Não foi possível salvar o alerta demonstrativo no fórum local.', error);
                forumStatus.textContent = 'Não foi possível salvar o alerta no fórum deste navegador.';
            }
            content.insertBefore(alert, content.querySelector('.painelMapa'));
            activeAlert = alert;
            trigger.disabled = true;
            updateAlertStatus(emailStatus);
            alert.querySelector('.botaoReenviarAlerta').addEventListener('click', async event => {
                if (!activeEmailContext || emailInProgress) return;
                const button = event.currentTarget;
                button.disabled = true;
                const result = await sendEmergencyEmail(activeEmailContext.contact, activeEmailContext.location, activeEmailContext.alertDate);
                updateAlertStatus(result.message, !result.success);
                if (!result.success) window.setTimeout(() => { if (button.isConnected) button.disabled = false; }, 10000);
            });
            alert.querySelector('.botaoEncerrarAlerta').addEventListener('click', async () => {
                const choice = await openDialog({
                    title: 'Encerrar alerta?',
                    text: 'O alerta demonstrativo será removido desta tela. Se um e-mail já foi enviado, ele não poderá ser recolhido.',
                    actions: [{ value: 'close', label: 'Encerrar alerta', primary: true }, { value: 'cancel', label: 'Continuar com o alerta' }]
                }).promise;
                if (choice !== 'close' || !activeAlert) return;
                try { endCommunityDemoAlert(activeCommunityAlertId); } catch (error) { console.error('Não foi possível atualizar o status no fórum local.', error); }
                activeAlert.remove();
                activeAlert = null;
                activeCommunityAlertId = null;
                activeEmailContext = null;
                trigger.disabled = false;
            });
        }

        function updateAlertStatus(message, allowRetry = false) {
            if (!activeAlert) return;
            activeAlert.querySelector('.alertaEmergenciaEmail').textContent = message;
            const retryButton = activeAlert.querySelector('.botaoReenviarAlerta');
            retryButton.hidden = !allowRetry || !activeEmailContext;
            retryButton.disabled = false;
        }

        async function sendEmergencyEmail(contact, location, alertDate = new Date()) {
            if (emailInProgress) return { success: false, message: 'O envio de e-mail já está em andamento.' };
            if (!window.emailjs?.send) {
                const detail = emailJsInitError?.message || 'A biblioteca do EmailJS não está disponível.';
                return { success: false, message: `E-mail não enviado: ${detail}` };
            }
            emailInProgress = true;
            updateAlertStatus('Enviando e-mail ao contato de confiança…');
            const now = alertDate instanceof Date ? alertDate : new Date(alertDate);
            const profile = getProfile();
            const templateParams = {
                to_email: contact.email,
                nome_contato: contact.name,
                nome_usuario: profile.name || 'Usuária',
                data_alerta: new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short' }).format(now),
                horario_alerta: new Intl.DateTimeFormat('pt-BR', { timeStyle: 'short' }).format(now),
                localizacao: location || 'Localização não compartilhada'
            };
            try {
                const response = await window.emailjs.send(EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, templateParams);
                console.info('EmailJS confirmou o envio do alerta.', { status: response?.status, text: response?.text });
                return { success: true, message: `E-mail enviado com sucesso para ${contact.name}.` };
            } catch (error) {
                let detail = error?.text || error?.message || (error?.status ? `HTTP ${error.status}` : 'Erro sem detalhes fornecidos pelo EmailJS.');
                if (typeof detail !== 'string') detail = JSON.stringify(detail);
                console.error('O EmailJS não confirmou o envio do alerta.', { status: error?.status, text: error?.text, message: error?.message, error });
                return { success: false, message: `O e-mail não pôde ser enviado: ${detail}. O alerta local continua ativo.` };
            } finally {
                emailInProgress = false;
            }
        }

        async function continueConfirmedEmergency(location, confirmedAt) {
            const contact = getValidContact();
            if (!contact) {
                const choice = await openDialog({
                    title: 'Contato de confiança não cadastrado',
                    text: 'Você ainda não tem um contato de confiança salvo. Você pode cadastrá-lo para receber o e-mail, iniciar somente o alerta local ou cancelar.',
                    actions: [
                        { value: 'register', label: 'Cadastrar contato', primary: true },
                        { value: 'local', label: 'Iniciar alerta local' },
                        { value: 'cancel', label: 'Cancelar' }
                    ]
                }).promise;
                if (choice === 'register') {
                    try {
                        sessionStorage.setItem(EMERGENCY_DRAFT_KEY, JSON.stringify({ location: location || '', confirmed: true, createdAt: confirmedAt.getTime() }));
                        window.location.assign('PerfilUsuaria.html?cadastroEmergencia=1');
                    } catch (error) {
                        const fallback = await openDialog({
                            title: 'Cadastro temporário indisponível',
                            text: 'O navegador não permitiu guardar o estado necessário para voltar automaticamente do perfil. Você ainda pode iniciar o alerta local agora ou cancelar.',
                            actions: [{ value: 'local', label: 'Iniciar alerta local', primary: true }, { value: 'cancel', label: 'Cancelar' }]
                        }).promise;
                        if (fallback === 'local') activateLocalAlert('Alerta local ativo; nenhum e-mail foi enviado.', confirmedAt, location);
                    }
                    return;
                }
                if (choice === 'local') activateLocalAlert('Alerta local ativo; nenhum e-mail foi enviado.', confirmedAt, location);
                return;
            }

            activeEmailContext = { contact, location, alertDate: confirmedAt };
            activateLocalAlert('E-mail ainda não enviado.', confirmedAt, location);
            const emailResult = await sendEmergencyEmail(contact, location, confirmedAt);
            updateAlertStatus(emailResult.message, !emailResult.success);
        }

        async function startEmergencyFlow() {
            if (flowInProgress || activeAlert) return;
            flowInProgress = true;
            trigger.disabled = true;
            const token = ++flowToken;
            let location = null;
            try {
                const locationChoice = await openDialog({
                    title: 'Compartilhar localização aproximada?',
                    text: 'Você autoriza obter sua localização para compartilhar somente bairro ou região e cidade com seu contato de confiança?',
                    details: 'Se você aceitar, as coordenadas serão arredondadas neste aparelho antes da consulta ao OpenStreetMap. Coordenadas e endereço completo não serão armazenados nem enviados por e-mail. Se preferir, continue sem localização.',
                    attribution: true,
                    actions: [
                        { value: 'share', label: 'Sim, compartilhar', primary: true },
                        { value: 'skip', label: 'Não, continuar sem localização' }
                    ]
                }).promise;

                if (locationChoice === 'share') {
                    const lookup = locateApproximateRegion(token);
                    const progressDialog = openDialog({
                        title: 'Buscando região aproximada',
                        text: 'Aguarde a resposta do navegador. Se a localização não estiver disponível, você poderá seguir sem ela.',
                        actions: [{ value: 'skip', label: 'Continuar sem localização' }]
                    });
                    const result = await Promise.race([
                        lookup.then(region => ({ kind: 'location', region })),
                        progressDialog.promise.then(choice => ({ kind: 'choice', choice }))
                    ]);
                    if (result.kind === 'choice') {
                        flowToken += 1;
                    } else {
                        location = result.region;
                        progressDialog.finish('complete');
                    }
                } else if (locationChoice === 'cancel') {
                    return;
                }

                if (token !== flowToken && location) return;
                const confirmed = await openDialog({
                    title: 'Confirmar emergência',
                    text: 'Você está prestes a acionar seu alerta de emergência. Deseja continuar?',
                    details: getValidContact()
                        ? 'Ao confirmar, tentaremos enviar um e-mail ao seu contato de confiança e o alerta aparecerá no fórum deste perfil.'
                        : 'Ao confirmar, você poderá cadastrar um contato para receber o e-mail ou seguir somente com o alerta local.',
                    actions: [
                        { value: 'confirm', label: 'Confirmar emergência', primary: true },
                        { value: 'cancel', label: 'Cancelar' }
                    ]
                }).promise;
                if (confirmed !== 'confirm') return;
                await continueConfirmedEmergency(location, new Date());
            } catch (error) {
                console.error('Não foi possível iniciar o fluxo de emergência.', error);
                await openDialog({ title: 'Não foi possível iniciar', text: 'O fluxo não pôde ser iniciado. Tente novamente.', actions: [{ value: 'ok', label: 'Entendi', primary: true }] }).promise;
            } finally {
                flowInProgress = false;
                if (!activeAlert) trigger.disabled = false;
            }
        }

        trigger.addEventListener('click', startEmergencyFlow);

        const query = new URLSearchParams(window.location.search);
        if (query.get('retomarEmergencia') === '1') {
            let draft = null;
            try { draft = JSON.parse(sessionStorage.getItem(EMERGENCY_DRAFT_KEY) || 'null'); } catch (error) { draft = null; }
            sessionStorage.removeItem(EMERGENCY_DRAFT_KEY);
            window.history.replaceState({}, '', window.location.pathname);
            if (draft?.confirmed && Date.now() - draft.createdAt <= 15 * 60 * 1000 && getValidContact()) {
                window.setTimeout(async () => {
                    flowInProgress = true;
                    trigger.disabled = true;
                    try {
                        const alertDate = new Date(draft.createdAt);
                        const contact = getValidContact();
                        const location = typeof draft.location === 'string' ? draft.location.slice(0, 180) : null;
                        activeEmailContext = { contact, location, alertDate };
                        activateLocalAlert('E-mail ainda não enviado.', alertDate, location);
                        const result = await sendEmergencyEmail(contact, location, alertDate);
                        updateAlertStatus(result.message, !result.success);
                    } finally {
                        flowInProgress = false;
                    }
                }, 0);
            } else {
                window.setTimeout(() => {
                    openDialog({
                        title: 'Não foi possível retomar o alerta',
                        text: 'O cadastro foi concluído, mas o estado temporário do alerta expirou ou não está disponível. Se ainda precisar, inicie o fluxo novamente pelo botão Emergência.',
                        actions: [{ value: 'ok', label: 'Entendi', primary: true }]
                    });
                }, 0);
            }
        }
    }

    function setupChannelsModal() {
        let activeOverlay = null;
        let previousFocus = null;

        const closeModal = () => {
            if (!activeOverlay) return;
            const overlay = activeOverlay;
            activeOverlay = null;
            overlay.classList.remove("aberto");
            document.body.classList.remove("modalProtecaoAberto");
            window.setTimeout(() => overlay.remove(), 250);
            if (previousFocus?.isConnected) previousFocus.focus();
        };

        const openModal = trigger => {
            closeModal();
            previousFocus = trigger;

            const overlay = document.createElement("div");
            overlay.className = "modalProtecaoOverlay";
            overlay.innerHTML = `
                <section class="modalCanais" role="dialog" aria-modal="true" aria-labelledby="tituloCanaisProtecao">
                    <header class="modalCanaisTopo">
                        <div>
                            <h2 id="tituloCanaisProtecao">Canais oficiais de apoio e proteção</h2>
                            <p>Informações para buscar atendimento, orientação e serviços públicos. A disponibilidade de serviços presenciais varia conforme o município.</p>
                        </div>
                        <button type="button" class="fecharModalCanais" data-fechar-canais aria-label="Fechar janela"><i class="fa-solid fa-xmark"></i></button>
                    </header>
                    <div class="modalCanaisCorpo">
                        <section class="grupoCanais" aria-labelledby="tituloEmergenciaCanais">
                            <div class="tituloGrupoCanais"><div><h3 id="tituloEmergenciaCanais">Emergência e segurança</h3><p>Acione os serviços adequados à situação.</p></div></div>
                            <div class="gradeCanais">
                                <article class="cardCanal"><div class="iconeCanal"><i class="fa-solid fa-triangle-exclamation"></i></div><div class="canalInfo"><h4>Polícia Militar</h4><strong class="numeroCanal">190</strong><p>Violência em andamento, crime ou risco imediato à segurança.</p><a class="acaoCanal" href="tel:190"><i class="fa-solid fa-phone"></i> Ligar</a></div></article>
                                <article class="cardCanal"><div class="iconeCanal"><i class="fa-solid fa-building-shield"></i></div><div class="canalInfo"><h4>Polícia Civil</h4><strong class="numeroCanal">197</strong><p>Canal da Polícia Civil. Disponibilidade e finalidade podem variar conforme o estado.</p><a class="acaoCanal" href="tel:197"><i class="fa-solid fa-phone"></i> Ligar</a></div></article>
                                <article class="cardCanal"><div class="iconeCanal"><i class="fa-solid fa-fire-extinguisher"></i></div><div class="canalInfo"><h4>Corpo de Bombeiros</h4><strong class="numeroCanal">193</strong><p>Incêndios, salvamentos, resgates e outras ocorrências atendidas pelos bombeiros.</p><a class="acaoCanal" href="tel:193"><i class="fa-solid fa-phone"></i> Ligar</a></div></article>
                                <article class="cardCanal"><div class="iconeCanal"><i class="fa-solid fa-truck-medical"></i></div><div class="canalInfo"><h4>SAMU</h4><strong class="numeroCanal">192</strong><p>Urgências e emergências médicas com necessidade de atendimento pré-hospitalar.</p><a class="acaoCanal" href="tel:192"><i class="fa-solid fa-phone"></i> Ligar</a></div></article>
                            </div>
                        </section>

                        <section class="canalMulher" aria-labelledby="tituloLigue180">
                            <div class="canalMulherSelo"><i class="fa-solid fa-heart"></i> ATENDIMENTO À MULHER</div>
                            <div class="canalMulherConteudo">
                                <div><h3 id="tituloLigue180">Central de Atendimento à Mulher</h3><strong class="numeroMulher">180</strong><p>Gratuito e disponível 24 horas, todos os dias. Oferece orientação sobre direitos, registra e encaminha denúncias e informa serviços da rede de atendimento.</p></div>
                                <div class="contatos180">
                                    <a href="tel:180"><i class="fa-solid fa-phone"></i><span><small>Telefone</small><strong>180</strong></span></a>
                                    <a href="https://wa.me/556196100180" target="_blank" rel="noopener noreferrer"><i class="fa-brands fa-whatsapp"></i><span><small>WhatsApp</small><strong>(61) 9610-0180</strong></span></a>
                                    <a href="mailto:central180@mulheres.gov.br"><i class="fa-regular fa-envelope"></i><span><small>E-mail</small><strong>central180@mulheres.gov.br</strong></span></a>
                                    <a class="acaoCanal acaoCanalClara" href="https://www.gov.br/mulheres/pt-br/ligue180" target="_blank" rel="noopener noreferrer"><i class="fa-solid fa-arrow-up-right-from-square"></i> Página oficial do Ligue 180</a>
                                </div>
                            </div>
                            <p class="aviso180"><i class="fa-solid fa-circle-info"></i> Em risco imediato ou violência acontecendo agora, ligue 190.</p>
                        </section>

                        <section class="grupoCanais" aria-labelledby="tituloAssistenciaCanais">
                            <div class="tituloGrupoCanais"><div><h3 id="tituloAssistenciaCanais">Assistência social e acolhimento</h3><p>Orientação e acesso à rede pública do seu município.</p></div></div>
                            <div class="gradeCanais gradeCanaisSocial">
                                <article class="cardCanal"><div class="iconeCanal"><i class="fa-solid fa-house-user"></i></div><div class="canalInfo"><h4>CRAS</h4><p>Porta de entrada da Assistência Social. Oferece orientação e acesso a serviços, benefícios e programas sociais.</p><a class="acaoCanal" href="https://www.gov.br/mds/pt-br/privados/cadunico/consulta-cidadao/atendimento-mops" target="_blank" rel="noopener noreferrer"><i class="fa-solid fa-location-dot"></i> Localizar no MOPS</a><a class="linkCanalTexto" href="https://www.gov.br/mds/pt-br/acoes-e-programas/SUAS/unidades-de-atendimento/centro-de-referencia-de-assistencia-social-cras" target="_blank" rel="noopener noreferrer">Sobre o CRAS <i class="fa-solid fa-arrow-up-right-from-square"></i></a></div></article>
                                <article class="cardCanal"><div class="iconeCanal"><i class="fa-solid fa-people-roof"></i></div><div class="canalInfo"><h4>CREAS</h4><p>Atendimento especializado a pessoas e famílias que vivenciam violência ou violações de direitos.</p><a class="acaoCanal" href="https://www.gov.br/pt-br/servicos/acessar-creas-centro-de-referencia-especializado-em-assistencia-social" target="_blank" rel="noopener noreferrer"><i class="fa-solid fa-arrow-up-right-from-square"></i> Saiba mais</a></div></article>
                                <article class="cardCanal"><div class="iconeCanal"><i class="fa-solid fa-people-group"></i></div><div class="canalInfo"><h4>Casa da Mulher Brasileira e CRAM</h4><p>Espaços de acolhimento e atendimento especializado. Serviços e unidades disponíveis variam por localidade.</p><a class="acaoCanal" href="https://www.gov.br/mulheres/pt-br/ligue180" target="_blank" rel="noopener noreferrer"><i class="fa-solid fa-arrow-up-right-from-square"></i> Consultar rede de atendimento</a></div></article>
                            </div>
                        </section>

                        <section class="grupoCanais" aria-labelledby="tituloOutrosCanais">
                            <div class="tituloGrupoCanais"><div><h3 id="tituloOutrosCanais">Outros canais públicos</h3><p>Orientação sobre direitos e acesso a informações oficiais.</p></div></div>
                            <div class="gradeCanais gradeCanaisSocial">
                                <article class="cardCanal"><div class="iconeCanal"><i class="fa-solid fa-phone-volume"></i></div><div class="canalInfo"><h4>Disque Direitos Humanos</h4><strong class="numeroCanal">100</strong><p>Recebe denúncias de violações de direitos humanos e encaminha aos órgãos competentes. Atendimento gratuito, 24 horas.</p><a class="acaoCanal" href="tel:100"><i class="fa-solid fa-phone"></i> Ligar</a><a class="linkCanalTexto" href="https://www.gov.br/pt-br/servicos/denunciar-violacao-de-direitos-humanos" target="_blank" rel="noopener noreferrer">Acessar serviço oficial <i class="fa-solid fa-arrow-up-right-from-square"></i></a></div></article>
                                <article class="cardCanal"><div class="iconeCanal"><i class="fa-solid fa-book-open"></i></div><div class="canalInfo"><h4>Lei Maria da Penha</h4><p>Consulte o texto da lei e informações sobre os direitos e mecanismos de proteção.</p><a class="acaoCanal" href="https://www.gov.br/mdh/pt-br/navegue-por-temas/politicas-para-mulheres/arquivo/sobre/a-secretaria/legislacao-1/lei-maria-da-penha/lei-maria-da-penha" target="_blank" rel="noopener noreferrer"><i class="fa-solid fa-arrow-up-right-from-square"></i> Acessar lei</a></div></article>
                                <article class="cardCanal"><div class="iconeCanal"><i class="fa-solid fa-landmark"></i></div><div class="canalInfo"><h4>Ministério das Mulheres</h4><p>Portal oficial com políticas públicas, notícias e orientações para mulheres.</p><a class="acaoCanal" href="https://www.gov.br/mulheres/pt-br" target="_blank" rel="noopener noreferrer"><i class="fa-solid fa-arrow-up-right-from-square"></i> Acessar portal</a></div></article>
                            </div>
                        </section>
                    </div>
                </section>
            `;

            modalRoot.appendChild(overlay);
            activeOverlay = overlay;
            document.body.classList.add("modalProtecaoAberto");

            overlay.addEventListener("click", event => {
                if (event.target === overlay || event.target.closest("[data-fechar-canais]")) {
                    closeModal();
                }
            });

            window.requestAnimationFrame(() => {
                overlay.classList.add("aberto");
                overlay.querySelector("[data-fechar-canais]").focus();
            });
        };

        document.addEventListener("click", event => {
            const trigger = event.target.closest("[data-open-canais]");
            if (trigger) {
                event.preventDefault();
                openModal(trigger);
            }
        });

        document.addEventListener("keydown", event => {
            if (event.key === "Escape" && activeOverlay) closeModal();
        });
    }
})();
