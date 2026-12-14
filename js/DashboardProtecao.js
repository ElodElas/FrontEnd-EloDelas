(() => {
    "use strict";

    const modalRoot = document.getElementById("modalRootProtecao");

    if (modalRoot) {
        setupChannelsModal();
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
                            <span class="modalCanaisEyebrow">ELO D'ELAS · PROTEÇÃO</span>
                            <h2 id="tituloCanaisProtecao">Canais oficiais de apoio e proteção</h2>
                            <p>Informações para buscar atendimento, orientação e serviços públicos. A disponibilidade de serviços presenciais varia conforme o município.</p>
                        </div>
                        <button type="button" class="fecharModalCanais" data-fechar-canais aria-label="Fechar janela"><i class="fa-solid fa-xmark"></i></button>
                    </header>
                    <div class="modalCanaisCorpo">
                        <section class="grupoCanais" aria-labelledby="tituloEmergenciaCanais">
                            <div class="tituloGrupoCanais"><span class="iconeGrupoCanais"><i class="fa-solid fa-shield-halved"></i></span><div><h3 id="tituloEmergenciaCanais">Emergência e segurança</h3><p>Acione os serviços adequados à situação.</p></div></div>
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
                            <div class="tituloGrupoCanais"><span class="iconeGrupoCanais"><i class="fa-solid fa-hands-holding-circle"></i></span><div><h3 id="tituloAssistenciaCanais">Assistência social e acolhimento</h3><p>Orientação e acesso à rede pública do seu município.</p></div></div>
                            <div class="gradeCanais gradeCanaisSocial">
                                <article class="cardCanal"><div class="iconeCanal"><i class="fa-solid fa-house-user"></i></div><div class="canalInfo"><h4>CRAS</h4><p>Porta de entrada da Assistência Social. Oferece orientação e acesso a serviços, benefícios e programas sociais.</p><a class="acaoCanal" href="https://www.gov.br/mds/pt-br/privados/cadunico/consulta-cidadao/atendimento-mops" target="_blank" rel="noopener noreferrer"><i class="fa-solid fa-location-dot"></i> Localizar no MOPS</a><a class="linkCanalTexto" href="https://www.gov.br/mds/pt-br/acoes-e-programas/SUAS/unidades-de-atendimento/centro-de-referencia-de-assistencia-social-cras" target="_blank" rel="noopener noreferrer">Sobre o CRAS <i class="fa-solid fa-arrow-up-right-from-square"></i></a></div></article>
                                <article class="cardCanal"><div class="iconeCanal"><i class="fa-solid fa-people-roof"></i></div><div class="canalInfo"><h4>CREAS</h4><p>Atendimento especializado a pessoas e famílias que vivenciam violência ou violações de direitos.</p><a class="acaoCanal" href="https://www.gov.br/pt-br/servicos/acessar-creas-centro-de-referencia-especializado-em-assistencia-social" target="_blank" rel="noopener noreferrer"><i class="fa-solid fa-arrow-up-right-from-square"></i> Saiba mais</a></div></article>
                                <article class="cardCanal"><div class="iconeCanal"><i class="fa-solid fa-people-group"></i></div><div class="canalInfo"><h4>Casa da Mulher Brasileira e CRAM</h4><p>Espaços de acolhimento e atendimento especializado. Serviços e unidades disponíveis variam por localidade.</p><a class="acaoCanal" href="https://www.gov.br/mulheres/pt-br/ligue180" target="_blank" rel="noopener noreferrer"><i class="fa-solid fa-arrow-up-right-from-square"></i> Consultar rede de atendimento</a></div></article>
                            </div>
                        </section>

                        <section class="grupoCanais" aria-labelledby="tituloOutrosCanais">
                            <div class="tituloGrupoCanais"><span class="iconeGrupoCanais"><i class="fa-solid fa-scale-balanced"></i></span><div><h3 id="tituloOutrosCanais">Outros canais públicos</h3><p>Orientação sobre direitos e acesso a informações oficiais.</p></div></div>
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
