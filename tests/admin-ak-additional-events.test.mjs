import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import ts from 'typescript';

const plain = value => JSON.parse(JSON.stringify(value));
const nodes = tree => !tree || typeof tree !== 'object' ? []
  : Array.isArray(tree) ? tree.flatMap(nodes) : [tree, ...nodes(tree.props?.children)];
const textContent = tree => tree == null || typeof tree === 'boolean' ? ''
  : Array.isArray(tree) ? tree.map(textContent).join(' ')
    : typeof tree === 'object' ? textContent(tree.props?.children) : String(tree);
const button = (tree, label) => nodes(tree).find(node => node.type === 'Button' && textContent(node).includes(label));
const event = (overrides = {}) => ({
  nama: 'Pengajian', tanggal: '2026-11-02', waktu: '09.00 - Selesai',
  tempat: 'Rumah Keluarga', alamat: 'Jalan Mawar 1', linkMaps: 'https://maps.example.test/acara', ...overrides,
});
const fields = [
  { name: 'namaAnak', label: 'Nama Anak', type: 'String', required: true, order: 1 },
  { name: 'tanggalAcara', label: 'Tanggal', type: 'String', inputType: 'date', order: 2 },
  { name: 'tempatAcara', label: 'Tempat', type: 'String', order: 3 },
  { name: 'rekening', label: 'Rekening', inputType: 'rekening-list', order: 4 },
];
const originalForm = {
  id: 42, namaAnak: 'Alya', tanggalAcara: '2026-11-01', tempatAcara: 'Rumah Utama',
  rekening: [{ namaRekening: 'Ibu Alya', nomorRekening: '123456789', icon: 'bank' }],
};

// Share a VM as in the existing dialog tests to avoid linked-module collection
// instability on Windows. Only React hooks, visual primitives and I/O are mocked.
let active;
const context = vm.createContext({
  URL, process: { env: { NEXT_PUBLIC_API_URL: 'https://api.example.test' } },
  console: { error() {} }, document: { getElementById: () => null },
});
const mock = values => new vm.SyntheticModule(Object.keys(values), function () {
  for (const [name, value] of Object.entries(values)) this.setExport(name, value);
}, { context });
const compile = async path => new vm.SourceTextModule(ts.transpileModule(
  await readFile(new URL(`../src/${path}`, import.meta.url), 'utf8'), {
    fileName: 'component.jsx',
    compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  }).outputText, { context });
const page = await compile('app/(admin)/admin/list/aqiqah-khitan/[formId]/edit/page.js');
const modal = await compile('components/AdditionalEventsModal.js');
const helpers = await compile('lib/additionalEvents.js');
const uiNames = ['Button', 'Input', 'Label', 'Textarea', 'Select', 'SelectContent', 'SelectItem',
  'SelectTrigger', 'SelectValue', 'Dialog', 'DialogContent', 'DialogHeader', 'DialogTitle',
  'ArrowLeft', 'Loader2', 'Plus', 'Save', 'Trash2', 'BiX'];
const modules = new Map([
  ['react', mock({ default: {}, useState: initial => active.useState(initial),
    useCallback: callback => callback, useEffect: (callback, dependencies) => active.useEffect(callback, dependencies) })],
  ['react/jsx-runtime', mock({ jsx: (type, props) => ({ type, props }), jsxs: (type, props) => ({ type, props }), Fragment: 'Fragment' })],
  ['axios', mock({ default: { get: (...args) => active.get(...args), put: (...args) => active.put(...args) } })],
  ['next/navigation', mock({ useRouter: () => active.router })],
  ['next/link', mock({ default: 'Link' })],
  ['@/components/admin/BankComboBox', mock({ default: 'BankCombobox' })],
  ['@/components/admin/MusicComboBox', mock({ default: 'MusicCombobox' })],
  ['@/components/QuillHtmlEditor.client', mock({ default: 'QuillHtmlEditor' })],
  ['@/components/ui/use-toast', mock({ toast: value => active.notifications.push(value) })],
  ['@/lib/bank', mock({ getBankList: async () => [] })],
  ['@/components/AdditionalEventsModal', modal],
  ['@/lib/additionalEvents', helpers],
]);
await page.link(specifier => {
  if (!modules.has(specifier)) modules.set(specifier, mock(Object.fromEntries(uiNames.map(name => [name, name]))));
  return modules.get(specifier);
});
await page.evaluate();
const AdditionalEventsModal = modal.namespace.default;

async function createEditor({ form = originalForm, formId = '42', getResponse } = {}) {
  const state = [], dependencies = [];
  let stateIndex, effectIndex, pendingEffects;
  const fixture = {
    requests: [], notifications: [], redirects: [], tree: undefined,
    response: async () => ({ data: { success: true } }),
    props: { params: { formId } },
    router: { push: path => fixture.redirects.push(['push', path]), replace: path => fixture.redirects.push(['replace', path]) },
    useState(initial) {
      const index = stateIndex++;
      if (!(index in state)) state[index] = typeof initial === 'function' ? initial() : initial;
      return [state[index], value => { state[index] = typeof value === 'function' ? value(state[index]) : value; }];
    },
    useEffect(callback, next) {
      const index = effectIndex++;
      if (!dependencies[index] || next.some((value, offset) => !Object.is(value, dependencies[index][offset]))) {
        dependencies[index] = next;
        pendingEffects.push(callback);
      }
    },
    async get(...args) {
      fixture.requests.push(['get', ...args]);
      return getResponse ? getResponse(...args) : { data: { form: plain(form), fields: plain(fields), options: {} } };
    },
    async put(...args) {
      fixture.requests.push(['put', ...args]);
      return fixture.response(...args);
    },
    render() {
      active = fixture;
      stateIndex = effectIndex = 0;
      pendingEffects = [];
      fixture.tree = page.namespace.default(fixture.props);
      for (const effect of pendingEffects) effect();
      return fixture.tree;
    },
    async settle() {
      await new Promise(resolve => setImmediate(resolve));
      fixture.render();
    },
    modalProps() { return nodes(fixture.tree).find(node => node.type === AdditionalEventsModal)?.props; },
    modalTree() { return AdditionalEventsModal(fixture.modalProps()); },
    open() {
      const trigger = button(fixture.tree, '+ Atur Acara') || button(fixture.tree, 'Edit Acara');
      assert.ok(trigger, 'Admin event manager is present');
      trigger.props.onClick();
      fixture.render();
    },
    add() {
      button(fixture.modalTree(), '+ Tambah Baris Acara').props.onClick();
      fixture.render();
    },
    change(index, field, value) {
      // Invoke the shared modal's actual input callback and the admin state handler.
      const controls = nodes(fixture.modalTree()).filter(node => ['Input', 'Textarea'].includes(node.type));
      const offset = ['nama', 'tanggal', 'waktu', 'tempat', 'alamat', 'linkMaps'].indexOf(field);
      controls[index * 6 + offset].props.onChange({ target: { value } });
      fixture.render();
    },
    remove(index) {
      nodes(fixture.modalTree()).filter(node => node.props?.['aria-label']?.startsWith('Hapus Acara'))[index].props.onClick();
      fixture.render();
    },
    saveDraft() {
      button(fixture.modalTree(), 'Simpan & Tutup').props.onClick();
      fixture.render();
    },
    async submit() {
      active = fixture;
      await nodes(fixture.tree).find(node => node.type === 'form').props.onSubmit({ preventDefault() {} });
      fixture.render();
    },
    puts() { return fixture.requests.filter(([method]) => method === 'put'); },
  };
  fixture.render();
  await fixture.settle();
  return fixture;
}

test('admin adds multiple events through the shared modal and saves them with unchanged main fields', async () => {
  const editor = await createEditor();
  editor.open();
  assert.equal(editor.modalProps().isOpen, true);
  assert.match(textContent(editor.modalTree()), /Acara\s+2/);
  for (const [field, value] of Object.entries(event({ nama: ' Pengajian ' }))) editor.change(0, field, value);
  editor.add();
  editor.change(1, 'nama', 'Syukuran');
  editor.change(1, 'tempat', 'Aula');
  editor.saveDraft();
  assert.equal(editor.modalProps().isOpen, false);
  assert.equal(editor.puts().length, 0, 'Modal updates the draft until the main form is saved');
  await editor.submit();
  const [, url, payload, options] = editor.puts()[0];
  assert.equal(url, 'https://api.example.test/admin/forms/aqiqah-khitan/42');
  assert.equal(options.withCredentials, true);
  assert.deepEqual(plain(payload), {
    namaAnak: originalForm.namaAnak, tanggalAcara: originalForm.tanggalAcara,
    tempatAcara: originalForm.tempatAcara, rekening: originalForm.rekening,
    additional_events: [event(), event({ nama: 'Syukuran', tanggal: '', waktu: '', tempat: 'Aula', alamat: '', linkMaps: '' })],
  });
  assert.deepEqual(editor.redirects, [['push', '/admin/list/aqiqah-khitan/42?success=true']]);
});

test('saved events reload by invitation and edits/deletions do not mutate fetched data', async () => {
  const form = { ...originalForm, additional_events: [event({ id: 81 }), event({ id: 82, nama: 'Syukuran' })] };
  const snapshot = plain(form);
  const editor = await createEditor({ form });
  assert.deepEqual(plain(editor.modalProps().weddingEvents), form.additional_events);
  editor.open();
  editor.change(1, 'nama', 'Syukuran Keluarga');
  editor.remove(0);
  await editor.submit();
  const payload = plain(editor.puts()[0][2]);
  assert.deepEqual(payload.additional_events, [event({ id: 82, nama: 'Syukuran Keluarga' })]);
  assert.deepEqual(form, snapshot);

  const reloaded = await createEditor({ form: { ...form, ...payload } });
  assert.deepEqual(plain(reloaded.modalProps().weddingEvents), payload.additional_events);
  reloaded.open();
  reloaded.remove(0);
  reloaded.saveDraft();
  await reloaded.submit();
  assert.deepEqual(plain(reloaded.puts()[0][2].additional_events), []);
  assert.equal(reloaded.puts()[0][2].namaAnak, 'Alya');

  const other = await createEditor({ formId: '43', form: { ...originalForm, id: 43, namaAnak: 'Bima' } });
  assert.deepEqual(plain(other.modalProps().weddingEvents), []);
  await other.submit();
  assert.equal(other.puts()[0][1], 'https://api.example.test/admin/forms/aqiqah-khitan/43');
  assert.equal(other.puts()[0][2].namaAnak, 'Bima');
  assert.deepEqual(plain(other.puts()[0][2].additional_events), []);
});

test('incomplete, invalid date, unsafe map URL, and oversized rows stay editable and never submit', async () => {
  for (const [row, expected] of [
    [event({ nama: '' }), /Judul Acara wajib/],
    [event({ tanggal: '2026-02-30' }), /Tanggal Acara/],
    [event({ linkMaps: 'javascript:alert(1)' }), /Link Maps/],
    [event({ alamat: 'a'.repeat(192) }), /maksimal 191/],
  ]) {
    const editor = await createEditor();
    editor.open();
    for (const [field, value] of Object.entries(row)) editor.change(0, field, value);
    editor.saveDraft();
    assert.equal(editor.modalProps().isOpen, true);
    assert.match(textContent(nodes(editor.modalTree()).find(node => node.props?.role === 'alert')), expected);
    await editor.submit();
    assert.equal(editor.puts().length, 0);
    assert.match(editor.modalProps().errorMessage, expected);
    assert.equal(editor.modalProps().weddingEvents[0].alamat, row.alamat);
  }
});

test('blank rows are ignored, optional legacy placeholders normalize, and a fifth event cannot be added', async () => {
  const editor = await createEditor();
  editor.open();
  editor.saveDraft();
  assert.deepEqual(plain(editor.modalProps().weddingEvents), []);
  editor.open();
  editor.change(0, 'nama', 'Pengajian');
  editor.change(0, 'tanggal', '-');
  editor.saveDraft();
  assert.equal(editor.modalProps().weddingEvents[0].tanggal, '');
  editor.open();
  for (let i = 1; i < 4; i++) {
    editor.add();
    editor.change(i, 'nama', `Acara ${i}`);
  }
  assert.equal(button(editor.modalTree(), '+ Tambah Baris Acara'), undefined);
  editor.modalProps().handleAddEvent();
  editor.render();
  assert.equal(editor.modalProps().weddingEvents.length, 4);
  assert.match(helpers.namespace.validateAdditionalEvents(Array.from({ length: 5 }, () => event())), /Maksimal 4/);
});

test('save failures display feedback without losing event drafts and allow a retry', async () => {
  const editor = await createEditor({ form: { ...originalForm, additional_events: [event({ id: 81 })] } });
  editor.response = async () => { throw { response: { status: 500, data: { error: 'Penyimpanan gagal.' } } }; };
  editor.open();
  editor.change(0, 'tempat', 'Aula Baru');
  editor.saveDraft();
  await editor.submit();
  assert.match(textContent(editor.tree), /Penyimpanan gagal/);
  assert.equal(editor.notifications.at(-1).variant, 'destructive');
  assert.equal(editor.modalProps().weddingEvents[0].tempat, 'Aula Baru');
  assert.equal(button(editor.tree, 'Simpan Perubahan').props.disabled, false);
  assert.deepEqual(editor.redirects, []);
  editor.response = async () => ({ data: { success: true } });
  await editor.submit();
  assert.equal(editor.puts().length, 2);
  assert.equal(editor.puts()[1][2].additional_events[0].tempat, 'Aula Baru');
  assert.deepEqual(editor.redirects, [['push', '/admin/list/aqiqah-khitan/42?success=true']]);
});

test('server event validation reopens the modal and correcting a field clears its error', async () => {
  const editor = await createEditor({ form: { ...originalForm, additional_events: [event({ id: 81 })] } });
  editor.response = async () => { throw { response: { status: 400, data: { errors: { additional_events: 'Acara tambahan tidak valid.' } } } }; };
  await editor.submit();
  assert.equal(editor.modalProps().isOpen, true);
  assert.equal(editor.modalProps().errorMessage, 'Acara tambahan tidak valid.');
  assert.equal(editor.notifications.at(-1).description, 'Acara tambahan tidak valid.');
  editor.change(0, 'nama', 'Pengajian Keluarga');
  assert.equal(editor.modalProps().errorMessage, undefined);
});

test('an unauthorized editor response exposes no event controls and an expired save redirects', async () => {
  for (const status of [401, 403]) {
    const denied = await createEditor({ getResponse: async () => { throw { response: { status } }; } });
    assert.equal(denied.modalProps(), undefined);
    assert.equal(button(denied.tree, '+ Atur Acara'), undefined);
    assert.deepEqual(denied.redirects, [['replace', '/admin/list/aqiqah-khitan/42']]);
    assert.equal(denied.notifications.at(-1).title, 'Akses ditolak');
    const expired = await createEditor();
    expired.response = async () => { throw { response: { status } }; };
    await expired.submit();
    assert.deepEqual(expired.redirects, [['replace', '/admin/list/aqiqah-khitan/42']]);
    assert.equal(expired.notifications.at(-1).title, 'Akses ditolak');
  }
});

test('shared Wedding modal retains default numbering, callbacks and read-only behavior', () => {
  const calls = [];
  const props = { isOpen: true, weddingEvents: [event()], onClose: value => calls.push(['close', value]),
    handleAddEvent: () => calls.push(['add']), handleRemoveEvent: index => calls.push(['remove', index]),
    handleEventChange: (...args) => calls.push(['change', ...args]) };
  const tree = AdditionalEventsModal(props);
  assert.match(textContent(tree), /Acara\s+3/);
  assert.match(textContent(tree), /Pengajian, Siraman, Unduh Mantu/);
  nodes(tree).find(node => node.type === 'Input').props.onChange({ target: { value: 'Unduh Mantu' } });
  button(tree, '+ Tambah Baris Acara').props.onClick();
  nodes(tree).find(node => node.props?.['aria-label'] === 'Hapus Acara 3').props.onClick();
  button(tree, 'Simpan & Tutup').props.onClick();
  assert.deepEqual(calls, [['change', 0, 'nama', 'Unduh Mantu'], ['add'], ['remove', 0], ['close', false]]);

  calls.length = 0;
  const readonly = AdditionalEventsModal({ ...props, readOnly: true });
  assert.equal(button(readonly, '+ Tambah Baris Acara'), undefined);
  assert.equal(nodes(readonly).some(node => node.props?.['aria-label']?.startsWith('Hapus Acara')), false);
  for (const control of nodes(readonly).filter(node => ['Input', 'Textarea'].includes(node.type))) {
    assert.equal(control.props.disabled, true);
    control.props.onChange({ target: { value: 'Forbidden' } });
  }
  assert.deepEqual(calls, []);
  button(readonly, 'Tutup').props.onClick();
  assert.deepEqual(calls, [['close', false]]);
});
