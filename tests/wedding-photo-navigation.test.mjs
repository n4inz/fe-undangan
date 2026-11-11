import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import ts from 'typescript';

// Reuse one context to avoid repeated linked VM collection on Windows.
const context = vm.createContext({
  process: { env: { NEXT_PUBLIC_API_URL: 'https://api.example.test' } },
  console: { log() {}, warn() {}, error() {} },
  localStorage: { getItem: () => 'true' },
});
const modules = new Map();
let active;
const mock = values => new vm.SyntheticModule(Object.keys(values), function () {
  for (const [name, value] of Object.entries(values)) this.setExport(name, value);
}, { context });

async function loadComponent(name) {
  if (modules.has(name)) return modules.get(name).namespace.default;
  const source = await readFile(new URL(`../src/components/atur-foto/${name}.js`, import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source, {
    fileName: `${name}.jsx`,
    compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  });
  const module = new vm.SourceTextModule(outputText, { context });
  await module.link(specifier => {
    if (specifier === 'react/jsx-runtime') {
      const jsx = (type, props) => ({ type, props });
      return mock({ jsx, jsxs: jsx, Fragment: 'Fragment' });
    }
    if (specifier === 'react') return mock(Object.fromEntries(
      ['useState', 'useRef', 'useEffect', 'useCallback'].map(name => [name, (...args) => active[name](...args)]),
    ));
    if (specifier === 'axios') return mock({ default: { get: (...args) => active.get(...args) } });
    if (specifier === 'next/navigation') return mock({
      useParams: () => ({ formId: 'wedding-1', phoneNumber: '08123456789' }),
      useRouter: () => ({ push() {} }),
      usePathname: () => '/forms/wedding-1/08123456789/atur-foto',
      useSearchParams: () => new URLSearchParams(),
    });
    return mock({
      default: specifier.split('/').at(-1), Button: 'Button', Toaster: 'Toaster',
      FaImages: 'FaImages', FaEdit: 'FaEdit', max() {},
      dataURLtoBlob() {}, appendFormQuery: path => path,
    });
  });
  await module.evaluate();
  modules.set(name, module);
  return module.namespace.default;
}

async function mount(name, props = {}, response = async () => ({
  data: { data: { isSyari: false, totalWeddingPhoto: 2, loveStory: true } },
})) {
  const Component = await loadComponent(name);
  const hooks = [];
  const cleanups = new Map();
  let position = 0;
  let effects = [];
  const changed = (previous, next) => !previous || next.some((value, index) => !Object.is(value, previous[index]));
  const fixture = {
    requests: [], advances: 0, response,
    props: { nextStep: () => fixture.advances++, onFormChange() {}, setFormData() {}, formData: {}, ...props },
    useState(initial) {
      const index = position++;
      if (!(index in hooks)) hooks[index] = typeof initial === 'function' ? initial() : initial;
      return [hooks[index], value => { hooks[index] = typeof value === 'function' ? value(hooks[index]) : value; }];
    },
    useRef(initial) {
      const index = position++;
      if (!(index in hooks)) hooks[index] = { current: initial };
      return hooks[index];
    },
    useCallback(callback, dependencies) {
      const index = position++;
      if (changed(hooks[index]?.dependencies, dependencies)) hooks[index] = { callback, dependencies };
      return hooks[index].callback;
    },
    useEffect(callback, dependencies) {
      const index = position++;
      if (changed(hooks[index], dependencies)) {
        hooks[index] = dependencies;
        effects.push(() => {
          cleanups.get(index)?.();
          cleanups.set(index, callback());
        });
      }
    },
    get(...args) {
      fixture.requests.push(args);
      return fixture.response(...args);
    },
    render() {
      active = fixture;
      position = 0;
      effects = [];
      fixture.tree = Component(fixture.props);
      for (const effect of effects) effect();
      return fixture.tree;
    },
    async settle() {
      await new Promise(resolve => setImmediate(resolve));
      fixture.render();
    },
    async next() {
      active = fixture;
      fixture.tree.props.nextStep();
      fixture.render();
      await fixture.settle();
    },
    unmount() {
      for (const cleanup of cleanups.values()) cleanup?.();
    },
  };
  fixture.render();
  await fixture.settle();
  return fixture;
}

async function reachGallery(response) {
  const form = await mount('MultiStepForm', {}, response);
  for (const expected of ['StepA', 'StepB', 'StepC', 'StepD']) {
    assert.equal(form.tree.type, expected);
    await form.next();
  }
  assert.equal(form.tree.type, 'StepF');
  return form;
}

async function reachStory(response) {
  const form = await reachGallery(response);
  await form.next();
  assert.equal(form.tree.type, 'StepG');
  return form;
}

const stories = [
  { name: 'StepG', field: 'ceritaAwal', partName: 'awal-ketemu' },
  { name: 'StepH', field: 'ceritaJadian', partName: 'komitmen' },
  { name: 'StepI', field: 'ceritaLamaran', partName: 'lamaran' },
];
const selectedPhoto = form => async () => ({ data: { data: [], form } });

test('theme loveStory=false skips all story steps from gallery to cover and background', async () => {
  const form = await reachGallery(async () => ({
    data: { data: { isSyari: false, totalWeddingPhoto: 2, loveStory: false } },
  }));
  const nextFromGallery = form.tree.props.nextStep;
  nextFromGallery();
  nextFromGallery();
  form.render();
  await form.settle();
  assert.equal(form.tree.type, 'StepI1');

  nextFromGallery();
  form.render();
  assert.equal(form.tree.type, 'StepI1');

  await form.next();
  assert.equal(form.tree.type, 'StepJ');
  nextFromGallery();
  form.render();
  assert.equal(form.tree.type, 'StepJ');
  form.unmount();
});

for (const loveStory of [true, undefined, null]) {
  test(`theme loveStory=${loveStory} preserves individual story steps before cover and background`, async () => {
    const form = await reachStory(async () => ({
      data: { data: { isSyari: false, totalWeddingPhoto: 2, loveStory } },
    }));
    for (const expected of ['StepH', 'StepI', 'StepI1', 'StepJ']) {
      await form.next();
      assert.equal(form.tree.type, expected);
    }
    form.unmount();
  });
}

for (const currentStory of ['StepH', 'StepI']) {
  test(`a delayed loveStory=false response skips from ${currentStory} to cover`, async () => {
    const form = await reachGallery();
    let resolveTheme;
    form.response = () => new Promise(resolve => { resolveTheme = resolve; });
    await form.next();
    assert.equal(form.tree.type, 'StepG');
    const nextFromFirstStory = form.tree.props.nextStep;
    await form.next();
    if (currentStory === 'StepI') await form.next();
    assert.equal(form.tree.type, currentStory);

    resolveTheme({ data: { data: { isSyari: false, loveStory: false } } });
    await form.settle();
    assert.equal(form.tree.type, 'StepI1');
    nextFromFirstStory();
    form.render();
    assert.equal(form.tree.type, 'StepI1');
    await form.next();
    assert.equal(form.tree.type, 'StepJ');
    form.unmount();
  });
}

test('delayed loveStory=false responses do not return background to cover', async () => {
  const form = await reachGallery();
  const pendingResponses = [];
  form.response = () => new Promise(resolve => { pendingResponses.push(resolve); });
  for (const expected of ['StepG', 'StepH', 'StepI', 'StepI1', 'StepJ']) {
    await form.next();
    assert.equal(form.tree.type, expected);
  }
  assert.equal(pendingResponses.length, 2);
  for (const resolve of pendingResponses) {
    resolve({ data: { data: { isSyari: false, loveStory: false } } });
    await form.settle();
    assert.equal(form.tree.type, 'StepJ');
  }
  form.unmount();
});

test('empty awal ketemu advances to populated komitmen and stays there', async () => {
  const form = await reachStory();
  const metadata = { ceritaAwal: null, ceritaJadian: 'Kami berkomitmen.', ceritaLamaran: null };
  await mount('StepG', form.tree.props, selectedPhoto(metadata));
  form.render();
  assert.equal(form.tree.type, 'StepH');
  await mount('StepH', form.tree.props, selectedPhoto(metadata));
  form.render();
  assert.equal(form.tree.type, 'StepH');
});

test('duplicate and stale next callbacks cannot skip or move back across story steps', async () => {
  const form = await reachStory();
  const nextFromG = form.tree.props.nextStep;
  nextFromG();
  nextFromG();
  form.render();
  assert.equal(form.tree.type, 'StepH');
  await form.next();
  assert.equal(form.tree.type, 'StepI');
  nextFromG();
  form.render();
  assert.equal(form.tree.type, 'StepI');
});

for (const { name, field, partName } of stories) {
  test(`${name} skips only when its own story is null, blank or whitespace`, async () => {
    for (const value of [null, '', ' \n\t ', 'Cerita kami.']) {
      const metadata = { ceritaAwal: 'Awal', ceritaJadian: 'Komitmen', ceritaLamaran: 'Lamaran', [field]: value };
      const step = await mount(name, { partName }, selectedPhoto(metadata));
      assert.equal(step.advances, value === 'Cerita kami.' ? 0 : 1, JSON.stringify(value));
      assert.equal(step.requests[0][1].params.partName, partName);
      step.unmount();
    }
  });

  test(`${name} does not skip when story metadata is missing`, async () => {
    for (const metadata of [undefined, null, {}]) {
      const step = await mount(name, { partName }, selectedPhoto(metadata));
      assert.equal(step.advances, 0);
      step.unmount();
    }
  });

  test(`${name} ignores an empty-story response after unmount`, async () => {
    let resolve;
    const step = await mount(name, { partName }, () => new Promise(done => { resolve = done; }));
    step.unmount();
    resolve({ data: { data: [], form: { [field]: null } } });
    await new Promise(done => setImmediate(done));
    assert.equal(step.advances, 0);
  });
}

test('a late non-syari check does not return background to cover bawah', async () => {
  const form = await reachStory();
  await form.next();
  await form.next();
  let resolve;
  form.response = () => new Promise(done => { resolve = done; });
  await form.next();
  assert.equal(form.tree.type, 'StepI1');
  await form.next();
  assert.equal(form.tree.type, 'StepJ');
  resolve({ data: { data: { isSyari: false } } });
  await form.settle();
  assert.equal(form.tree.type, 'StepJ');
});
