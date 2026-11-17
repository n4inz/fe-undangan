import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import ts from 'typescript';

// Keep linked modules in one context for Node's experimental Windows VM runtime.
const context = vm.createContext({
  AbortController, DOMException, URLSearchParams,
  process: { env: { NEXT_PUBLIC_API_URL: 'https://api.example.test', NEXT_PUBLIC_LINK_UNDANGAN: 'https://invitation.example.test' } },
  console: { log() {}, warn() {}, error() {} },
});
let active;
const modules = new Map();
const mock = values => new vm.SyntheticModule(Object.keys(values), function () {
  for (const [name, value] of Object.entries(values)) this.setExport(name, value);
}, { context });
const image = { id: 31, fileImage: 'thumb-31.jpg', idForm: 123 };
const thumbnailResponse = (status = 201, savedImage = image) => ({ status, data: { data: { source: 'cover', image: savedImage } } });
const deferred = () => {
  let resolve;
  let reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
};

async function load(name) {
  if (modules.has(name)) return modules.get(name).namespace;
  const relative = {
    helper: '../src/lib/aqiqahKhitanThumbnail.js',
    success: '../src/app/(form)/forms/aqiqah-khitan/[formId]/atur-foto/success/page.js',
    multi: '../src/components/atur-foto/aqiqah-khitan/MultiStepForm.js',
  }[name];
  const source = await readFile(new URL(relative, import.meta.url), 'utf8');
  const outputText = name === 'helper' ? source : ts.transpileModule(source, {
    fileName: 'SuccessAk.jsx',
    compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const module = new vm.SourceTextModule(outputText, { context });
  await module.link(async specifier => {
    if (specifier === 'axios') return mock({ default: {
      post: (...args) => active.post(...args),
      get: (...args) => active.get(...args),
      isCancel: error => error?.code === 'ERR_CANCELED',
    } });
    if (specifier === '@/lib/aqiqahKhitanThumbnail') {
      await load('helper');
      return modules.get('helper');
    }
    if (specifier === 'react/jsx-runtime') {
      const jsx = (type, props) => ({ type, props });
      return mock({ jsx, jsxs: jsx, Fragment: 'Fragment' });
    }
    if (specifier === 'react') return mock(Object.fromEntries(
      ['useState', 'useRef', 'useEffect', 'useCallback', 'useMemo'].map(hook => [hook, (...args) => active[hook](...args)]),
    ));
    if (specifier === 'next/navigation') return mock({
      useRouter: () => active.router,
      useSearchParams: () => active.searchParams,
      useParams: () => active.props.params,
      usePathname: () => `/forms/aqiqah-khitan/${active.props.params.formId}/atur-foto`,
    });
    if (specifier === '@/utils/checkForm') return mock({ checkFormAk: (...args) => active.check(...args) });
    if (specifier === '@/components/reseller/useResellerBrand') return mock({ useOrderBrand: () => active.brand });
    if (specifier === '@/lib/formNavigation') return mock({
      appendFormQuery: (path, searchParams) => `${path}${searchParams.size ? `?${searchParams}` : ''}`,
    });
    return mock({
      default: specifier.split('/').at(-1), Button: 'Button', Toaster: 'Toaster',
      ArrowLeft: 'ArrowLeft', ExternalLink: 'ExternalLink', Images: 'Images', Loader2: 'Loader2',
    });
  });
  await module.evaluate();
  modules.set(name, module);
  return module.namespace;
}

const nodes = tree => {
  if (tree === null || tree === undefined || typeof tree === 'boolean') return [];
  if (Array.isArray(tree)) return tree.flatMap(nodes);
  if (typeof tree !== 'object') return [tree];
  return [tree, ...nodes(tree.props?.children)];
};
const textContent = tree => nodes(tree).filter(node => typeof node === 'string').join(' ');
const findRetry = tree => nodes(tree).find(node => node?.type === 'Button' && textContent(node).includes('Coba Lagi'));

async function mount(options = {}) {
  const Component = (await load(options.component || 'success')).default;
  const hooks = [];
  const cleanups = new Map();
  let position = 0;
  let effects = [];
  let mounted = true;
  const changed = (before, after) => !before || after.some((value, index) => !Object.is(value, before[index]));
  const fixture = {
    props: { params: { formId: 'ak-one' }, onFormChange() {} },
    requests: [], checks: [], redirects: [], navigations: [], stateWritesAfterUnmount: 0,
    searchParams: new URLSearchParams('brand=weddingku&phone=6281234567890'),
    brand: { brand: { brandName: 'WeddingKu' }, isReseller: true, adminPhone: null, loading: false, error: null },
    checkResponse: options.check || (async () => ({ data: { form: { id: 123, isPaid: 0, slug: 'my-invitation' } }, error: null })),
    postResponse: options.post || (async () => thumbnailResponse()),
    router: { replace: path => fixture.redirects.push(path), push: path => fixture.navigations.push(path) },
    check(...args) { fixture.checks.push(args); return fixture.checkResponse(...args); },
    post(...args) { fixture.requests.push(args); return fixture.postResponse(...args); },
    get: async () => ({ data: { data: { isSyari: false } } }),
    useState(initial) {
      const index = position++;
      if (!(index in hooks)) hooks[index] = typeof initial === 'function' ? initial() : initial;
      return [hooks[index], value => {
        if (!mounted) fixture.stateWritesAfterUnmount++;
        hooks[index] = typeof value === 'function' ? value(hooks[index]) : value;
      }];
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
    useMemo(callback, dependencies) { return fixture.useCallback(callback, dependencies)(); },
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
      return fixture.tree;
    },
    unmount() {
      mounted = false;
      for (const cleanup of cleanups.values()) cleanup?.();
    },
  };
  fixture.render();
  await fixture.settle();
  return fixture;
}

for (const status of [200, 201]) {
  test(`ensure helper accepts HTTP ${status} only with a persisted image and passes cancellation signal`, async () => {
    const helper = (await load('helper')).ensureAqiqahKhitanThumbnail;
    const calls = [];
    active = { post: async (...args) => { calls.push(args); return thumbnailResponse(status); } };
    const controller = new AbortController();
    const result = await helper('ak/form id', { signal: controller.signal });
    assert.equal(result.id, image.id);
    assert.equal(result.fileImage, image.fileImage);
    assert.equal(calls[0][0], 'https://api.example.test/generate-thumbnail-ak/ak%2Fform%20id');
    assert.equal(calls[0][2].signal, controller.signal);
  });
}

test('ensure helper rejects a success status without an actual saved thumbnail', async () => {
  const helper = (await load('helper')).ensureAqiqahKhitanThumbnail;
  for (const savedImage of [undefined, null, {}, { id: 0, fileImage: 'thumb.jpg' }, { id: 2, fileImage: '' }, { id: 2, fileImage: '   ' }]) {
    active = { post: async () => ({ status: 200, data: { data: { source: 'thumbnail', image: savedImage } } }) };
    await assert.rejects(helper('ak-one'), /Thumbnail belum tersedia/);
  }
  active = { post: async () => thumbnailResponse(202) };
  await assert.rejects(helper('ak-one'), /Thumbnail belum tersedia/);
});

test('ensure helper preserves the API error for a useful retry message', async () => {
  const helper = (await load('helper')).ensureAqiqahKhitanThumbnail;
  const error = Object.assign(new Error('Request failed'), { response: { data: { message: 'Cover belum tersedia.' } } });
  active = { post: async () => { throw error; } };
  await assert.rejects(helper('ak-one'), value => value === error);
});

test('direct success page waits for authorization and thumbnail generation before showing success', async t => {
  const authorized = deferred();
  const generated = deferred();
  const page = await mount({ check: () => authorized.promise, post: () => generated.promise });
  t.after(() => page.unmount());
  assert.equal(page.requests.length, 0, 'generation must wait for form access');
  assert.ok(!textContent(page.tree).includes('Foto Berhasil Disimpan'));

  authorized.resolve({ data: { form: { id: 123, isPaid: 0, slug: 'my-invitation' } }, error: null });
  await page.settle();
  assert.equal(page.requests.length, 1);
  assert.match(textContent(page.tree), /Menyiapkan thumbnail/);
  assert.ok(!textContent(page.tree).includes('Foto Berhasil Disimpan'));

  generated.resolve(thumbnailResponse());
  await page.settle();
  assert.match(textContent(page.tree), /Foto Berhasil Disimpan/);
  assert.match(textContent(page.tree), /Silakan hubungi admin/);
  const links = nodes(page.tree).filter(node => node?.type === 'link');
  assert.ok(links.some(node => node.props.href.includes('/atur-foto?brand=weddingku&phone=6281234567890')));
  assert.ok(links.some(node => node.props.href.includes('/success/result?brand=weddingku&phone=6281234567890')));
  page.render();
  await page.settle();
  assert.equal(page.requests.length, 1, 'normal re-renders must not restart generation');
});

test('failed thumbnail creation keeps success hidden and retry waits for a real thumbnail', async t => {
  let attempts = 0;
  const page = await mount({ post: async () => {
    attempts++;
    if (attempts === 1) throw { response: { data: { message: 'Foto belum dapat diproses.' } } };
    return thumbnailResponse();
  } });
  t.after(() => page.unmount());
  assert.ok(!textContent(page.tree).includes('Foto Berhasil Disimpan'));
  assert.match(textContent(page.tree), /Foto belum dapat diproses/);
  const retry = findRetry(page.tree);
  assert.ok(retry);
  retry.props.onClick();
  page.render();
  await page.settle();
  assert.equal(page.requests.length, 2);
  assert.match(textContent(page.tree), /Foto Berhasil Disimpan/);
});

test('an empty success response cannot bypass thumbnail generation on the success page', async t => {
  const page = await mount({ post: async () => ({ status: 200, data: { message: 'Thumbnail already exists.' } }) });
  t.after(() => page.unmount());
  assert.ok(!textContent(page.tree).includes('Foto Berhasil Disimpan'));
  assert.match(textContent(page.tree), /Thumbnail belum tersedia/);
  assert.ok(findRetry(page.tree));
});

test('a rejected form never starts thumbnail generation', async t => {
  const page = await mount({ check: async () => ({ data: null, error: 'Form not found' }) });
  t.after(() => page.unmount());
  assert.equal(page.requests.length, 0);
  assert.deepEqual(page.redirects, ['/']);
  assert.ok(!textContent(page.tree).includes('Foto Berhasil Disimpan'));
});

test('leaving the success page aborts its pending generation and ignores the late response', async () => {
  const generated = deferred();
  const page = await mount({ post: () => generated.promise });
  assert.equal(page.requests.length, 1);
  const signal = page.requests[0][2].signal;
  assert.equal(signal.aborted, false);
  page.unmount();
  assert.equal(signal.aborted, true);
  generated.resolve(thumbnailResponse());
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(page.stateWritesAfterUnmount, 0);
  assert.deepEqual(page.redirects, []);
});

test('a late thumbnail result for the previous form cannot reveal success for the next form', async t => {
  const generated = new Map([['ak-one', deferred()], ['ak-two', deferred()]]);
  const page = await mount({ post: url => generated.get(url.split('/').at(-1)).promise });
  t.after(() => page.unmount());
  page.props = { params: { formId: 'ak-two' } };
  page.render();
  await page.settle();
  assert.equal(page.requests.length, 2);
  generated.get('ak-one').resolve(thumbnailResponse());
  await page.settle();
  assert.ok(!textContent(page.tree).includes('Foto Berhasil Disimpan'));
  generated.get('ak-two').resolve(thumbnailResponse());
  await page.settle();
  assert.match(textContent(page.tree), /Foto Berhasil Disimpan/);
});

async function completePhotoSteps(page) {
  for (const expected of ['StepA', 'StepB', 'StepC', 'StepD', 'StepE', 'StepF']) {
    assert.equal(page.tree.type, expected);
    page.tree.props.nextStep();
    page.render();
    await page.settle();
  }
}

test('photo finalization waits for a persisted thumbnail before navigating once with form query', async t => {
  const generated = deferred();
  const page = await mount({ component: 'multi', post: () => generated.promise });
  t.after(() => page.unmount());
  await completePhotoSteps(page);
  assert.equal(page.requests.length, 1);
  assert.deepEqual(page.navigations, []);
  generated.resolve(thumbnailResponse());
  await page.settle();
  assert.deepEqual(page.navigations, ['/forms/aqiqah-khitan/ak-one/atur-foto/success?brand=weddingku&phone=6281234567890']);
  page.render();
  await page.settle();
  assert.equal(page.requests.length, 1);
  assert.equal(page.navigations.length, 1);
});

test('photo finalization rejects an empty HTTP 200 and allows a successful retry', async t => {
  let attempts = 0;
  const page = await mount({ component: 'multi', post: async () => {
    attempts++;
    return attempts === 1 ? { status: 200, data: { message: 'Skipped.' } } : thumbnailResponse();
  } });
  t.after(() => page.unmount());
  await completePhotoSteps(page);
  assert.deepEqual(page.navigations, []);
  assert.match(textContent(page.tree), /Thumbnail belum tersedia/);
  const retry = findRetry(page.tree);
  assert.ok(retry);
  retry.props.onClick();
  page.render();
  await page.settle();
  assert.equal(page.requests.length, 2);
  assert.equal(page.navigations.length, 1);
});
