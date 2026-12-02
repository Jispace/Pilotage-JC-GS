import type { BackupEnvelope, FinanceState, MigrationResult } from '../types/finance';
import { D, cloneState, mergeS } from './finance';

export const BACKUP_VERSION = 3;

const LEGACY_PESSIMISTIC_DEFAULTS = {
  pR: -0.05,
  pP: -0.05,
  pA: 0.05,
  pRot: -0.5,
};

function isRecord(v: unknown): v is Record<string, unknown> {
  return Boolean(v) && typeof v === 'object' && !Array.isArray(v);
}

/** Enveloppe une sauvegarde JSON avec la version courante du schéma. */
export function wrapBackup(state: FinanceState): BackupEnvelope {
  return {
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    app: 'jcgs-sarl-pilotage',
    state: cloneState(state),
  };
}

/**
 * Migre toute sauvegarde (v0/v1 sans version, ou v2 enveloppée) vers FinanceState v2.
 * Préserve les valeurs personnalisées tout en complétant les nouveaux champs v2.
 */
export function migrateBackup(raw: unknown): MigrationResult {
  if (!isRecord(raw)) {
    throw new Error('Format de sauvegarde invalide (objet JSON attendu).');
  }

  let versionFrom = 1;
  let payload: Record<string, unknown> = raw;

  if (typeof raw.version === 'number' && isRecord(raw.state)) {
    versionFrom = raw.version;
    payload = raw.state;
  } else if (isRecord(raw.state) && !('hsM' in raw)) {
    payload = raw.state;
  }

  const hasKnownKey =
    'hsM' in payload || 'hsPrix' in payload || 'paddyKg' in payload || 'cf' in payload;
  if (!hasKnownKey) {
    throw new Error('Aucun paramètre financier reconnu dans le fichier importé.');
  }

  const notes: string[] = [];
  const next = mergeS(payload);

  if (versionFrom < 2) {
    // 1) Montée en charge A1 par défaut à 100 % si absente
    if (!('ramp1' in payload)) {
      next.ramp1 = 1;
      notes.push('Montée en charge Année 1 initialisée à 100 % (ramp1 = 1).');
    }

    // 2) Préserver g2/g3 existants des anciennes sauvegardes sans bascule automatique sur le pont
    if (!('bridgeLinked' in payload)) {
      next.bridgeLinked = false;
      notes.push(
        'Sauvegarde v1 migrée : taux g2/g3 conservés tels quels (pont de croissance réactivable dans Projection).'
      );
    }

    // 3) Recalibrer les bornes pessimistes si elles étaient restées aux anciens défauts v1
    const wasLegacyPess =
      payload.pR === LEGACY_PESSIMISTIC_DEFAULTS.pR &&
      payload.pP === LEGACY_PESSIMISTIC_DEFAULTS.pP &&
      payload.pA === LEGACY_PESSIMISTIC_DEFAULTS.pA &&
      payload.pRot === LEGACY_PESSIMISTIC_DEFAULTS.pRot;
    if (wasLegacyPess) {
      next.pR = D.pR;
      next.pP = D.pP;
      next.pA = D.pA;
      next.pRot = D.pRot;
      notes.push('Bornes pessimistes v1 recalibrées vers les seuils v2 (perte possible en Monte Carlo).');
    }

    // 4) Normaliser les facteurs du pont manquants
    const bridgeKeys = [
      'g2Vol',
      'g2Px',
      'g2Fx',
      'g2Opt',
      'g2Ep',
      'g3Vol',
      'g3Px',
      'g3Fx',
      'g3Opt',
      'g3Ep',
    ] as const;
    const addedBridge = bridgeKeys.some((k) => !(k in payload));
    if (addedBridge) {
      notes.push('Facteurs du pont de croissance (volume, prix, CF, optimisation, épices) complétés.');
    }
  }

  if (versionFrom < 3 && !('bank' in payload)) {
    notes.push('Dossier de crédit bancaire v3 initialisé (identité, bilans, trésorerie 36 mois, 11 pièces).');
  }

  return {
    state: next,
    versionFrom,
    migrated: versionFrom < BACKUP_VERSION,
    notes,
  };
}

export function loadStateFromStorage(storageKey = 'jcgs-S'): MigrationResult {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) {
      return {
        state: cloneState(D),
        versionFrom: BACKUP_VERSION,
        migrated: false,
        notes: [],
      };
    }
    const parsed = JSON.parse(raw);
    const res = migrateBackup(parsed);
    if (res.migrated) {
      saveStateToStorage(storageKey, res.state);
    }
    return res;
  } catch {
    return {
      state: cloneState(D),
      versionFrom: BACKUP_VERSION,
      migrated: false,
      notes: [],
    };
  }
}

export function saveStateToStorage(storageKey: string, state: FinanceState): void {
  try {
    localStorage.setItem(storageKey, JSON.stringify(wrapBackup(state)));
  } catch {
    // ignore quota errors
  }
}
