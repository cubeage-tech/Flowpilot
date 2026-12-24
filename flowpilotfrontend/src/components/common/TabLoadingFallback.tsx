import React from 'react';

export const TabLoadingFallback: React.FC = () => (
  <div className="flex w-full items-center justify-center py-20">
    <div className="h-8 w-8 animate-spin rounded-full border-3 border-emerald-500 border-t-transparent" />
  </div>
);
