(() => {
    const form = document.querySelector('#formPerfil');
    const editButton = document.querySelector('[data-edit-profile]');
    const profileInputs = [...document.querySelectorAll('.camposIdentificacao input')];
    const editableControls = [...form.querySelectorAll('input, select, [data-add-contact]')];
    const message = document.querySelector('.mensagemPerfil');
    const modalRoot = document.querySelector('#perfilModalRoot');
    let isEditing = false;

    const openPostsModal = () => {
        let posts = [];
        try {
            const community = JSON.parse(localStorage.getItem('eloComunidade_estado_v1') || '{}');
            posts = Array.isArray(community.posts) ? community.posts : [];
        } catch (error) {
            console.warn('Não foi possível carregar as publicações salvas.', error);
        }
        const ownPosts = posts.filter((post) => post.ownerId === 'ana-beatriz' || (!post.anonymous && post.author === 'Ana Beatriz'));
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
                avatar.textContent = post.anonymous ? 'A' : (post.author || 'Ana Beatriz').charAt(0).toUpperCase();
                const authorInfo = document.createElement('div');
                const authorName = document.createElement('strong');
                authorName.textContent = post.anonymous ? 'Participante anônima' : (post.author || 'Ana Beatriz');
                const date = document.createElement('small');
                date.textContent = post.date || 'agora';
                authorInfo.append(authorName, date);
                author.append(avatar, authorInfo);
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

    editButton.addEventListener('click', () => {
        const wasEditing = isEditing;
        setEditing(!isEditing);
        if (wasEditing) message.textContent = 'Perfil atualizado nesta sessão.';
    });

    document.querySelector('#inputFoto').addEventListener('change', (event) => {
        const file = event.target.files[0];
        if (!file) return;
        const imageUrl = URL.createObjectURL(file);
        document.querySelector('#fotoPerfil').innerHTML = `<img src="${imageUrl}" alt="Foto de Ana Beatriz">`;
    });

    document.querySelector('[data-add-contact]').addEventListener('click', () => {
        if (!isEditing) return;
        const fields = [...document.querySelectorAll('.camposContato input')];
        if (fields.some((field) => !field.value.trim())) {
            message.textContent = 'Preencha nome, telefone e e-mail do contato.';
            message.style.color = '#9a244a';
            fields.find((field) => !field.value.trim())?.focus();
            return;
        }
        message.style.color = '#5e8248';
        message.textContent = `Contato de confiança ${fields[0].value.trim()} adicionado.`;
        fields.forEach((field) => { field.value = ''; });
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
