import { describe, expect, it } from 'vitest';
import { paymentReducer } from '../../domain/payment';
import {
  evaluatePinFailure,
  isAccountLocked,
  loginReducer,
} from '../../domain/pin';

describe('domain/pin state machine', () => {
  it('counts failed attempts and locks account for 15 minutes on 5th failure', () => {
    const now = Date.UTC(2026, 10, 24, 10, 0, 0);

    const fail1 = evaluatePinFailure(0, now);
    expect(fail1.locked).toBe(false);
    expect(fail1.remainingAttempts).toBe(4);
    expect(fail1.message).toContain('Sisa 4 percobaan');

    const fail5 = evaluatePinFailure(4, now);
    expect(fail5.locked).toBe(true);
    expect(fail5.terkunciSampai).toBe(new Date(now + 15 * 60 * 1000).toISOString());
    expect(isAccountLocked(fail5.terkunciSampai, now + 5 * 60 * 1000)).toBe(true);
    expect(isAccountLocked(fail5.terkunciSampai, now + 16 * 60 * 1000)).toBe(false);
  });

  it('transitions login state machine cleanly', () => {
    let state = loginReducer({ status: 'idle' }, { type: 'SUBMIT_PIN' });
    expect(state.status).toBe('verifying');
    state = loginReducer(state, { type: 'PIN_WRONG', remainingAttempts: 3 });
    expect(state.status).toBe('wrong');
    state = loginReducer(state, {
      type: 'ACCOUNT_LOCKED',
      terkunciSampai: new Date(Date.now() + 900000).toISOString(),
    });
    expect(state.status).toBe('locked');
    state = loginReducer(state, { type: 'UNLOCK_EXPIRED' });
    expect(state.status).toBe('idle');
  });
});

describe('domain/payment state machine', () => {
  it('handles QRIS failure and allows retry or switching method', () => {
    let state = paymentReducer({ status: 'idle', method: 'qris' }, { type: 'START_PROCESS', method: 'qris' });
    expect(state.status).toBe('processing');

    state = paymentReducer(state, { type: 'QRIS_FAILED' });
    expect(state.status).toBe('qris_failed');

    state = paymentReducer(state, { type: 'RETRY' });
    expect(state).toEqual({ status: 'idle', method: 'qris' });

    state = paymentReducer(state, { type: 'SELECT_METHOD', method: 'tunai' });
    expect(state).toEqual({ status: 'idle', method: 'tunai' });
  });

  it('handles Transfer failure and allows retry or switching method', () => {
    let state = paymentReducer(
      { status: 'idle', method: 'transfer' },
      { type: 'START_PROCESS', method: 'transfer' },
    );
    expect(state.status).toBe('processing');

    state = paymentReducer(state, { type: 'TRANSFER_FAILED' });
    expect(state.status).toBe('transfer_failed');

    state = paymentReducer(state, { type: 'RETRY' });
    expect(state).toEqual({ status: 'idle', method: 'transfer' });

    state = paymentReducer(state, { type: 'SELECT_METHOD', method: 'tunai' });
    expect(state).toEqual({ status: 'idle', method: 'tunai' });
  });
});

