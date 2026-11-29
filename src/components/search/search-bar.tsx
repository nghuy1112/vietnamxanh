'use client';

import * as React from 'react';
import {
  AlertCircle,
  ChevronDown,
  Landmark,
  Link2,
  Loader2,
  MessageSquareWarning,
  Phone,
  Search,
  X,
} from 'lucide-react';
import { ThreeScanLoader } from '@/components/scanner/three-scan-loader';
import { useSearchContext } from '@/context/search-context';
import { VIETNAM_BANKS } from '@/lib/constants/banks';
import { cn } from '@/lib/utils/cn';
import { ScanTabType } from '@/types/scan';

interface SearchBarProps {
  observeForSticky?: boolean;
  compact?: boolean;
  className?: string;
  initialValue?: string;
  initialType?: ScanTabType;
  showErrorInline?: boolean;
}

const DATA_TYPE_OPTIONS: Array<{
  id: ScanTabType;
  label: string;
  shortLabel: string;
  placeholder: string;
  icon: typeof Link2;
}> = [
  {
    id: 'website',
    label: 'Liên kết',
    shortLabel: 'Link',
    placeholder: 'Nhập link, tên miền cần kiểm tra (ví dụ: https://example.vn)...',
    icon: Link2,
  },
  {
    id: 'phone',
    label: 'Số điện thoại',
    shortLabel: 'SĐT',
    placeholder: 'Nhập số điện thoại Việt Nam (ví dụ: 0912345678)...',
    icon: Phone,
  },
  {
    id: 'bank',
    label: 'Tài khoản NH',
    shortLabel: 'STK',
    placeholder: 'Nhập số tài khoản ngân hàng cần kiểm tra...',
    icon: Landmark,
  },
  {
    id: 'message',
    label: 'Tin nhắn',
    shortLabel: 'Nội dung',
    placeholder: 'Dán nội dung tin nhắn đáng ngờ để kiểm tra...',
    icon: MessageSquareWarning,
  },
];

export function SearchBar({
  observeForSticky = false,
  compact = false,
  className,
  initialValue,
  initialType,
  showErrorInline = true,
}: SearchBarProps) {
  const {
    searchType,
    setSearchType,
    query,
    setQuery,
    bankCode,
    setBankCode,
    validationError,
    isSubmitting,
    clearQuery,
    submitSearch,
    setPrimarySearchVisible,
    setHasPrimarySearchOnPage,
  } = useSearchContext();

  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const dropdownRef = React.useRef<HTMLDivElement | null>(null);
  const [dropdownOpen, setDropdownOpen] = React.useState(false);
  const initializedRef = React.useRef<string | null>(null);

  // Apply initial value when navigating to a specific result or scan page
  React.useEffect(() => {
    const sig = `${initialType ?? ''}::${initialValue ?? ''}`;
    if ((initialValue || initialType) && initializedRef.current !== sig) {
      initializedRef.current = sig;
      if (initialType) setSearchType(initialType);
      if (typeof initialValue === 'string' && initialValue.length > 0) {
        setQuery(initialValue);
      }
    }
  }, [initialType, initialValue, setQuery, setSearchType]);

  // IntersectionObserver for primary SearchBar to drive StickySearchBar
  React.useEffect(() => {
    if (!observeForSticky) return;
    const node = containerRef.current;
    if (!node) return;

    setHasPrimarySearchOnPage(true);

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          setPrimarySearchVisible(entry.isIntersecting);
        }
      },
      {
        root: null,
        rootMargin: '-68px 0px 0px 0px',
        threshold: 0,
      }
    );

    observer.observe(node);

    return () => {
      observer.disconnect();
      setHasPrimarySearchOnPage(false);
      setPrimarySearchVisible(true);
    };
  }, [observeForSticky, setHasPrimarySearchOnPage, setPrimarySearchVisible]);

  // Close type dropdown on outside click or Escape
  React.useEffect(() => {
    if (!dropdownOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDropdownOpen(false);
    };
    window.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [dropdownOpen]);

  const currentTypeMeta =
    DATA_TYPE_OPTIONS.find((item) => item.id === searchType) ??
    DATA_TYPE_OPTIONS[0];
  const CurrentIcon = currentTypeMeta.icon;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void submitSearch();
  };

  return (
    <div ref={containerRef} className={cn('w-full', className)}>
      <form
        onSubmit={handleSubmit}
        role="search"
        aria-label="Thanh tra cứu an toàn trực tuyến"
        className={cn(
          'relative flex w-full items-stretch rounded-lg bg-white text-[#102f35] shadow-lg ring-1 ring-black/10 transition-shadow focus-within:ring-2 focus-within:ring-[#1db66b]',
          compact ? 'h-11' : 'h-12 sm:h-[52px]'
        )}
      >
        {/* Type Selector Dropdown */}
        <div ref={dropdownRef} className="relative flex items-stretch shrink-0">
          <button
            type="button"
            onClick={() => setDropdownOpen((prev) => !prev)}
            aria-expanded={dropdownOpen}
            aria-haspopup="listbox"
            aria-label="Chọn loại dữ liệu tra cứu"
            className={cn(
              'flex items-center gap-1.5 border-r border-slate-200 bg-slate-50/80 text-slate-700 hover:bg-slate-100 rounded-l-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1db66b]',
              compact ? 'px-2.5 text-xs font-medium' : 'px-3 sm:px-3.5 text-xs sm:text-sm font-medium'
            )}
          >
            <CurrentIcon className="h-4 w-4 text-[#10363b] shrink-0" aria-hidden="true" />
            <span className="hidden xs:inline sm:inline">{currentTypeMeta.shortLabel}</span>
            <ChevronDown
              className={cn(
                'h-3.5 w-3.5 text-slate-500 transition-transform duration-150',
                dropdownOpen && 'rotate-180'
              )}
              aria-hidden="true"
            />
          </button>

          {dropdownOpen && (
            <ul
              role="listbox"
              aria-label="Danh sách loại dữ liệu"
              className="absolute left-0 top-full z-50 mt-1.5 w-48 rounded-lg border border-slate-200 bg-white py-1.5 shadow-xl text-left"
            >
              {DATA_TYPE_OPTIONS.map((option) => {
                const Icon = option.icon;
                const active = option.id === searchType;
                return (
                  <li key={option.id}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={active}
                      onClick={() => {
                        setSearchType(option.id);
                        setDropdownOpen(false);
                      }}
                      className={cn(
                        'flex w-full items-center gap-2.5 px-3 py-2 text-xs sm:text-sm transition-colors cursor-pointer',
                        active
                          ? 'bg-[#1db66b]/12 font-semibold text-[#10363b]'
                          : 'text-slate-700 hover:bg-slate-50'
                      )}
                    >
                      <Icon
                        className={cn(
                          'h-4 w-4 shrink-0',
                          active ? 'text-[#1db66b]' : 'text-slate-500'
                        )}
                        aria-hidden="true"
                      />
                      <span>{option.label}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Optional compact bank selector when searching Bank Account */}
        {searchType === 'bank' && (
          <select
            value={bankCode}
            onChange={(e) => setBankCode(e.target.value)}
            aria-label="Chọn mã ngân hàng"
            className={cn(
              'border-r border-slate-200 bg-white px-2 text-xs font-semibold text-[#102f35] focus:outline-none shrink-0',
              compact ? 'max-w-[82px]' : 'max-w-[110px]'
            )}
          >
            {VIETNAM_BANKS.map((b) => (
              <option key={b.code} value={b.code}>
                {b.code}
              </option>
            ))}
          </select>
        )}

        {/* Input Field */}
        <div className="relative flex flex-1 items-center min-w-0">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={currentTypeMeta.placeholder}
            aria-label={currentTypeMeta.placeholder}
            className={cn(
              'h-full w-full bg-transparent text-[#102f35] placeholder:text-slate-400 focus:outline-none min-w-0',
              compact ? 'px-2.5 pr-8 text-xs sm:text-sm' : 'px-3.5 pr-9 text-sm'
            )}
          />

          {query.length > 0 && (
            <button
              type="button"
              onClick={clearQuery}
              aria-label="Xóa nội dung đã nhập"
              className="absolute right-2 flex h-6 w-6 items-center justify-center rounded-full text-[#f04f45] hover:bg-rose-50 transition-colors cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Green Submit Button */}
        <button
          type="submit"
          disabled={isSubmitting}
          aria-label="Thực hiện kiểm tra"
          className={cn(
            'flex items-center justify-center rounded-r-lg bg-[#1db66b] text-white hover:bg-[#159458] active:bg-[#127f4a] disabled:opacity-70 transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white',
            compact ? 'w-11 sm:w-12' : 'w-12 sm:w-14'
          )}
        >
          {isSubmitting ? (
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
          ) : (
            <Search className="h-5 w-5" aria-hidden="true" />
          )}
        </button>
      </form>

      {showErrorInline && validationError && (
        <div
          role="alert"
          className="mt-2 flex items-center gap-1.5 text-left text-xs font-medium text-rose-300"
        >
          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{validationError}</span>
        </div>
      )}

      {showErrorInline && !compact && isSubmitting && (
        <ThreeScanLoader targetQuery={query} variant="dark" />
      )}

      {showErrorInline && !compact && isSubmitting && (
        <ThreeScanLoader targetQuery={query} variant="dark" />
      )}
    </div>
  );
}
