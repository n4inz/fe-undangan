export const MAX_ADDITIONAL_EVENTS = 4;

const EVENT_FIELDS = ['nama', 'tanggal', 'waktu', 'tempat', 'alamat', 'linkMaps'];
const FIELD_LABELS = {
  nama: 'Judul Acara',
  tanggal: 'Tanggal Acara',
  waktu: 'Waktu Acara',
  tempat: 'Tempat Acara',
  alamat: 'Alamat Lengkap',
  linkMaps: 'Link Maps',
};

export const createAdditionalEvent = () =>
  Object.fromEntries(EVENT_FIELDS.map((field) => [field, '']));

const eventValue = (event, field) => {
  const value = String(event?.[field] ?? '').trim();
  return field !== 'nama' && value === '-' ? '' : value;
};

export const normalizeAdditionalEvents = (events = []) =>
  events
    .filter((event) => eventValue(event, 'nama'))
    .map((event) => ({
      ...(event.id ? { id: event.id } : {}),
      ...Object.fromEntries(EVENT_FIELDS.map((field) => [field, eventValue(event, field)])),
    }));

export const validateAdditionalEvents = (events = []) => {
  if (events.length > MAX_ADDITIONAL_EVENTS) {
    return `Maksimal ${MAX_ADDITIONAL_EVENTS} acara tambahan.`;
  }

  for (const [index, event] of events.entries()) {
    const values = Object.fromEntries(EVENT_FIELDS.map((field) => [field, eventValue(event, field)]));
    if (EVENT_FIELDS.every((field) => !values[field])) continue;
    const label = `Acara tambahan ${index + 1}`;
    if (!values.nama) return `${label}: Judul Acara wajib diisi.`;

    for (const field of EVENT_FIELDS.filter((field) => field !== 'linkMaps')) {
      if (values[field].length > 191) return `${label}: ${FIELD_LABELS[field]} maksimal 191 karakter.`;
    }

    if (values.tanggal) {
      const date = new Date(`${values.tanggal}T00:00:00Z`);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(values.tanggal) || Number.isNaN(date.getTime()) ||
          date.toISOString().slice(0, 10) !== values.tanggal) {
        return `${label}: Tanggal Acara harus berupa tanggal valid.`;
      }
    }

    if (values.linkMaps) {
      try {
        const url = new URL(values.linkMaps);
        if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Invalid protocol');
      } catch {
        return `${label}: Link Maps harus berupa URL http atau https yang valid.`;
      }
    }
  }

  return '';
};
