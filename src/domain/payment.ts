import type { PaymentMethod, Transaksi } from './types';

export type PaymentState =
  | { status: 'idle'; method: PaymentMethod }
  | { status: 'processing'; method: PaymentMethod }
  | { status: 'qris_failed'; message: string }
  | { status: 'transfer_failed'; message: string }
  | { status: 'error'; method: PaymentMethod; message: string }
  | { status: 'success'; transaksi: Transaksi };

export type PaymentEvent =
  | { type: 'SELECT_METHOD'; method: PaymentMethod }
  | { type: 'START_PROCESS'; method: PaymentMethod }
  | { type: 'PAYMENT_SUCCESS'; transaksi: Transaksi }
  | { type: 'QRIS_FAILED'; message?: string }
  | { type: 'TRANSFER_FAILED'; message?: string }
  | { type: 'PAYMENT_ERROR'; method: PaymentMethod; message: string }
  | { type: 'RETRY' }
  | { type: 'RESET' };

export function paymentReducer(state: PaymentState, event: PaymentEvent): PaymentState {
  switch (event.type) {
    case 'SELECT_METHOD':
      if (state.status === 'processing') return state;
      return { status: 'idle', method: event.method };
    case 'START_PROCESS':
      return { status: 'processing', method: event.method };
    case 'PAYMENT_SUCCESS':
      return { status: 'success', transaksi: event.transaksi };
    case 'QRIS_FAILED':
      return {
        status: 'qris_failed',
        message:
          event.message ??
          'Pembayaran QRIS belum berhasil. Coba lagi atau pilih metode lain.',
      };
    case 'TRANSFER_FAILED':
      return {
        status: 'transfer_failed',
        message:
          event.message ??
          'Pembayaran transfer belum berhasil atau dana belum masuk. Coba lagi atau pilih metode lain.',
      };
    case 'PAYMENT_ERROR':
      return {
        status: 'error',
        method: event.method,
        message: event.message,
      };
    case 'RETRY':
      return {
        status: 'idle',
        method:
          state.status === 'qris_failed'
            ? 'qris'
            : state.status === 'transfer_failed'
              ? 'transfer'
              : 'tunai',
      };
    case 'RESET':
      return { status: 'idle', method: 'tunai' };
    default:
      return state;
  }
}

