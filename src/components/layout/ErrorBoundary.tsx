import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { logger } from '../../lib/logger';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    logger.error('Kesalahan tampilan tertangkap ErrorBoundary', {
      message: error.message,
      componentStack: info.componentStack?.slice(0, 200),
    });
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-bg p-4">
          <Card className="max-w-md text-center p-6">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-danger-50 text-danger-700">
              <AlertTriangle className="h-7 w-7" aria-hidden="true" />
            </div>
            <h1 className="text-xl font-bold text-text">Terjadi Masalah di Layar Ini</h1>
            <p className="mt-2 text-base text-text-muted">
              Jangan khawatir, data keranjang Anda tetap tersimpan. Coba muat ulang halaman.
            </p>
            <div className="mt-5 flex justify-center">
              <Button
                type="button"
                variant="primary"
                onClick={() => window.location.reload()}
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Muat Ulang Halaman</span>
              </Button>
            </div>
          </Card>
        </div>
      );
    }
    return this.props.children;
  }
}

