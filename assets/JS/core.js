// Regras sem DOM, para poderem ser testadas no Node.
(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    else root.KeyMarkCore = api;
})(typeof self !== 'undefined' ? self : this, function () {
    const BACKUP_VERSION = 1;
    const MAX_BACKUP_BYTES = 5 * 1024 * 1024;
    const CATEGORIES = ['read', 'watch', 'try'];
    const PRIORITIES = ['low', 'medium', 'high'];

    // Devolve a URL pronta para href, ou '' se o texto inteiro não for uma URL http(s).
    function normalizeUrl(text) {
        const value = String(text).trim();
        if (/\s/.test(value)) return '';

        const candidate = /^www\.[^.]+\../i.test(value) ? `https://${value}` : value;
        if (!/^https?:\/\//i.test(candidate)) return '';

        try {
            return new URL(candidate).hostname ? candidate : '';
        } catch {
            return '';
        }
    }

    // MM:SS até 1 hora; HH:MM:SS a partir daí.
    function formatTime(totalSeconds) {
        const total = Math.floor(totalSeconds);
        const pad = (n) => String(n).padStart(2, '0');
        const hours = Math.floor(total / 3600);
        const rest = `${pad(Math.floor((total % 3600) / 60))}:${pad(total % 60)}`;
        return hours > 0 ? `${pad(hours)}:${rest}` : rest;
    }

    function elapsedSeconds(savedSeconds, startedAt, now) {
        return savedSeconds + Math.max(0, now - startedAt) / 1000;
    }

    function shortTitle(content) {
        return content.length > 50 ? `${content.slice(0, 50)}...` : content;
    }

    const text = (value) => (typeof value === 'string' || typeof value === 'number' ? String(value).trim() : '');

    // Converte um item salvo ou importado para um formato conhecido. null = item inválido.
    function sanitizeItem(raw) {
        if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return null;

        const original = text(raw.content);
        if (!original) return null;

        const url = raw.isUrl === false ? '' : normalizeUrl(original);
        const seconds = Number(raw.currentTimer);

        return {
            id: Number.parseInt(raw.id, 10),
            content: url || original,
            isUrl: url !== '',
            title: text(raw.title) || shortTitle(original),
            category: CATEGORIES.includes(raw.category) ? raw.category : 'read',
            priority: PRIORITIES.includes(raw.priority) ? raw.priority : 'low',
            completed: raw.completed === true,
            estimatedTime: text(raw.estimatedTime),
            currentTimer: Number.isFinite(seconds) && seconds > 0 ? seconds : 0,
            timerRunning: raw.timerRunning === true,
            timerControlsVisible: raw.timerControlsVisible === true,
        };
    }

    // Limpa as listas e garante IDs únicos entre todas elas, com no máximo um timer ativo.
    function sanitizeLists(...lists) {
        const used = new Set();
        let running = false;
        let candidate = Date.now();

        return lists.map((list) => list.map(sanitizeItem).filter(Boolean).map((item) => {
            if (!Number.isSafeInteger(item.id) || item.id <= 0 || used.has(item.id)) {
                while (used.has(candidate)) candidate++;
                item.id = candidate;
            }
            used.add(item.id);

            if (running) item.timerRunning = false;
            running = running || item.timerRunning;
            return item;
        }));
    }

    // Lê um backup sem alterar nada. Lança Error com mensagem para o usuário se for inválido.
    // trash é null quando o arquivo não traz lixeira.
    function parseBackup(json) {
        let data;
        try {
            data = JSON.parse(json);
        } catch {
            throw new Error('O arquivo não é um JSON válido.');
        }

        const validTrash = data?.trash === undefined || Array.isArray(data.trash);
        if (!Array.isArray(data?.links) || !validTrash) {
            throw new Error('O arquivo não parece ser um backup do KeyMark.');
        }
        // Backups antigos não têm versão e usam o mesmo formato da versão 1.
        if (data.version !== undefined && data.version !== BACKUP_VERSION) {
            throw new Error('Este backup foi criado por uma versão diferente do KeyMark.');
        }

        const [links, trash] = sanitizeLists(data.links, data.trash ?? []);
        if (data.links.length > 0 && links.length === 0) {
            throw new Error('Nenhum item do arquivo é válido.');
        }
        links.forEach((item) => { item.timerRunning = false; });
        trash.forEach((item) => { item.timerRunning = false; });

        return { links, trash: data.trash ? trash : null, skipped: data.links.length - links.length };
    }

    return {
        BACKUP_VERSION, MAX_BACKUP_BYTES, PRIORITIES,
        normalizeUrl, formatTime, elapsedSeconds, shortTitle, sanitizeItem, sanitizeLists, parseBackup,
    };
});
