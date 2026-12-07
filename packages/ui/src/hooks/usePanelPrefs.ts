import { createEffect, createStore, onSettled } from 'solid-js';
import {
  CAMERA_LOCK_DEFAULT,
  type CameraLockSetMessage,
  type CodeRole,
  type CopyRequest,
} from 'text-to-design-shared';
import { postToCode } from '../bridge/codeChannel';
import { useBridge } from '../bridge/useBridge';
import { t } from '../i18n/useLocale';
import { showToast } from '../utils/toast';

const COPY_MODE_KEY = 'ttd.copy-mode';
const COPY_ROLES_KEY = 'ttd.copy-roles';
const CAMERA_LOCK_STORAGE_KEY = 'text-to-design:camera-lock';

export function readStored<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw == null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

export function writeStored(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // 沙箱里 localStorage 可能被禁用
  }
}

function readCameraLock(): boolean {
  try {
    const v = localStorage.getItem(CAMERA_LOCK_STORAGE_KEY);
    return v == null ? CAMERA_LOCK_DEFAULT : v === '1';
  } catch {
    return CAMERA_LOCK_DEFAULT;
  }
}

function readCopyMode(): CopyRequest['mode'] {
  return readStored<unknown>(COPY_MODE_KEY, 'design') === 'code'
    ? 'code'
    : 'design';
}

function readCodeRoles(): CodeRole[] {
  const stored = readStored<unknown>(COPY_ROLES_KEY, []);
  if (!Array.isArray(stored)) return [];
  return stored.filter(
    (role): role is CodeRole => role === 'frontend' || role === 'backend',
  );
}

/** 面板级偏好（Copy 模式、代码角色、相机锁）持久化与宿主同步 */
export function usePanelPrefs() {
  const { setCanvasReadOnly } = useBridge();
  const [state, setState] = createStore({
    copyMode: readCopyMode(),
    codeRoles: readCodeRoles(),
    cameraLocked: readCameraLock(),
  });
  const copyMode = () => state.copyMode;
  const codeRoles = () => state.codeRoles;
  const cameraLocked = () => state.cameraLocked;

  const setCopyMode = (mode: CopyRequest['mode']): void =>
    setState((draft) => {
      draft.copyMode = mode;
    });
  const setCodeRoles = (roles: CodeRole[]): void =>
    setState((draft) => {
      draft.codeRoles = roles;
    });
  const setCameraLocked = (locked: boolean): void =>
    setState((draft) => {
      draft.cameraLocked = locked;
    });

  createEffect(
    () => copyMode(),
    (mode) => writeStored(COPY_MODE_KEY, mode),
  );
  createEffect(
    () => codeRoles(),
    (roles) => writeStored(COPY_ROLES_KEY, roles),
  );
  createEffect(
    () => copyMode() === 'code',
    (readOnly) => setCanvasReadOnly(readOnly),
  );

  const sendCameraLock = (value: boolean): void => {
    const msg: CameraLockSetMessage = {
      type: 'camera_lock_set',
      locked: value,
    };
    postToCode(msg);
  };
  onSettled(() => sendCameraLock(cameraLocked()));

  const toggleCameraLock = (): void => {
    const next = !cameraLocked();
    setCameraLocked(next);
    try {
      localStorage.setItem(CAMERA_LOCK_STORAGE_KEY, next ? '1' : '0');
    } catch {}
    sendCameraLock(next);
    showToast(
      t(next ? 'header.cameraLock.locked' : 'header.cameraLock.unlocked'),
    );
  };

  const changeCopyMode = (next: CopyRequest['mode']): void => {
    if (copyMode() === next) return;
    setCopyMode(next);
    if (next === 'code' && codeRoles().length === 0) setCodeRoles(['frontend']);
    showToast(
      t(next === 'code' ? 'toast.mode.code' : 'toast.mode.design'),
      'info',
    );
  };

  const toggleCodeRole = (role: CodeRole, checked: boolean): void => {
    const current = codeRoles();
    setCodeRoles(
      checked
        ? current.includes(role)
          ? current
          : [...current, role]
        : current.filter((item) => item !== role),
    );
  };

  return {
    copyMode,
    setCopyMode,
    codeRoles,
    setCodeRoles,
    cameraLocked,
    toggleCameraLock,
    changeCopyMode,
    toggleCodeRole,
  };
}
