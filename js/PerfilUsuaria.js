(() => {
    const PROFESSION_WITHHELD = 'Prefiro n\u00e3o informar';
    const form = document.querySelector('#formPerfil');
    const editButton = document.querySelector('[data-edit-profile]');
    const profileInputs = [...document.querySelectorAll('.camposIdentificacao input')];
    const contactInputs = [...document.querySelectorAll('.camposContato input')];
    const editableControls = [...form.querySelectorAll('input, select, [data-add-contact]')];
    const message = document.querySelector('.mensagemPerfil');
    const professionPrivacy = document.querySelector('.opcaoPrivacidade input');
    const citySelect = document.querySelector('select[aria-label="Cidade"]');
    const professionSelect = document.querySelector('select[aria-label="Profissão"]');
    const modalRoot = document.querySelector('#perfilModalRoot');
    let isEditing = false;
    let profilePreferences = window.EloAuth?.getProfile() || {};
    const emergencyDraftKey = 'eloDelas_emergencyDraft_v1';
    const fromEmergencyRegistration = new URLSearchParams(window.location.search).get('cadastroEmergencia') === '1';

    try {
        professionPrivacy.checked = profilePreferences.hideProfession === true || profilePreferences.profession === PROFESSION_WITHHELD;
        if (profilePreferences.name) profileInputs[0].value = profilePreferences.name;
        if (profilePreferences.email) profileInputs[1].value = profilePreferences.email;
        if (profilePreferences.phone) profileInputs[2].value = profilePreferences.phone;
        const trustedContact = profilePreferences.trustedContact || {};
        contactInputs[0].value = trustedContact.name || '';
        contactInputs[1].value = trustedContact.phone || '';
        contactInputs[2].value = trustedContact.email || '';
        if (profilePreferences.city) citySelect.value = profilePreferences.city;
        if (profilePreferences.profession) {
            if (![...professionSelect.options].some((option) => option.value === profilePreferences.profession)) {
                const customProfession = new Option(profilePreferences.profession, profilePreferences.profession);
                professionSelect.add(customProfession, professionSelect.options.length - 1);
            }
            professionSelect.value = profilePreferences.profession;
        }
        if (profilePreferences.profilePhoto) {
            document.querySelector('#fotoPerfil').innerHTML = `<img src="${profilePreferences.profilePhoto}" alt="Foto de perfil">`;
        }
    } catch (error) {
        professionPrivacy.checked = false;
    }

    const syncProfileIdentity = () => {
        const name = profilePreferences.name || '';
        const greeting = document.querySelector('.cabecalhoPerfil h1');
        if (name) {
            const heart = document.createElement('span');
            heart.textContent = '♡';
            greeting.replaceChildren(document.createTextNode(`Olá, ${name}! `), heart);
        } else {
            greeting.textContent = 'Meu perfil';
        }
        const sidebarName = document.querySelector('.usuario .dadosUsuario strong');
        const sidebarProfession = document.querySelector('.usuario .dadosUsuario small');
        if (sidebarName) sidebarName.textContent = name || 'Visitante';
        if (sidebarProfession) sidebarProfession.textContent = profilePreferences.profession === PROFESSION_WITHHELD ? '' : (profilePreferences.profession || '');
        const sidebarAvatar = document.querySelector('.usuario .avatar');
        if (sidebarAvatar) {
            if (profilePreferences.profilePhoto) sidebarAvatar.innerHTML = `<img src="${profilePreferences.profilePhoto}" alt="">`;
            else sidebarAvatar.textContent = name ? name.charAt(0).toUpperCase() : '?';
        }
    };
    syncProfileIdentity();

    const openPostsModal = () => {
        let posts = [];
        try {
            const community = JSON.parse(localStorage.getItem('eloComunidade_estado_v1') || '{}');
            posts = Array.isArray(community.posts) ? community.posts : [];
        } catch (error) {
            console.warn('Não foi possível carregar as publicações salvas.', error);
        }
        const ownPosts = posts.filter((post) => profilePreferences.id && post.ownerId === profilePreferences.id);
        const dialog = document.createElement('section');
        dialog.className = 'perfilPublicacoesModal';
        dialog.setAttribute('role', 'dialog');
        dialog.setAttribute('aria-modal', 'true');
        dialog.setAttribute('aria-labelledby', 'tituloPublicacoesPerfil');

        const header = document.createElement('header');
        header.className = 'perfilPublicacoesCabecalho';
        const title = document.createElement('h2');
        title.id = 'tituloPublicacoesPerfil';
        title.textContent = 'Minhas Publicações';
        const closeButton = document.createElement('button');
        closeButton.className = 'perfilPublicacoesFechar';
        closeButton.type = 'button';
        closeButton.setAttribute('aria-label', 'Fechar publicações');
        closeButton.innerHTML = '<i class="fa-solid fa-xmark"></i>';
        header.append(title, closeButton);

        const list = document.createElement('div');
        list.className = 'perfilPublicacoesLista';
        if (!ownPosts.length) {
            const empty = document.createElement('div');
            empty.className = 'perfilPublicacoesVazio';
            empty.innerHTML = '<i class="fa-regular fa-heart"></i>';
            const emptyTitle = document.createElement('h3');
            emptyTitle.textContent = 'Você ainda não publicou';
            const emptyText = document.createElement('p');
            emptyText.textContent = 'Quando você compartilhar algo na comunidade, suas publicações aparecerão aqui.';
            empty.append(emptyTitle, emptyText);
            list.append(empty);
        } else {
            ownPosts.forEach((post) => {
                const card = document.createElement('article');
                card.className = 'perfilPublicacaoCard';
                const author = document.createElement('div');
                author.className = 'perfilPublicacaoAutora';
                const avatar = document.createElement('span');
                avatar.className = 'perfilPublicacaoAvatar';
                if (!post.anonymous && profilePreferences.profilePhoto) {
                    const avatarImage = document.createElement('img');
                    avatarImage.src = profilePreferences.profilePhoto;
                    avatarImage.alt = '';
                    avatar.append(avatarImage);
                } else {
                    avatar.textContent = post.anonymous ? 'A' : (post.author || profilePreferences.name || '?').charAt(0).toUpperCase();
                }
                const authorInfo = document.createElement('div');
                const authorName = document.createElement('strong');
                authorName.textContent = post.anonymous ? 'Participante anônima' : (profilePreferences.name || post.author || 'Usuária');
                const date = document.createElement('small');
                date.textContent = post.date || 'agora';
                authorInfo.append(authorName, date);
                const deleteButton = document.createElement('button');
                deleteButton.className = 'perfilPublicacaoExcluir';
                deleteButton.type = 'button';
                deleteButton.setAttribute('aria-label', 'Excluir esta publicação');
                deleteButton.title = 'Excluir publicação';
                deleteButton.innerHTML = '<i class="fa-regular fa-trash-can"></i>';
                deleteButton.addEventListener('click', () => {
                    try {
                        const savedCommunity = JSON.parse(localStorage.getItem('eloComunidade_estado_v1') || '{}');
                        const savedPosts = Array.isArray(savedCommunity.posts) ? savedCommunity.posts : [];
                        const updatedPosts = savedPosts.filter((savedPost) => savedPost.id !== post.id);
                        localStorage.setItem('eloComunidade_estado_v1', JSON.stringify({ ...savedCommunity, posts: updatedPosts }));
                        card.remove();
                        if (!list.querySelector('.perfilPublicacaoCard')) {
                            list.innerHTML = '<div class="perfilPublicacoesVazio"><i class="fa-regular fa-heart"></i><h3>Você ainda não publicou</h3><p>Quando você compartilhar algo na comunidade, suas publicações aparecerão aqui.</p></div>';
                        }
                    } catch (error) {
                        console.warn('Não foi possível excluir a publicação.', error);
                        message.textContent = 'Não foi possível excluir a publicação. Tente novamente.';
                    }
                });
                author.append(avatar, authorInfo, deleteButton);
                card.append(author);

                if (post.title) {
                    const postTitle = document.createElement('h3');
                    postTitle.textContent = post.title;
                    card.append(postTitle);
                }
                if (post.text) {
                    const postText = document.createElement('p');
                    postText.textContent = post.text;
                    card.append(postText);
                }
                if (post.image) {
                    const image = document.createElement('img');
                    image.className = 'perfilPublicacaoImagem';
                    image.src = post.image;
                    image.alt = post.title ? `Imagem da publicação: ${post.title}` : 'Imagem da publicação';
                    card.append(image);
                }
                const stats = document.createElement('div');
                stats.className = 'perfilPublicacaoStats';
                stats.innerHTML = `<span><i class="fa-regular fa-heart"></i> ${Number(post.likes) || 0} curtidas</span><span><i class="fa-regular fa-comment"></i> ${Array.isArray(post.comments) ? post.comments.length : 0} comentários</span>`;
                card.append(stats);
                list.append(card);
            });
        }

        dialog.append(header, list);
        modalRoot.replaceChildren(dialog);
        modalRoot.classList.add('perfilPublicacoesOverlay');
        document.body.classList.add('perfilModalAberto');
        closeButton.focus();

        const closeModal = () => {
            modalRoot.replaceChildren();
            modalRoot.classList.remove('perfilPublicacoesOverlay');
            document.body.classList.remove('perfilModalAberto');
            document.querySelector('[data-open-posts]').focus();
            document.removeEventListener('keydown', onKeyDown);
            modalRoot.removeEventListener('click', onBackdropClick);
        };
        const onKeyDown = (event) => {
            if (event.key === 'Escape') closeModal();
        };
        const onBackdropClick = (event) => {
            if (event.target === modalRoot) closeModal();
        };
        closeButton.addEventListener('click', closeModal);
        modalRoot.addEventListener('click', onBackdropClick);
        document.addEventListener('keydown', onKeyDown);
    };

    document.querySelector('[data-open-posts]').addEventListener('click', openPostsModal);
    document.querySelector('[data-logout-profile]').addEventListener('click', () => window.EloAuth.endSession());

    const setEditing = (editing) => {
        isEditing = editing;
        document.body.classList.toggle('perfilEmEdicao', editing);
        editableControls.forEach((control) => { control.disabled = !editing; });
        profileInputs.forEach((input) => {
            if (editing) input.removeAttribute('readonly');
            else input.setAttribute('readonly', '');
        });
        editButton.innerHTML = editing
            ? '<i class="fa-regular fa-floppy-disk"></i> Salvar perfil'
            : '<i class="fa-regular fa-pen-to-square"></i> Editar meu perfil';
    };

    setEditing(false);

    if (fromEmergencyRegistration) {
        setEditing(true);
        message.textContent = 'Cadastre o contato de confiança para concluir o alerta de emergência. Ao salvar, você voltará ao fluxo.';
        window.requestAnimationFrame(() => {
            document.querySelector('.contatoConfianca').scrollIntoView({ behavior: 'smooth', block: 'center' });
            contactInputs[0].focus({ preventScroll: true });
        });
    }

    professionSelect.addEventListener('change', () => {
        if (professionSelect.value === PROFESSION_WITHHELD) professionPrivacy.checked = true;
    });

    editButton.addEventListener('click', () => {
        const wasEditing = isEditing;
        if (wasEditing) {
            try {
                profilePreferences = window.EloAuth.saveProfile({
                    name: profileInputs[0].value.trim(),
                    email: profileInputs[1].value.trim(),
                    phone: profileInputs[2].value.trim(),
                    city: citySelect.value,
                    profession: professionSelect.value,
                    hideProfession: professionPrivacy.checked || professionSelect.value === PROFESSION_WITHHELD
                });
                syncProfileIdentity();
            } catch (error) {
                console.warn('Não foi possível salvar a preferência de privacidade.', error);
            }
        }
        setEditing(!isEditing);
        if (wasEditing) message.textContent = 'Perfil atualizado nesta sessão.';
    });

    document.querySelector('#inputFoto').addEventListener('change', async (event) => {
        const file = event.target.files[0];
        if (!file) return;
        try {
            let photoData;
            if (window.createImageBitmap) {
                const bitmap = await createImageBitmap(file);
                const scale = Math.min(1, 512 / Math.max(bitmap.width, bitmap.height));
                const canvas = document.createElement('canvas');
                canvas.width = Math.max(1, Math.round(bitmap.width * scale));
                canvas.height = Math.max(1, Math.round(bitmap.height * scale));
                canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
                bitmap.close();
                photoData = canvas.toDataURL('image/jpeg', 0.82);
            } else {
                photoData = await new Promise((resolve, reject) => {
                    const reader = new FileReader();
                    reader.onload = () => resolve(reader.result);
                    reader.onerror = reject;
                    reader.readAsDataURL(file);
                });
            }
            profilePreferences = { ...profilePreferences, profilePhoto: photoData };
            profilePreferences = window.EloAuth.saveProfile({ profilePhoto: photoData });
            document.querySelector('#fotoPerfil').innerHTML = `<img src="${photoData}" alt="Foto de perfil">`;
            syncProfileIdentity();
            message.textContent = 'Foto de perfil atualizada.';
        } catch (error) {
            console.warn('Não foi possível salvar a foto de perfil.', error);
            message.textContent = 'Não foi possível salvar a foto. Tente uma imagem menor.';
        }
    });

    document.querySelector('[data-add-contact]').addEventListener('click', () => {
        if (!isEditing) return;
        const [nomeContato, telefoneContato, emailContato] = contactInputs.map((field) => field.value.trim());
        if (contactInputs.some((field) => !field.value.trim()) || !contactInputs[2].checkValidity()) {
            message.textContent = contactInputs[2].value.trim() && !contactInputs[2].checkValidity()
                ? 'Informe um endereço de e-mail válido para o contato.'
                : 'Preencha nome, telefone e e-mail do contato.';
            message.style.color = '#9a244a';
            (contactInputs.find((field) => !field.value.trim()) || contactInputs[2])?.focus();
            return;
        }
        try {
            profilePreferences = window.EloAuth.saveProfile({
                trustedContact: { name: nomeContato, phone: telefoneContato, email: emailContato }
            });
            message.style.color = '#5e8248';
            message.textContent = `Contato de confiança ${nomeContato} salvo neste navegador.`;

            if (fromEmergencyRegistration) {
                let draft = null;
                try { draft = JSON.parse(sessionStorage.getItem(emergencyDraftKey) || 'null'); } catch (error) { draft = null; }
                if (draft?.confirmed && Date.now() - draft.createdAt <= 15 * 60 * 1000) {
                    window.location.assign('DashboardProtecao.html?retomarEmergencia=1');
                } else {
                    sessionStorage.removeItem(emergencyDraftKey);
                }
            }
        } catch (error) {
            console.error('Não foi possível salvar o contato de confiança.', error);
            message.style.color = '#9a244a';
            message.textContent = 'Não foi possível salvar o contato. Verifique o armazenamento do navegador e tente novamente.';
        }
    });

    form.addEventListener('submit', (event) => event.preventDefault());
    const addDocument = (kind, file) => {
        if (!file || !isEditing) return;
        const card = document.querySelector(`[data-document-card="${kind}"]`);
        const emptyState = card.querySelector('.estadoVazioDocumento');
        const preview = card.querySelector('.documentoPreview');
        const link = card.querySelector('.linkDocumento');
        const fileUrl = URL.createObjectURL(file);

        emptyState.hidden = true;
        preview.hidden = false;
        preview.replaceChildren();
        if (file.type.startsWith('image/')) {
            const image = document.createElement('img');
            image.src = fileUrl;
            image.alt = `Prévia do arquivo ${file.name}`;
            preview.append(image);
        } else {
            const fileIcon = document.createElement('div');
            fileIcon.className = 'iconeArquivo';
            fileIcon.innerHTML = `<i class="fa-regular fa-file-pdf"></i><span>${file.name}</span>`;
            preview.append(fileIcon);
        }
        link.href = fileUrl;
        link.download = file.name;
        link.hidden = false;
        message.textContent = `${file.name} adicionado ao perfil.`;
    };

    document.querySelector('#arquivoDiploma').addEventListener('change', (event) => addDocument('diploma', event.target.files[0]));
    document.querySelector('#arquivoCurriculo').addEventListener('change', (event) => addDocument('curriculo', event.target.files[0]));
})();
