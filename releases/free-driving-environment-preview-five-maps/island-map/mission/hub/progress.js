/* Archipelago Pursuit: offline progress v5. No I/O other than optional Web Storage. */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = factory(root, require('./treasures.js'));
  else root.ArchipelagoProgress = factory(root, root.ArchipelagoTreasures);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root, treasure) {
  'use strict';

  const KIND = 'archipelago-pursuit.progress';
  const VERSION = 5;
  const DEFAULT_KEY = 'archipelago.progress';
  const WIN_REWARD = 100;
  const MAX_RUNS = 4096;
  const MAX_TIME_MS = 24 * 60 * 60 * 1000;
  const MAX_SAVE_CHARS = 1024 * 1024;
  const VEHICLES = ['air-A', 'road-moto', 'pickup-v04', 'water-ski'];
  const CATALOG = [
    { id: 'air-indigotide', vehicleId: 'air-A', name: '靛海巡航', price: 100, palette: { body: '#233650', accent: '#66BFCE', trim: '#263340', light: '#91EEED' } },
    { id: 'moto-amberline', vehicleId: 'road-moto', name: '琥珀快线', price: 70, palette: { body: '#3E303F', accent: '#FFAF53', trim: '#404854', light: '#91E9F5' } },
    { id: 'pickup-pinewatch', vehicleId: 'pickup-v04', name: '松间哨车', price: 100, palette: { body: '#44654F', accent: '#E2C081', trim: '#313E40', light: '#A2E5D9' } },
    { id: 'ski-searibbon', vehicleId: 'water-ski', name: '回潮蓝带', price: 90, palette: { body: '#224E74', accent: '#71D8DA', trim: '#283B4B', light: '#BBFEED' } }
  ];
  const items = new Map(CATALOG.map((item) => [item.id, item]));
  const clone = (obj) => JSON.parse(JSON.stringify(obj));
  const own = (obj, k) => Object.prototype.hasOwnProperty.call(obj, k);
  const hasShape = (obj, keys) => !!obj && typeof obj === 'object' && !Array.isArray(obj) &&
    Object.keys(obj).length === keys.length && keys.every((key) => own(obj, key));
  const rewardFor = (run) => run.outcome === 'won' ? WIN_REWARD : 0;
  const makeDefault = () => ({
    kind: KIND, version: VERSION, runs: [], purchased: [], preferredLand: 1, rotation: treasure.emptyRotation(),
    equipped: Object.fromEntries(VEHICLES.map((id) => [id, null]))
  });

  const RUN_KEYS = ['id','outcome','reason','timeMs'];
  const TARGET_KEYS = ['targetId','locationId'];
  const validId = id => typeof id === 'string' && id.length >= 1 && id.length <= 64 &&
    /^[A-Za-z0-9]/.test(id) && !/[^A-Za-z0-9_-]/.test(id);
  function validRun(run, legacy = false) {
    const enriched = !!run && TARGET_KEYS.some(key => own(run, key));
    if (legacy && enriched) return false;
    if (!hasShape(run, enriched ? RUN_KEYS.concat(TARGET_KEYS) : RUN_KEYS) || !validId(run.id) ||
        !Number.isSafeInteger(run.timeMs) || run.timeMs < 0 || run.timeMs > MAX_TIME_MS) return false;
    const terminal = (run.outcome === 'won' && (run.reason === 'land-recovery' || run.reason === 'sea-recovery')) ||
      (run.outcome === 'lost' && ['fuel','tidal-timeout','tidal-missed','ridge-timeout','ridge-missed','reef-timeout','reef-missed','polar-timeout','polar-missed','polar-unidentified','polar-decoy'].includes(run.reason));
    return terminal && (!enriched || !!treasure.getTarget(run.targetId) && treasure.validLocation(run.reason, run.locationId));
  }

  function balanceOf(data) {
    return data.runs.reduce((total, run) => total + rewardFor(run), 0) -
      data.purchased.reduce((total, id) => total + items.get(id).price, 0);
  }

  function decode(text) {
    if (typeof text !== 'string' || text.length > MAX_SAVE_CHARS || !text.trim()) return { code: 'invalid-file' };
    let doc;
    try { doc = JSON.parse(text); } catch (_) { return { code: 'invalid-json' }; }
    if (!doc || doc.kind !== KIND) return { code: 'invalid-file' };
    const legacy = doc.version === 1;
    if (!legacy && doc.version !== 2 && doc.version !== 3 && doc.version !== 4 && doc.version !== VERSION) return { code: 'unsupported-version' };
    const fields = ['kind','version','runs','purchased','equipped'];
    if (!legacy) fields.push('rotation');
    const missingPreference = !own(doc, 'preferredLand');
    if (!hasShape(doc, missingPreference ? fields : fields.concat('preferredLand')) ||
        (!missingPreference && doc.preferredLand !== 1 && doc.preferredLand !== 2) ||
        !Array.isArray(doc.runs) || doc.runs.length > MAX_RUNS ||
        !Array.isArray(doc.purchased) || doc.purchased.length > CATALOG.length ||
        !hasShape(doc.equipped, VEHICLES) || (!legacy && !treasure.validRotation(doc.rotation))) return { code: 'invalid-save' };
    const runIds = new Set();
    for (const run of doc.runs) {
      if (!validRun(run, legacy) || runIds.has(run.id) || (doc.version < 3 &&
          (run.reason.startsWith('tidal-') || run.locationId?.startsWith('sea:tidal-'))) || (doc.version < 4 &&
          (run.reason.startsWith('ridge-') || run.locationId?.startsWith('sea:ridge-'))) || (doc.version < 5 &&
          (/^(reef|polar)-/.test(run.reason) || /^sea:(reef|polar)-/.test(run.locationId||'')))) return { code: 'invalid-save' };
      runIds.add(run.id);
    }
    const owned = new Set();
    for (const itemId of doc.purchased) {
      if (!items.has(itemId) || owned.has(itemId)) return { code: 'invalid-save' };
      owned.add(itemId);
    }
    for (const vehicleId of VEHICLES) {
      const equipped = doc.equipped[vehicleId];
      if (equipped !== null && (!owned.has(equipped) || items.get(equipped).vehicleId !== vehicleId)) return { code: 'invalid-save' };
    }
    if (balanceOf(doc) < 0) return { code: 'invalid-save' };
    if (missingPreference) doc.preferredLand = 1;
    if (legacy) doc.rotation = treasure.emptyRotation();
    doc.version = VERSION;
    return { data: doc };
  }

  function combine(left, right, { imported = false, preferSession = false } = {}) {
    const merged = makeDefault();
    const seen = new Map(left.runs.map((run) => [run.id, run]));
    merged.runs = left.runs.slice();
    for (const run of right.runs) {
      const prior = seen.get(run.id);
      if (prior) {
        if (run.outcome !== prior.outcome || run.reason !== prior.reason || run.timeMs !== prior.timeMs ||
            run.targetId !== prior.targetId || run.locationId !== prior.locationId) {
          return { code: 'run-conflict' };
        }
      } else {
        if (merged.runs.length === MAX_RUNS) return { code: 'history-full' };
        seen.set(run.id, run);
        merged.runs.push(run);
      }
    }
    merged.purchased = Array.from(new Set(left.purchased.concat(right.purchased)));
    if (balanceOf(merged) < 0) return { code: 'wallet-conflict' };
    merged.equipped = Object.assign({}, right.equipped);
    merged.preferredLand = right.preferredLand;
    // An existing local bag is authoritative for explicit imports; old copied saves cannot rewind it.
    const a = left.rotation, b = right.rotation;
    const keepLocal = imported ? a.draws > 0 : a.draws > b.draws || (preferSession && a.draws === b.draws);
    merged.rotation = treasure.copyRotation(keepLocal ? a : b);
    return { data: merged };
  }

  let counter = 0;
  function newRunId() {
    const stamp = Date.now().toString(36);
    try {
      if (root.crypto && typeof root.crypto.randomUUID === 'function') return 'run-' + root.crypto.randomUUID();
      if (root.crypto && typeof root.crypto.getRandomValues === 'function') {
        const bytes = root.crypto.getRandomValues(new Uint32Array(4));
        return 'run-' + Array.from(bytes, (n) => n.toString(16).padStart(8, '0')).join('');
      }
    } catch (_) { /* file contexts may disable crypto APIs */ }
    counter++;
    return 'run-' + stamp + '-' + counter.toString(36) + '-' +
      Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
  }

  function createProgress(opts = {}) {
    const key = typeof opts.key === 'string' && opts.key.length ? opts.key : DEFAULT_KEY;
    const backupKey = key + '.backup';
    let storage;
    let code = 'ready';
    try { storage = own(opts, 'storage') ? opts.storage : root.localStorage; }
    catch (_) { code = 'storage-unavailable'; }
    if (!storage || typeof storage.getItem !== 'function' || typeof storage.setItem !== 'function') {
      if (code === 'ready') code = 'storage-disabled';
      storage = null;
    }

    let data = makeDefault();
    const requireHunt = opts.requireHunt === true;
    const seed = treasure.seedFrom(opts.random);
    let hunt = null, lastLedger = null, collection = null;
    const issued = new Set();
    let knownRaw, knownBackup; // both snapshots checked before any rotation
    let protectWrites = false; // never overwrite a future-version file
    let awaitingRecovery = false; // keep two damaged inputs intact until the player explicitly recovers
    let disk = 'unknown'; // readable storage is not proof a file has committed
    let dirty = false; // session changed in spite of a failed or forbidden write
    function readDisk() {
      const raw = storage.getItem(key);
      const backup = storage.getItem(backupKey);
      if (raw === knownRaw && backup === knownBackup && !dirty && code !== 'storage-unavailable') return false;
      const primary = raw === null ? {} : decode(raw);
      const secondary = backup === null ? {} : decode(backup);
      protectWrites = primary.code === 'unsupported-version' || secondary.code === 'unsupported-version';
      knownRaw = raw; knownBackup = backup;
      awaitingRecovery = !primary.data && !secondary.data && (raw !== null || backup !== null);
      disk = primary.data ? 'primary' : secondary.data ? 'backup' : awaitingRecovery ? 'damaged' : 'empty';
      if (protectWrites) code = 'unsupported-version';
      else if (!primary.data && secondary.data) code = 'recovered-backup';
      else if (awaitingRecovery) code = 'corrupt-save';
      else code = 'ready';
      const source = primary.data || secondary.data;
      if (source) {
        const merged = combine(data, source, { preferSession: dirty });
        if (!merged.data) {
          code = 'external-save-conflict';
          protectWrites = true;
          return true;
        }
        // Preserve intentional session-only equipment choices while recovering a write failure.
        if (dirty) {
          merged.data.equipped = data.equipped;
          merged.data.preferredLand = data.preferredLand;
        }
        data = merged.data;
      }
      return true;
    }
    function refresh() {
      if (storage) {
        try { readDisk(); }
        catch (_) { code = 'storage-unavailable'; disk = 'unknown'; protectWrites = true; }
      }
    }
    refresh();

    function persist(next, explicitRecovery = false) {
      data = next;
      dirty = true;
      if (!storage || protectWrites || (awaitingRecovery && !explicitRecovery)) return false;
      const nextRaw = JSON.stringify(next);
      try {
        // Web Storage setItem is atomic per key. Do not rotate a bad primary over a good backup.
        const oldRaw = storage.getItem(key);
        if (oldRaw !== knownRaw) { code = 'retry-storage-conflict'; return false; }
        const oldBackup = storage.getItem(backupKey);
        if (oldBackup !== knownBackup) { code = 'retry-storage-conflict'; return false; }
        if (oldRaw !== null && oldRaw !== nextRaw && !decode(oldBackup).data && decode(oldRaw).data) {
          storage.setItem(backupKey, oldRaw);
          knownBackup = oldRaw;
        }
        if (oldRaw !== nextRaw) storage.setItem(key, nextRaw);
        // Mirror the completed save only after the atomic primary write succeeds.
        // A failing mirror (e.g. quota) is nonfatal: the latest primary has committed.
        code = 'ready';
        if (oldBackup !== nextRaw) {
          try { storage.setItem(backupKey, nextRaw); knownBackup = nextRaw; }
          catch (_) { code = 'backup-write-failed'; }
        }
        knownRaw = nextRaw; disk = 'primary'; awaitingRecovery = false;
        dirty = false;
        return true;
      } catch (_) {
        code = 'write-failed';
        return false;
      }
    }

    function getCollection() {
      if (lastLedger !== data.runs) {
        lastLedger = data.runs;
        collection = treasure.collect(data.runs);
      }
      return clone(collection);
    }
    function getActiveHunt() {
      return hunt ? { id: hunt.id, targetId: hunt.targetId, outcome: hunt.outcome,
        target: treasure.getTarget(hunt.targetId) } : null;
    }
    function getState() {
      let wins = 0;
      let landWins = 0;
      let seaWins = 0;
      let bestTimeMs = null;
      for (const run of data.runs) {
        if (run.outcome === 'won') {
          wins++;
          if (run.reason === 'land-recovery') landWins++;
          else seaWins++;
          if (bestTimeMs === null || run.timeMs < bestTimeMs) bestTimeMs = run.timeMs;
        }
      }
      const last = data.runs[data.runs.length - 1];
      return {
        version: VERSION, balance: balanceOf(data), owned: data.purchased.slice(), preferredLand: data.preferredLand,
        equipped: Object.assign({}, data.equipped), vehicles: VEHICLES.slice(),
        collection: getCollection(), hunt: getActiveHunt(),
        stats: { runs: data.runs.length, wins, landWins, seaWins, bestTimeMs, lastRun: last ? Object.assign({ reward: rewardFor(last) }, last) : null }
      };
    }
    function getStorageStatus() { return { persistent: !!storage && !dirty && (code === 'ready' || code === 'recovered-backup' || code === 'backup-write-failed'), code, disk, sessionChanges: dirty }; }
    function result(ok, reason, fields) {
      return Object.assign({ ok, code: reason, state: getState(), persistent: getStorageStatus().persistent }, fields);
    }

    function peekNextTarget() {
      refresh();
      const next = treasure.draw(data.rotation, seed);
      return next ? { targetId: next.targetId, target: treasure.getTarget(next.targetId) } : null;
    }
    function beginHunt(opts = {}) {
      refresh();
      const id = opts?.id;
      const retryOf = opts?.retryOf;
      const isRetry = retryOf !== null && retryOf !== undefined;
      const expect = opts?.expectedTargetId;
      if (expect !== undefined && expect !== null && !treasure.getTarget(expect)) return result(false, 'invalid-expected-target');
      const stale = targetId => expect != null && expect !== targetId;
      const changed = targetId => result(false, 'target-changed', { targetId, target: treasure.getTarget(targetId) });
      if (!validId(id) || (isRetry && !validId(retryOf))) return result(false, 'invalid-hunt');
      if (hunt?.id === id && !hunt.outcome) {
        if ((retryOf ?? null) !== hunt.retryOf) return result(false, 'run-id-used');
        if (stale(hunt.targetId)) return changed(hunt.targetId);
        return result(true, 'hunt-already-started', { ...getActiveHunt(), isRetry });
      }
      if (issued.has(id) || data.runs.some(r => r.id === id)) return result(false, 'run-id-used');
      if (isRetry && (hunt?.id !== retryOf || hunt.outcome === 'won')) return result(false, 'invalid-retry');
      if (data.runs.length >= MAX_RUNS) return result(false, 'history-full');
      if (isRetry) {
        if (stale(hunt.targetId)) return changed(hunt.targetId);
        hunt = { id, retryOf, targetId: hunt.targetId, outcome: null };
      } else {
        const next = treasure.draw(data.rotation, seed);
        if (!next) return result(false, 'rotation-full');
        if (stale(next.targetId)) return changed(next.targetId);
        const previous = data, previousHunt = hunt, previousDirty = dirty;
        hunt = { id, retryOf: null, targetId: next.targetId, outcome: null };
        if (!persist({ ...data, rotation: next.rotation }) && code === 'retry-storage-conflict') {
          // A write observed between refresh and commit: never launch the stale preview.
          data = previous; hunt = previousHunt; dirty = previousDirty;
          refresh();
          const latest = peekNextTarget();
          return latest ? changed(latest.targetId) : result(false, 'rotation-full');
        }
      }
      issued.add(id);
      return result(true, isRetry ? 'hunt-retry' : 'hunt-started', { ...getActiveHunt(), isRetry });
    }
    function abandonHunt(id) {
      if (!hunt || id !== hunt.id) return false;
      hunt = null;
      return true;
    }
    function settleRun(run) {
      refresh();
      const add = { reward: 0, discovery: 'none' };
      if (!run || typeof run !== 'object' || Array.isArray(run) ||
          !Object.keys(run).every(key => RUN_KEYS.concat(TARGET_KEYS).includes(key))) {
        return result(false, 'invalid-run', add);
      }
      const receipt = { id: run.id, outcome: run.outcome, reason: run.reason, timeMs: run.timeMs };
      if (!validRun(receipt)) return result(false, 'invalid-run', add);
      const prior = data.runs.find(entry => entry.id === run.id);
      if (prior) {
        if ((own(run, 'targetId') && run.targetId !== prior.targetId) ||
            (own(run, 'locationId') && run.locationId !== prior.locationId)) {
          return result(false, 'run-conflict', add);
        }
        return result(true, 'already-settled', { ...add, receipt: { ...prior } });
      }
      if (hunt?.id === run.id && !hunt.outcome) {
        if (own(run, 'targetId') && run.targetId !== hunt.targetId) return result(false, 'target-mismatch', add);
        receipt.targetId = hunt.targetId;
        receipt.locationId = own(run, 'locationId') ? run.locationId : null;
        if (!treasure.validLocation(receipt.reason, receipt.locationId)) return result(false, 'invalid-location', add);
      } else if (requireHunt || hunt || issued.has(run.id) || TARGET_KEYS.some(key => own(run, key))) {
        return result(false, 'hunt-not-started', add);
      }
      if (data.runs.length >= MAX_RUNS) return result(false, 'history-full', add);
      const collectible = receipt.targetId && receipt.outcome === 'won';
      const known = collectible && data.runs.some(r => r.outcome === 'won' && r.targetId === receipt.targetId);
      if (hunt?.id === run.id) hunt.outcome = receipt.outcome;
      persist({ ...data, runs: data.runs.concat(receipt) });
      const discovery = collectible ? known ? 'repeat' : 'first' : 'none';
      const specimen = collectible ? getCollection().items.find(item => item.id === receipt.targetId) : null;
      return result(true, 'settled', { reward: rewardFor(receipt), receipt: { ...receipt }, discovery, specimen });
    }
    function purchase(itemId) {
      refresh();
      if (!items.has(itemId)) return result(false, 'unknown-item');
      if (data.purchased.includes(itemId)) return result(true, 'already-owned');
      if (balanceOf(data) < items.get(itemId).price) return result(false, 'not-enough-points');
      persist(Object.assign({}, data, { purchased: data.purchased.concat(itemId) }));
      return result(true, 'purchased');
    }
    function equip(vehicleId, itemId) {
      refresh();
      if (!VEHICLES.includes(vehicleId)) return result(false, 'unknown-vehicle');
      if (itemId !== null) {
        if (!items.has(itemId)) return result(false, 'unknown-item');
        if (items.get(itemId).vehicleId !== vehicleId) return result(false, 'wrong-vehicle');
        if (!data.purchased.includes(itemId)) return result(false, 'not-owned');
      }
      if (data.equipped[vehicleId] === itemId) return result(true, 'already-equipped');
      persist(Object.assign({}, data, { equipped: Object.assign({}, data.equipped, { [vehicleId]: itemId }) }));
      return result(true, 'equipped');
    }
    function setPreferredLand(vehicle) {
      refresh();
      if (vehicle !== 1 && vehicle !== 2) return result(false, 'unknown-land-choice');
      if (data.preferredLand === vehicle) return result(true, 'already-preferred');
      persist(Object.assign({}, data, { preferredLand: vehicle }));
      return result(true, 'preferred');
    }
    function importSave(text) {
      const candidate = decode(text);
      if (!candidate.data) return result(false, candidate.code);
      refresh();
      if (hunt && !hunt.outcome && candidate.data.runs.some(r => r.id === hunt.id)) {
        return result(false, 'active-hunt-conflict');
      }
      const merged = combine(data, candidate.data, { imported: true });
      if (!merged.data) return result(false, merged.code);
      persist(merged.data, true);
      return result(true, 'imported');
    }
    return { getState, getStorageStatus, settleRun, purchase, equip, setPreferredLand, importSave,
      peekNextTarget, beginHunt, abandonHunt, getActiveHunt, getCollection, getTargets: treasure.getTargets, locationLabel: treasure.locationLabel,
      getCatalog: () => clone(CATALOG), exportSave: () => {
        // An already-open save tab may outlive another page's completed runs,
        // purchases and equipment changes. Read and merge through the same
        // checked path as a mutation, without writing either storage slot.
        refresh();
        return JSON.stringify(data, null, 2);
      } };
  }
  return { VERSION, DEFAULT_KEY, WIN_REWARD, MAX_RUNS, MAX_SAVE_CHARS, createProgress, newRunId,
    getTargets: treasure.getTargets, locationLabel: treasure.locationLabel };
});


