const {
    BACKUP_VERSION, MAX_BACKUP_BYTES, PRIORITIES,
    normalizeUrl, formatTime, elapsedSeconds, shortTitle, sanitizeItem, sanitizeLists, parseBackup,
} = window.KeyMarkCore;

const LS_LINKS_KEY = 'cofreDeLinks';
const LS_TRASH_KEY = 'cofreDeLinksTrash';
const LS_THEME_KEY = 'cofreDeLinksTheme';

const TRASH_LIMIT = 10;
const TRASH_VISIBLE = 5;
const TIMER_SAVE_MS = 5000;

const PRIORITY_LABELS = {
    low: 'Prioridade: Baixa (Padrão)',
    medium: 'Prioridade: Média (Azul) 📌',
    high: 'Prioridade: ALTA (Vermelho) ⭐',
};

document.addEventListener('DOMContentLoaded', () => {

    // ----- 1. ELEMENTOS E ESTADO -----

    const byId = (id) => document.getElementById(id);

    const linkInput = byId('link-input');
    const aliasInput = byId('alias-input');
    const timeEstimateInput = byId('time-estimate-input');
    const priorityBtn = byId('priority-btn');
    const vaultDisplay = byId('vault-display');
    const vaultTitle = byId('vault-title');
    const importFile = byId('import-file');
    const themeToggleBtn = byId('theme-toggle-btn');
    const statusMessage = byId('status-message');
    const trashList = byId('trash-list');
    const trashModal = byId('trash-modal');
    const confirmModal = byId('confirm-modal');
    const editTitleModal = byId('edit-title-modal');
    const newAliasInput = byId('new-alias-input');
    const editError = byId('edit-error');
    const filterButtons = document.querySelectorAll('.filter-btn');
    const lists = { read: byId('read-list'), watch: byId('watch-list'), try: byId('try-list') };

    let links = [];
    let trashBin = [];
    let currentPriority = 'low';
    let currentFilter = { status: 'all', term: '' };
    let linkToEditId = null;
    let onConfirm = null;
    let statusTimeout = null;

    // Momento em que o trecho atual do timer começou. Fica só em memória:
    // o tempo com a página fechada não conta.
    let runningSince = null;
    let timerInterval = null;
    let lastTimerSave = 0;


    // ----- 2. PERSISTÊNCIA -----

    function readList(key) {
        const saved = localStorage.getItem(key);
        if (!saved) return [];
        try {
            const parsed = JSON.parse(saved);
            if (Array.isArray(parsed)) return parsed;
        } catch { /* tratado abaixo */ }

        // Guarda o original antes que o próximo salvamento o substitua.
        localStorage.setItem(`${key}_corrompido`, saved);
        showStatus('Parte dos dados salvos estava corrompida e não pôde ser lida.');
        return [];
    }

    function write(key, value) {
        try {
            localStorage.setItem(key, value);
            return true;
        } catch (error) {
            console.error('Erro ao salvar no navegador:', error);
            showStatus('Não foi possível salvar: o armazenamento do navegador está cheio ou bloqueado.');
            return false;
        }
    }

    function saveLinks() {
        commitTimer();
        return write(LS_LINKS_KEY, JSON.stringify(links));
    }

    function saveTrash() {
        return write(LS_TRASH_KEY, JSON.stringify(trashBin));
    }

    function showStatus(message) {
        clearTimeout(statusTimeout);
        statusMessage.textContent = message;
        statusTimeout = setTimeout(() => { statusMessage.textContent = ''; }, 6000);
    }


    // ----- 3. TEMA -----

    function applyTheme(theme) {
        const isLight = theme === 'light';
        document.body.classList.toggle('light-mode', isLight);
        themeToggleBtn.textContent = isLight ? 'Mudar para Modo Escuro 🌙' : 'Mudar para Modo Claro ☀️';
    }

    function toggleTheme() {
        const theme = document.body.classList.contains('light-mode') ? 'dark' : 'light';
        applyTheme(theme);
        write(LS_THEME_KEY, theme);
    }


    // ----- 4. MODAIS (<dialog> cuida de Esc, foco preso e devolução do foco) -----

    function askConfirm({ title, message, confirmLabel, action }) {
        byId('confirm-title').textContent = title;
        byId('confirm-text').textContent = message;
        byId('confirm-action-btn').textContent = confirmLabel;
        onConfirm = action;
        confirmModal.showModal();
    }

    document.querySelectorAll('dialog').forEach((dialog) => {
        dialog.addEventListener('click', (event) => {
            if (event.target === dialog || event.target.closest('[data-close]')) dialog.close();
        });
    });

    byId('confirm-action-btn').addEventListener('click', () => {
        const action = onConfirm;
        confirmModal.close();
        action();
    });


    // ----- 5. EXPORTAR / IMPORTAR -----

    function exportLinks() {
        commitTimer();
        const exportedAt = new Date().toISOString();
        const data = { version: BACKUP_VERSION, exportedAt, links, trash: trashBin };
        const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));

        const a = document.createElement('a');
        a.href = url;
        a.download = `cofre_de_links_backup_${exportedAt.slice(0, 10).replace(/-/g, '')}.json`;
        a.click();
        URL.revokeObjectURL(url);
    }

    async function importLinks() {
        const file = importFile.files[0];
        importFile.value = ''; // permite escolher o mesmo arquivo de novo
        if (!file) return;

        let backup;
        try {
            if (file.size > MAX_BACKUP_BYTES) throw new Error('O arquivo passa do limite de 5 MB.');
            backup = parseBackup(await file.text());
        } catch (error) {
            showStatus(`${error.message} Nada foi alterado.`);
            return;
        }

        const trashText = backup.trash ? ` A lixeira (${trashBin.length}) também será substituída (${backup.trash.length}).` : '';
        const skippedText = backup.skipped ? ` Itens inválidos ignorados: ${backup.skipped}.` : '';
        askConfirm({
            title: '⚠️ Substituir seus dados?',
            message: `Itens atuais que serão apagados: ${links.length}. Itens no arquivo: ${backup.links.length}.`
                + `${trashText}${skippedText} Para guardar os atuais, cancele e exporte antes.`,
            confirmLabel: 'Substituir tudo',
            action: () => replaceData(backup),
        });
    }

    function replaceData(backup) {
        commitTimer();
        const previous = { links, trashBin };

        // Sem lixeira no arquivo, a atual continua; os IDs são conferidos em conjunto.
        [links, trashBin] = sanitizeLists(backup.links, backup.trash ?? trashBin);
        stopTimer();

        if (!saveLinks() || !saveTrash()) {
            ({ links, trashBin } = previous);
            saveLinks();
            saveTrash();
            resumeTimer();
            return;
        }
        renderLinks();
        showStatus(`Dados importados: ${links.length} item(ns).`);
    }


    // ----- 6. RENDERIZAÇÃO (só textContent: os dados nunca viram HTML) -----

    function element(tag, className, textContent = '') {
        const el = document.createElement(tag);
        el.className = className;
        el.textContent = textContent;
        return el;
    }

    function actionButton(link, action, className, icon, label) {
        const button = element('button', className, `${icon} ${label}`);
        button.type = 'button';
        button.dataset.action = action;
        button.setAttribute('aria-label', `${label}: ${link.title}`);
        return button;
    }

    function createContent(link, editable) {
        const content = element('div', 'link-content');

        if (link.isUrl) {
            const a = element('a', '', link.title);
            a.href = link.content;
            a.target = '_blank';
            a.rel = 'noopener noreferrer';
            content.classList.add('is-url');
            content.append(a);
            return content;
        }

        content.textContent = link.content;
        if (editable) {
            try {
                content.contentEditable = 'plaintext-only';
            } catch {
                content.contentEditable = 'true';
            }
            content.setAttribute('role', 'textbox');
            content.setAttribute('aria-multiline', 'true');
            content.setAttribute('aria-label', 'Editar nota');
            content.addEventListener('blur', () => editNote(link, content));
        }
        return content;
    }

    function createListItem(link, inTrash) {
        const li = document.createElement('li');
        li.dataset.id = link.id;
        if (link.priority !== 'low') li.classList.add(`${link.priority}-priority`);
        li.classList.toggle('completed', link.completed);
        li.append(createContent(link, !inTrash));

        const actions = element('div', 'link-actions');

        if (inTrash) {
            actions.append(
                actionButton(link, 'restore', 'btn-restore', '↩️', 'Restaurar'),
                actionButton(link, 'permanent-delete', 'btn-permanent-delete', '❌', 'Remover'),
            );
            li.append(actions);
            return li;
        }

        li.classList.toggle('timer-running', link.timerRunning);
        const showTimer = link.timerRunning || link.timerControlsVisible;

        if (showTimer) {
            const info = element('div', 'time-info-group');
            if (link.estimatedTime) info.append(element('span', 'time-estimate', `⏱️ Est: ${link.estimatedTime}`));
            const time = element('span', 'timer-display', formatTime(currentSeconds(link)));
            time.dataset.timerId = link.id;
            info.append(time);
            li.append(info);

            actions.append(link.timerRunning
                ? actionButton(link, 'pause-timer', 'btn-timer', '⏸️', 'Pausar')
                : actionButton(link, 'start-timer', 'btn-timer', '▶️', 'Iniciar'));
            actions.append(actionButton(link, 'reset-timer', 'btn-timer-reset', '↩️', 'Resetar'));
            if (!link.timerRunning) {
                actions.append(actionButton(link, 'toggle-timer-controls', 'btn-cancel', '❌', 'Fechar'));
            }
        }

        if (link.isUrl) actions.append(actionButton(link, 'edit-title', 'btn-edit-title', '✏️', 'Título'));

        const done = actionButton(link, 'toggle', 'btn-done', '✅', 'Concluído');
        done.setAttribute('aria-pressed', String(link.completed));
        actions.append(done, actionButton(link, 'confirm-delete', 'btn-delete', '🗑️', 'Excluir'));

        if ((link.estimatedTime || link.currentTimer > 0) && !showTimer) {
            actions.append(actionButton(link, 'toggle-timer-controls', 'btn-config-timer', '⚙️', 'Controles Timer'));
        }

        li.append(actions);
        return li;
    }

    function getVisibleLinks() {
        const term = currentFilter.term.toLowerCase();

        return links
            .filter((link) => currentFilter.status === 'all' || link.completed === (currentFilter.status === 'done'))
            .filter((link) => link.content.toLowerCase().includes(term) || link.title.toLowerCase().includes(term))
            .sort((a, b) => PRIORITIES.indexOf(b.priority) - PRIORITIES.indexOf(a.priority)
                || Number(b.timerRunning) - Number(a.timerRunning));
    }

    function renderLinks() {
        Object.values(lists).forEach((list) => list.replaceChildren());
        getVisibleLinks().forEach((link) => lists[link.category].append(createListItem(link, false)));
    }

    function renderTrash() {
        const items = trashBin.slice(-TRASH_VISIBLE).reverse().map((link) => createListItem(link, true));
        trashList.replaceChildren(...(items.length ? items : [element('li', 'empty-trash', 'A lixeira está vazia.')]));
    }

    // A lista é redesenhada a cada ação; sem isto o foco do teclado se perderia.
    function focusItem(id, ...actions) {
        const li = vaultDisplay.querySelector(`li[data-id="${id}"]`);
        const target = actions.map((action) => li?.querySelector(`[data-action="${action}"]`)).find(Boolean);
        (target ?? vaultTitle).focus();
    }


    // ----- 7. AÇÕES -----

    function updatePriorityButton() {
        priorityBtn.className = `priority-${currentPriority}`;
        priorityBtn.textContent = PRIORITY_LABELS[currentPriority];
    }

    function addLink(category) {
        const content = linkInput.value.trim();
        if (!content) {
            showStatus('Cole um link ou digite uma nota.');
            linkInput.focus();
            return;
        }

        const isUrl = normalizeUrl(content) !== '';
        const item = sanitizeItem({
            content,
            category,
            isUrl,
            title: isUrl ? aliasInput.value : '',
            priority: currentPriority,
            estimatedTime: timeEstimateInput.value,
        });
        item.id = Math.max(Date.now(), ...[...links, ...trashBin].map((link) => link.id + 1));
        links.push(item);

        linkInput.value = '';
        aliasInput.value = '';
        timeEstimateInput.value = '';
        currentPriority = 'low';
        updatePriorityButton();
        saveLinks();
        renderLinks();
    }

    function editNote(link, element) {
        const content = element.innerText.trim();
        if (!content) {
            element.textContent = link.content;
            return;
        }
        if (content === link.content) return;
        link.content = content;
        link.title = shortTitle(content);
        saveLinks();
    }

    function openEditModal(link) {
        linkToEditId = link.id;
        newAliasInput.value = link.title;
        editError.textContent = '';
        editTitleModal.showModal();
    }

    function saveNewTitle(event) {
        event.preventDefault();
        const title = newAliasInput.value.trim();
        if (!title) {
            editError.textContent = 'O título não pode ser vazio.';
            newAliasInput.focus();
            return;
        }

        const link = links.find((item) => item.id === linkToEditId);
        if (link) {
            link.title = title;
            saveLinks();
            renderLinks();
        }
        editTitleModal.close();
        focusItem(linkToEditId, 'edit-title');
    }

    function deleteLink(link) {
        if (link.timerRunning) pauseTimer();
        links = links.filter((item) => item !== link);
        trashBin = [...trashBin, link].slice(-TRASH_LIMIT);
        saveLinks();
        saveTrash();
        renderLinks();
        vaultTitle.focus();
        showStatus('Item enviado para a lixeira.');
    }

    const itemActions = {
        'toggle': (link) => { link.completed = !link.completed; },
        'start-timer': (link) => startTimer(link),
        'pause-timer': () => pauseTimer(),
        'reset-timer': (link) => {
            if (link.timerRunning) pauseTimer();
            link.currentTimer = 0;
            link.timerControlsVisible = false;
        },
        'toggle-timer-controls': (link) => { link.timerControlsVisible = !link.timerControlsVisible; },
    };

    vaultDisplay.addEventListener('click', (event) => {
        const action = event.target.closest('[data-action]')?.dataset.action;
        const id = Number(event.target.closest('li')?.dataset.id);
        const link = links.find((item) => item.id === id);
        if (!action || !link) return;

        if (action === 'edit-title') return openEditModal(link);
        if (action === 'confirm-delete') {
            return askConfirm({
                title: '⚠️ Confirmação de Exclusão',
                message: 'Você tem certeza que deseja enviar este item para a lixeira?',
                confirmLabel: 'Sim, Enviar para Lixeira',
                action: () => deleteLink(link),
            });
        }

        itemActions[action](link);
        saveLinks();
        renderLinks();
        focusItem(id, action, 'pause-timer', 'start-timer', 'toggle-timer-controls', 'toggle');
    });

    trashModal.addEventListener('click', (event) => {
        const action = event.target.closest('[data-action]')?.dataset.action;
        const id = Number(event.target.closest('li')?.dataset.id);
        const link = trashBin.find((item) => item.id === id);
        if (!action || !link) return;

        trashBin = trashBin.filter((item) => item !== link);
        if (action === 'restore') {
            link.completed = false;
            link.timerRunning = false;
            links.push(link);
            saveLinks();
            renderLinks();
        }
        saveTrash();
        renderTrash();
        byId('close-trash-btn').focus();
    });


    // ----- 8. TIMER (calculado pelo relógio, não pela contagem de ticks) -----

    const runningLink = () => links.find((link) => link.timerRunning);

    function currentSeconds(link) {
        return link.timerRunning && runningSince !== null
            ? elapsedSeconds(link.currentTimer, runningSince, Date.now())
            : link.currentTimer;
    }

    // Soma o trecho em andamento ao total salvo e recomeça a contar daqui.
    function commitTimer() {
        const link = runningLink();
        if (!link || runningSince === null) return;
        const now = Date.now();
        link.currentTimer = elapsedSeconds(link.currentTimer, runningSince, now);
        runningSince = now;
        lastTimerSave = now;
    }

    function tick() {
        const link = runningLink();
        if (!link) return stopTimer();

        const display = vaultDisplay.querySelector(`[data-timer-id="${link.id}"]`);
        if (display) display.textContent = formatTime(currentSeconds(link));
        if (Date.now() - lastTimerSave >= TIMER_SAVE_MS) saveLinks();
    }

    function stopTimer() {
        clearInterval(timerInterval);
        timerInterval = null;
        runningSince = null;
    }

    function resumeTimer() {
        stopTimer();
        if (!runningLink()) return;
        runningSince = lastTimerSave = Date.now();
        timerInterval = setInterval(tick, 1000);
    }

    function pauseTimer() {
        commitTimer();
        const link = runningLink();
        if (link) link.timerRunning = false;
        stopTimer();
    }

    function startTimer(link) {
        pauseTimer(); // só um timer por vez
        link.timerRunning = true;
        link.timerControlsVisible = true;
        resumeTimer();
    }

    function saveRunningTimer() {
        if (runningLink()) saveLinks();
    }


    // ----- 9. EVENTOS E INICIALIZAÇÃO -----

    document.querySelectorAll('.save-btn').forEach((button) => {
        button.addEventListener('click', () => addLink(button.dataset.category));
    });

    priorityBtn.addEventListener('click', () => {
        currentPriority = PRIORITIES[(PRIORITIES.indexOf(currentPriority) + 1) % PRIORITIES.length];
        updatePriorityButton();
    });

    byId('search-input').addEventListener('input', (event) => {
        currentFilter.term = event.target.value.trim();
        renderLinks();
    });

    filterButtons.forEach((button) => {
        button.addEventListener('click', () => {
            currentFilter.status = button.dataset.filter;
            filterButtons.forEach((other) => {
                other.classList.toggle('active', other === button);
                other.setAttribute('aria-pressed', String(other === button));
            });
            renderLinks();
        });
    });

    themeToggleBtn.addEventListener('click', toggleTheme);
    byId('export-btn').addEventListener('click', exportLinks);
    byId('import-btn').addEventListener('click', () => importFile.click());
    importFile.addEventListener('change', importLinks);
    byId('edit-title-form').addEventListener('submit', saveNewTitle);
    byId('open-trash-btn').addEventListener('click', () => {
        renderTrash();
        trashModal.showModal();
    });

    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') saveRunningTimer();
    });
    window.addEventListener('pagehide', saveRunningTimer);

    applyTheme(localStorage.getItem(LS_THEME_KEY));
    [links, trashBin] = sanitizeLists(readList(LS_LINKS_KEY), readList(LS_TRASH_KEY));
    updatePriorityButton();
    resumeTimer();
    renderLinks();
});
