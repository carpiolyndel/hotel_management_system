let store;
const reply = (data, ok = true) => Promise.resolve({ ok, json: async () => data });
beforeEach(async () => {
  jest.resetModules();
  jest.useFakeTimers();
  global.fetch = jest.fn(() => reply({ revision: 3, data: { 'hms.shared.rooms': [{ id: 1, status: 'Available' }], 'hms.shared.reservations': [] } }));
  store = require('./apiStorage');
  await store.loadHotelData();
});
afterEach(() => { jest.clearAllTimers(); jest.useRealTimers(); delete global.fetch; });

test('does not write during hydration, then saves related lists in a single revision-checked transaction', async () => {
  const rooms = JSON.stringify([{ id: 1, status: 'Available' }]);
  store.hotelStorage.setItem('hms.shared.rooms', rooms);
  expect(store.hasUnsavedChanges()).toBe(false);
  store.hotelStorage.setItem('hms.shared.rooms', JSON.stringify([{ id: 1, status: 'Reserved' }]));
  store.hotelStorage.setItem('hms.shared.reservations', JSON.stringify([{ id: 2, room: '1' }]));
  expect(store.hasUnsavedChanges()).toBe(true);
  global.fetch.mockImplementationOnce((url, options) => reply({ revision: 4, data: JSON.parse(options.body).data }));
  await store.flushHotelData();
  const options = global.fetch.mock.calls[1][1];
  expect(JSON.parse(options.body)).toEqual({ revision: 3, data: {
    'hms.shared.rooms': [{ id: 1, status: 'Reserved' }],
    'hms.shared.reservations': [{ id: 2, room: '1' }],
  } });
  expect(store.hasUnsavedChanges()).toBe(false);
});

test('keeps failed writes visibly unsaved and blocks further writes until database records are reloaded', async () => {
  store.hotelStorage.setItem('hms.shared.rooms', '[]');
  global.fetch.mockImplementationOnce(() => reply({ error: 'Records changed in another session.' }, false));
  await store.flushHotelData();
  expect(store.storageStatus()).toMatch(/not saved.*changed in another session/);
  expect(store.hasUnsavedChanges()).toBe(true);
  await store.flushHotelData();
  expect(global.fetch).toHaveBeenCalledTimes(2);
  await store.loadHotelData();
  expect(store.hasUnsavedChanges()).toBe(false);
  expect(JSON.parse(store.hotelStorage.getItem('hms.shared.rooms'))).toEqual([{ id: 1, status: 'Available' }]);
});

test('saves changes made while an earlier request is still in flight', async () => {
  let finish;
  store.hotelStorage.setItem('hms.shared.rooms', '[]');
  global.fetch.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  const first = store.flushHotelData();
  store.hotelStorage.setItem('hms.shared.reservations', '[{"id":4}]');
  global.fetch.mockImplementationOnce((url, options) => reply({ revision: 5, data: JSON.parse(options.body).data }));
  finish({ ok: true, json: async () => ({ revision: 4, data: { 'hms.shared.rooms': [] } }) });
  await first;
  expect(JSON.parse(global.fetch.mock.calls[2][1].body).revision).toBe(4);
  expect(store.hasUnsavedChanges()).toBe(false);
});
