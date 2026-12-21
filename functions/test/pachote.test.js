// Pachote: la lista de grupos de cada cuenta (pachoteUsers) no se pierde al
// iniciar sesión y sigue siempre a sus accesos.
const test = require('node:test');
const assert = require('node:assert/strict');
const firestoreAdmin = require('firebase-admin/firestore');
const authAdmin = require('firebase-admin/auth');
const { FakeFirestore } = require('./helpers/fake-firestore');

const db = new FakeFirestore();
firestoreAdmin.getFirestore = () => db;
authAdmin.getAuth = () => ({ verifyIdToken: async (token) => ({ uid: token }) });
const { pachoteAdopt, pachoteSyncList } = require('../modules/pachote');

const adopt = (uid, prevUid) => pachoteAdopt.run({ auth: { uid }, data: { prevIdToken: prevUid } });
const sync = (gid, uid) => pachoteSyncList.run({ params: { gid, uid } });
const groupsOf = (uid) => Object.keys(db.data(`pachoteUsers/${uid}`)?.groups || {}).sort();

test('entrar desde un navegador sin grupos no borra la lista de la cuenta', async () => {
  db.store.clear();
  db.seed('pachoteUsers/ser', { groups: { riano: { joined: 1 }, madrid: { joined: 2 } }, profile: { name: 'Ser' } });

  assert.deepEqual(await adopt('ser', 'anonimo-nuevo'), { groups: 0 });
  assert.deepEqual(groupsOf('ser'), ['madrid', 'riano']);

  db.seed('pachoteUsers/anonimo-vacio', { groups: {}, profile: { name: 'Otro' } });
  await adopt('ser', 'anonimo-vacio');
  assert.deepEqual(groupsOf('ser'), ['madrid', 'riano']);
  assert.equal(db.data('pachoteUsers/ser').profile.name, 'Ser');
});

test('entrar desde un navegador con grupos los suma a los de la cuenta', async () => {
  db.store.clear();
  db.seed('pachoteUsers/ser', { groups: { riano: { joined: 1 } } });
  db.seed('pachoteUsers/anonimo', { groups: { piso: { joined: 5 } }, profile: { name: 'Ser' } });
  db.seed('pachoteGroups/piso/access/anonimo', { role: 'admin', memberId: 'm1', joined: 5 });

  assert.deepEqual(await adopt('ser', 'anonimo'), { groups: 1 });
  assert.deepEqual(groupsOf('ser'), ['piso', 'riano']);
  assert.equal(db.data('pachoteGroups/piso/access/ser').role, 'admin');
  assert.equal(db.data('pachoteUsers/ser').profile.name, 'Ser');
});

test('la lista sigue a los accesos: entra al darlo y sale al quitarlo', async () => {
  db.store.clear();
  db.seed('pachoteUsers/ser', { groups: { riano: { joined: 1 } } });
  db.seed('pachoteGroups/riano/access/ser', { role: 'admin', joined: 1 });
  db.seed('pachoteGroups/piso/access/ser', { role: 'editor', joined: 7 });

  await sync('piso', 'ser');
  assert.deepEqual(groupsOf('ser'), ['piso', 'riano']);
  assert.equal(db.data('pachoteUsers/ser').groups.piso.joined, 7);

  const writes = db.writes.length;
  await sync('piso', 'ser');
  assert.equal(db.writes.length, writes, 'si ya cuadra, no escribe');

  db.store.delete('pachoteGroups/piso/access/ser');
  await sync('piso', 'ser');
  assert.deepEqual(groupsOf('ser'), ['riano']);

  await sync('piso', 'nadie');
  assert.equal(db.data('pachoteUsers/nadie'), undefined);
});
