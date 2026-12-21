'use strict';

// Pachote (pachote-78042.web.app) vive ahora en este proyecto. Mudanza de los
// grupos que cada dispositivo tenía en el Firebase antiguo: el dispositivo
// manda el token de su usuario antiguo, se comprueba aquí y, con ese mismo
// token, se leen sus grupos por REST (las reglas antiguas deciden qué ve).
// Cada grupo se copia entero la primera vez y este usuario recibe el mismo
// papel que tenía allí.
const { onCall, HttpsError } = require('firebase-functions/v2/https');
const logger = require('firebase-functions/logger');
const { initializeApp, getApps } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');
const { onDocumentWritten } = require('firebase-functions/v2/firestore');
const { fromDocument, fromFields } = require('./lib/firestore-rest');

const OLD_PROJECT = 'pachote-78042';
const OLD_BASE = `https://firestore.googleapis.com/v1/projects/${OLD_PROJECT}/databases/(default)/documents`;
const ROLES = ['admin', 'editor', 'viewer'];

const db = getFirestore();
const oldAuth = () => getAuth(getApps().find((a) => a.name === 'pachote-antiguo') || initializeApp({ projectId: OLD_PROJECT }, 'pachote-antiguo'));

// Añade grupos (y el perfil, si la cuenta no tiene) a pachoteUsers/{uid}.
// OJO: con merge, un mapa vacío ({ groups: {} }) NO se mezcla: sustituye al que
// hay. Así se borraba la lista de grupos de la cuenta cada vez que alguien
// entraba desde un navegador sin grupos. Lo que no trae nada no se escribe.
async function addToUser(uid, gids, prevGroups, prevProfile) {
  const uref = db.doc(`pachoteUsers/${uid}`);
  const mine = (await uref.get()).data() || {};
  const patch = {};
  if (gids.length) {
    patch.groups = Object.fromEntries(gids.map((g) => [g, mine.groups?.[g] || prevGroups?.[g] || { joined: Date.now() }]));
  }
  if (prevProfile && Object.keys(prevProfile).length && !mine.profile) patch.profile = prevProfile;
  if (Object.keys(patch).length) await uref.set(patch, { merge: true });
}

function oldReader(token) {
  const call = (path) => fetch(OLD_BASE + path, { headers: { Authorization: `Bearer ${token}` } });
  return {
    async get(path) {
      const r = await call(path);
      if (r.status === 404 || r.status === 403) return null;
      if (!r.ok) throw new Error(`REST ${r.status} ${path}`);
      return fromFields((await r.json()).fields);
    },
    async list(path) {
      const out = [];
      let page = '';
      do {
        const r = await call(`${path}?pageSize=300${page ? `&pageToken=${encodeURIComponent(page)}` : ''}`);
        if (r.status === 404 || r.status === 403) return out;
        if (!r.ok) throw new Error(`REST ${r.status} ${path}`);
        const j = await r.json();
        (j.documents || []).forEach((d) => out.push(fromDocument(d)));
        page = j.nextPageToken || '';
      } while (page && out.length < 20000);
      return out;
    },
  };
}

async function copyGroup(old, gid, core, oldUid, uid) {
  const gref = db.doc(`pachoteGroups/${gid}`);
  const [movs, logs] = await Promise.all([old.list(`/groups/${gid}/movs`), old.list(`/groups/${gid}/log`)]);
  try {
    await gref.create({ ...core, owner: core.owner === oldUid ? uid : String(core.owner || ''), migratedAt: Date.now() });
  } catch (e) {
    if (e.code === 6) return false; // Otro dispositivo lo está mudando a la vez.
    throw e;
  }
  const w = db.bulkWriter();
  movs.forEach((m) => w.set(gref.collection('movs').doc(m.id), m.data));
  logs.forEach((l) => w.set(gref.collection('log').doc(l.id), l.data));
  await w.close();
  return true;
}

const pachoteMigrate = onCall({ timeoutSeconds: 120 }, async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Falta la sesión.');
  const token = String(request.data?.oldIdToken || '');
  if (!token) throw new HttpsError('invalid-argument', 'Falta el token antiguo.');
  let oldUid;
  try {
    oldUid = (await oldAuth().verifyIdToken(token)).uid;
  } catch (e) {
    throw new HttpsError('permission-denied', 'El token antiguo no vale.');
  }

  const old = oldReader(token);
  const me = await old.get(`/users/${oldUid}`);
  const gids = Object.keys(me?.groups || {}).filter((g) => /^[\w-]{1,80}$/.test(g)).slice(0, 60);
  const moved = [];
  let copied = 0;
  for (const gid of gids) {
    try {
      const acc = await old.get(`/groups/${gid}/access/${oldUid}`);
      if (!acc) continue;
      if (!(await db.doc(`pachoteGroups/${gid}`).get()).exists) {
        const core = await old.get(`/groups/${gid}`);
        if (!core) continue;
        if (await copyGroup(old, gid, core, oldUid, uid)) copied++;
      }
      const aref = db.doc(`pachoteGroups/${gid}/access/${uid}`);
      const prev = (await aref.get()).data();
      const role = prev?.role === 'admin' ? 'admin' : (ROLES.includes(acc.role) ? acc.role : 'editor');
      await aref.set({
        role,
        memberId: prev?.memberId || acc.memberId || null,
        joined: prev?.joined || Date.now(),
        label: String(acc.label || prev?.label || '').slice(0, 80),
        legacyUid: oldUid,
      }, { merge: true });
      moved.push(gid);
    } catch (e) {
      logger.warn('pachoteMigrate: grupo sin mudar', { gid, error: e.message });
    }
  }

  await addToUser(uid, moved, null, me?.profile);
  await db.doc(`pachoteLegacy/${oldUid}`).set({ uid, groups: moved, at: FieldValue.serverTimestamp() }, { merge: true });
  logger.info('pachoteMigrate', { groups: moved.length, copied });
  return { groups: moved.length, copied };
});

// Al entrar en Pachote con una cuenta (Google o email de Listopic) se deja
// atrás el usuario anónimo de ese dispositivo. Con su token se pasan sus
// grupos a la cuenta, con el mismo papel (también el de administrador).
const pachoteAdopt = onCall(async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Falta la sesión.');
  let prevUid;
  try {
    prevUid = (await getAuth().verifyIdToken(String(request.data?.prevIdToken || ''))).uid;
  } catch (e) {
    throw new HttpsError('permission-denied', 'El token anterior no vale.');
  }
  if (prevUid === uid) return { groups: 0 };
  const prev = (await db.doc(`pachoteUsers/${prevUid}`).get()).data() || {};
  const gids = Object.keys(prev.groups || {}).slice(0, 100);
  const moved = [];
  for (const gid of gids) {
    const old = (await db.doc(`pachoteGroups/${gid}/access/${prevUid}`).get()).data();
    if (!old) continue;
    const aref = db.doc(`pachoteGroups/${gid}/access/${uid}`);
    const cur = (await aref.get()).data();
    const role = cur?.role === 'admin' || old.role === 'admin' ? 'admin' : (cur?.role || old.role || 'editor');
    await aref.set({ role, memberId: cur?.memberId || old.memberId || null, joined: cur?.joined || old.joined || Date.now(), label: String(old.label || '').slice(0, 80) }, { merge: true });
    moved.push(gid);
  }
  await addToUser(uid, moved, prev.groups, prev.profile);
  return { groups: moved.length };
});

// La lista de grupos de cada cuenta sale de sus accesos: al entrar en un grupo
// se añade y al salir (o si un administrador quita el acceso) se quita. Mira
// cómo está el acceso ahora, no lo que dice el evento, por si llegan desordenados.
async function syncUserGroup(gid, uid) {
  const aref = db.doc(`pachoteGroups/${gid}/access/${uid}`);
  const uref = db.doc(`pachoteUsers/${uid}`);
  await db.runTransaction(async (tx) => {
    const access = await tx.get(aref);
    const user = await tx.get(uref);
    const listed = Boolean(user.data()?.groups?.[gid]);
    if (access.exists && !listed) {
      tx.set(uref, { groups: { [gid]: { joined: access.data().joined || Date.now() } } }, { merge: true });
    } else if (!access.exists && listed) {
      tx.update(uref, { [`groups.${gid}`]: FieldValue.delete() });
    }
  });
}
const pachoteSyncList = onDocumentWritten('pachoteGroups/{gid}/access/{uid}', (event) => syncUserGroup(event.params.gid, event.params.uid));

// «Bote a pachas» y las cuentas del chat abren Pachote ya con la cuenta de
// Listopic: token propio de esa misma cuenta (caduca en una hora), que Pachote
// usa al abrirse. Firmarlo pide el rol «Creador de tokens de cuenta de
// servicio» en la cuenta de servicio de Functions; sin él, Pachote se abre sin
// cuenta, como antes.
const pachoteHandoff = onCall(async (request) => {
  const auth = request.auth;
  if (!auth?.uid || auth.token?.firebase?.sign_in_provider === 'anonymous') {
    throw new HttpsError('unauthenticated', 'Entra en Listopic.');
  }
  try {
    return { token: await getAuth().createCustomToken(auth.uid) };
  } catch (e) {
    logger.error('pachoteHandoff', e.code || e.message);
    throw new HttpsError('failed-precondition', 'No se pudo preparar la entrada en Pachote.');
  }
});

module.exports = { pachoteMigrate, pachoteAdopt, pachoteHandoff, pachoteSyncList };
