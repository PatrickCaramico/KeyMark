const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../assets/JS/core.js');

const backup = (links, extra = {}) => JSON.stringify({ links, ...extra });

test('só trata como URL quando o texto inteiro é http(s)', () => {
    assert.equal(core.normalizeUrl(' https://a.com/x?y=1 '), 'https://a.com/x?y=1');
    assert.equal(core.normalizeUrl('http://localhost:3000'), 'http://localhost:3000');
    assert.equal(core.normalizeUrl('www.exemplo.com'), 'https://www.exemplo.com');
    for (const value of [
        'ver https://a.com depois', 'https://a.com https://b.com', 'www.', 'www.exemplo', 'exemplo.com',
        'javascript:alert(1)', 'JaVaScRiPt:alert(1)', 'java\nscript:alert(1)', 'data:text/html,x', 'https://', '',
    ]) {
        assert.equal(core.normalizeUrl(value), '', value);
    }
});

test('formata o tempo com horas a partir de 60 minutos', () => {
    assert.equal(core.formatTime(0), '00:00');
    assert.equal(core.formatTime(3599.9), '59:59');
    assert.equal(core.formatTime(3600), '01:00:00');
    assert.equal(core.formatTime(3661), '01:01:01');
});

test('tempo decorrido vem do relógio e nunca diminui', () => {
    assert.equal(core.elapsedSeconds(10, 1000, 61000), 70);
    assert.equal(core.elapsedSeconds(10, 1000, 500), 10);
});

test('link com esquema perigoso vira nota', () => {
    const item = core.sanitizeItem({ id: 1, isUrl: true, content: 'javascript:alert(1)', title: 'clique' });
    assert.equal(item.isUrl, false);
});

test('coage tipos e só aceita categorias e prioridades conhecidas', () => {
    const item = core.sanitizeItem({
        id: 'x', content: 'nota', title: {}, category: '__proto__', priority: 'x" onclick="y',
        completed: 'sim', currentTimer: '<b>', estimatedTime: ['1h'], timerRunning: 1, extra: 'ignorado',
    });
    assert.deepEqual({ ...item, id: 0 }, {
        id: 0, content: 'nota', isUrl: false, title: 'nota', category: 'read', priority: 'low', completed: false,
        estimatedTime: '', currentTimer: 0, timerRunning: false, timerControlsVisible: false,
    });
});

test('dados válidos passam intactos', () => {
    const item = {
        id: 1700000000000, content: 'https://a.com', isUrl: true, title: 'A <b>', category: 'try', priority: 'high',
        completed: true, estimatedTime: '5 min', currentTimer: 90, timerRunning: false, timerControlsVisible: true,
    };
    assert.deepEqual(core.parseBackup(backup([item], { trash: [], version: 1 })), { links: [item], trash: [], skipped: 0 });
});

test('IDs repetidos ou inválidos são regenerados, inclusive entre lista e lixeira', () => {
    const { links, trash } = core.parseBackup(backup(
        [{ id: 1, content: 'a' }, { id: 1, content: 'b' }, { content: 'c' }, { id: -5, content: 'd' }],
        { trash: [{ id: 1, content: 'e' }] },
    ));
    const ids = [...links, ...trash].map((item) => item.id);
    assert.equal(new Set(ids).size, 5);
    assert.equal(ids[0], 1);
    assert.ok(ids.every((id) => Number.isSafeInteger(id) && id > 0));
});

test('importação para os timers; dados locais mantêm no máximo um ativo', () => {
    const items = [{ id: 1, content: 'a', timerRunning: true }, { id: 2, content: 'b', timerRunning: true }];
    assert.ok(core.parseBackup(backup(items)).links.every((item) => !item.timerRunning));
    assert.deepEqual(core.sanitizeLists(items)[0].map((item) => item.timerRunning), [true, false]);
});

test('conta itens descartados e distingue lixeira ausente de vazia', () => {
    const result = core.parseBackup(backup([{ id: 1, content: 'a' }, null, 'x', { id: 2 }]));
    assert.equal(result.links.length, 1);
    assert.equal(result.skipped, 3);
    assert.equal(result.trash, null);
});

test('recusa arquivos que não são backup', () => {
    for (const json of ['{', 'null', '[]', '{}', '{"links":{}}', '{"links":[],"trash":5}', '{"links":[],"version":2}', '{"links":[null]}']) {
        assert.throws(() => core.parseBackup(json), Error, json);
    }
});
