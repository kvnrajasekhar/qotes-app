import { formFeedback } from '../../../shared/lib/formFeedback';
import { fieldsFor, type Mode } from './validation';
import type { ApiError } from '../api/authApi';

export function authFeedback(error: ApiError, mode: Mode) {
  const feedback = formFeedback(error, fieldsFor(mode), mode === 'signin' ? { identifier: 'username' } : {});
  if (mode === 'signup' && error.status === 409 && !(error.fieldErrors?.length)) {
    const username = /\busername\b/i.test(error.message);
    const email = /\be-?mail\b/i.test(error.message);
    if (username !== email) {
      feedback.errors[username ? 'username' : 'email'] = username ? 'That username is taken. Choose another.' : 'That email is registered. Sign in or use another email.';
      feedback.message = undefined;
    }
  }
  return feedback;
}
