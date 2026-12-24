import i18n from '../i18n'

/** Firebase error code -> translation key. An empty key means "say nothing" (the person closed the popup). */
const MESSAGE_KEYS: Record<string, string> = {
  'auth/invalid-email': 'authErrors.invalidEmail',
  'auth/user-disabled': 'authErrors.userDisabled',
  'auth/user-not-found': 'authErrors.badCredentials',
  'auth/wrong-password': 'authErrors.badCredentials',
  'auth/invalid-credential': 'authErrors.badCredentials',
  'auth/email-already-in-use': 'authErrors.emailInUse',
  'auth/weak-password': 'authErrors.weakPassword',
  'auth/popup-blocked': 'authErrors.popupBlocked',
  'auth/popup-closed-by-user': '',
  'auth/cancelled-popup-request': '',
  'auth/account-exists-with-different-credential': 'authErrors.differentCredential',
  'auth/requires-recent-login': 'authErrors.recentLogin',
  'auth/invalid-action-code': 'authErrors.invalidActionCode',
  'auth/expired-action-code': 'authErrors.expiredActionCode',
  'auth/too-many-requests': 'authErrors.tooManyRequests',
  'auth/network-request-failed': 'authErrors.network',
  'auth/operation-not-allowed': 'authErrors.operationNotAllowed',
}

function message(key: string): string {
  return key ? i18n.t(key) : ''
}

export function getAuthErrorMessage(error: unknown): string {
  if (typeof error === 'string' && MESSAGE_KEYS[error] !== undefined) {
    return message(MESSAGE_KEYS[error])
  }

  if (
    error &&
    typeof error === 'object' &&
    'code' in error &&
    typeof (error as { code: unknown }).code === 'string'
  ) {
    const code = (error as { code: string }).code
    if (MESSAGE_KEYS[code] !== undefined) {
      return message(MESSAGE_KEYS[code])
    }
  }

  if (error instanceof Error && error.message) {
    return error.message
  }

  return i18n.t('authErrors.generic')
}
