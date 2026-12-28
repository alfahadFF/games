import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'حدث خطأ غير متوقع في المنصة.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="min-h-screen bg-[#0B1117] text-slate-100 flex items-center justify-center p-6"
        >
          <div className="max-w-md w-full bg-[#131B24] border border-rose-500/40 rounded-2xl p-6 space-y-4 text-center">
            <h1 className="font-display text-xl font-extrabold text-white">
              تعذّر إتمام العملية
            </h1>
            <p className="text-xs text-slate-300 leading-relaxed break-words">
              حدث خلل أثناء الاتصال بقاعدة البيانات أو التحقق من الصلاحيات. يمكنك إعادة تحميل الصفحة والمحاولة مجدداً.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-6 py-2.5 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold text-sm rounded-lg transition-colors"
            >
              إعادة تحميل المنصة
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
