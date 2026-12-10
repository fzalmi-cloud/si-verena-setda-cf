import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

/**
 * Penjaga agar error satu tab tidak membuat seluruh aplikasi menjadi layar putih.
 */
export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    // Bantu diagnosis di konsol tanpa menghentikan aplikasi.
    console.error('[Tab error]', this.props.label || '', error, info?.componentStack);
  }

  reset = () => this.setState({ error: null });

  render() {
    if (this.state.error) {
      return (
        <div className="text-center py-16 px-4 border-2 border-dashed border-destructive/40 rounded-xl bg-destructive/5">
          <AlertTriangle className="w-10 h-10 mx-auto mb-3 text-destructive" />
          <p className="font-semibold">Bagian ini gagal dimuat</p>
          <p className="text-xs text-muted-foreground mt-1 max-w-md mx-auto">
            {String(this.state.error?.message || this.state.error)}
          </p>
          <button
            onClick={this.reset}
            className="mt-4 inline-flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium bg-primary text-primary-foreground hover:opacity-90"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Coba lagi
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
