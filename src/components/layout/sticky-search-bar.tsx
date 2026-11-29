'use client';

import { useSearchContext } from '@/context/search-context';
import { SearchBar } from '@/components/search/search-bar';
import { cn } from '@/lib/utils/cn';

export function StickySearchBar() {
  const {
    hasPrimarySearchOnPage,
    isPrimarySearchVisible,
    isMobileMenuOpen,
    validationError,
  } = useSearchContext();

  const shouldShow =
    hasPrimarySearchOnPage && !isPrimarySearchVisible && !isMobileMenuOpen;

  return (
    <div
      aria-hidden={!shouldShow}
      className={cn(
        'absolute left-0 right-0 top-full z-40 px-3 sm:px-6 transition-[opacity,transform,visibility] duration-200 ease-out pointer-events-none',
        shouldShow
          ? 'visible opacity-100 translate-y-1.5'
          : 'invisible opacity-0 -translate-y-3'
      )}
    >
      <div
        className={cn(
          'mx-auto max-w-xl',
          shouldShow ? 'pointer-events-auto' : 'pointer-events-none'
        )}
      >
        <div className="rounded-xl bg-[#10363b]/95 p-1.5 shadow-2xl ring-1 ring-white/15 backdrop-blur-md">
          <SearchBar compact showErrorInline={false} />
          {validationError && shouldShow && (
            <p
              role="alert"
              className="mt-1 px-2 text-[11px] font-medium text-rose-300"
            >
              {validationError}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
