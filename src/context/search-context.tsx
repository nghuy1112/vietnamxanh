'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import {
  validateBankAccount,
  validateUrlInput,
  validateVietnamPhone,
} from '@/lib/validators/scan-validators';
import { ScanTabType } from '@/types/scan';

interface SearchContextValue {
  searchType: ScanTabType;
  setSearchType: (type: ScanTabType) => void;
  query: string;
  setQuery: (val: string) => void;
  bankCode: string;
  setBankCode: (code: string) => void;
  validationError: string | null;
  setValidationError: (err: string | null) => void;
  isSubmitting: boolean;
  isPrimarySearchVisible: boolean;
  setPrimarySearchVisible: (visible: boolean) => void;
  hasPrimarySearchOnPage: boolean;
  setHasPrimarySearchOnPage: (has: boolean) => void;
  isMobileMenuOpen: boolean;
  setMobileMenuOpen: (open: boolean) => void;
  clearQuery: () => void;
  submitSearch: (overrideQuery?: string) => Promise<void>;
}

const SearchContext = React.createContext<SearchContextValue | null>(null);

export function SearchProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [searchType, setSearchTypeState] = React.useState<ScanTabType>('website');
  const [query, setQueryState] = React.useState('');
  const [bankCode, setBankCode] = React.useState('VCB');
  const [validationError, setValidationError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [isPrimarySearchVisible, setPrimarySearchVisible] = React.useState(true);
  const [hasPrimarySearchOnPage, setHasPrimarySearchOnPage] = React.useState(false);
  const [isMobileMenuOpen, setMobileMenuOpen] = React.useState(false);

  const setSearchType = React.useCallback((type: ScanTabType) => {
    setSearchTypeState(type);
    setValidationError(null);
  }, []);

  const setQuery = React.useCallback((val: string) => {
    setQueryState(val);
    setValidationError(null);
  }, []);

  const clearQuery = React.useCallback(() => {
    setQueryState('');
    setValidationError(null);
  }, []);

  const submitSearch = React.useCallback(
    async (overrideQuery?: string) => {
      const target = (overrideQuery ?? query).trim();
      setValidationError(null);

      if (searchType === 'website') {
        const check = validateUrlInput(target);
        if (!check.valid || !check.normalizedValue) {
          setValidationError(
            check.errorMessage ?? 'Đường dẫn hoặc tên miền chưa hợp lệ.'
          );
          return;
        }

        setIsSubmitting(true);
        try {
          const res = await fetch('/api/v1/scans', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              url: check.normalizedValue,
              consentToSubmitUrlToThirdParties: false,
            }),
          });
          const data = (await res.json()) as {
            scanId?: string;
            report?: { id: string };
            error?: string;
          };
          const targetId = data.report?.id ?? data.scanId;
          if (!res.ok || !targetId) {
            setValidationError(
              data.error ?? 'Không thể hoàn tất kiểm tra trang web lúc này.'
            );
            setIsSubmitting(false);
            return;
          }
          setIsSubmitting(false);
          router.push(`/scan/results/${encodeURIComponent(targetId)}`);
        } catch {
          setValidationError('Lỗi kết nối tới máy chủ kiểm tra. Vui lòng thử lại.');
          setIsSubmitting(false);
        }
        return;
      }

      if (searchType === 'phone') {
        const check = validateVietnamPhone(target);
        if (!check.valid || !check.normalizedValue) {
          setValidationError(
            check.errorMessage ?? 'Số điện thoại Việt Nam chưa hợp lệ.'
          );
          return;
        }
        router.push(
          `/scan?tab=phone&q=${encodeURIComponent(check.normalizedValue)}`
        );
        return;
      }

      if (searchType === 'bank') {
        const check = validateBankAccount(bankCode, target);
        if (!check.valid || !check.normalizedValue) {
          setValidationError(
            check.errorMessage ?? 'Số tài khoản ngân hàng chưa hợp lệ.'
          );
          return;
        }
        router.push(
          `/scan?tab=bank&bank=${encodeURIComponent(bankCode)}&q=${encodeURIComponent(check.normalizedValue)}`
        );
        return;
      }

      if (!target) {
        setValidationError('Vui lòng nhập nội dung tin nhắn cần kiểm tra.');
        return;
      }
      router.push(`/scan?tab=message&q=${encodeURIComponent(target)}`);
    },
    [bankCode, query, router, searchType]
  );

  const value = React.useMemo<SearchContextValue>(
    () => ({
      searchType,
      setSearchType,
      query,
      setQuery,
      bankCode,
      setBankCode,
      validationError,
      setValidationError,
      isSubmitting,
      isPrimarySearchVisible,
      setPrimarySearchVisible,
      hasPrimarySearchOnPage,
      setHasPrimarySearchOnPage,
      isMobileMenuOpen,
      setMobileMenuOpen,
      clearQuery,
      submitSearch,
    }),
    [
      bankCode,
      clearQuery,
      hasPrimarySearchOnPage,
      isMobileMenuOpen,
      isPrimarySearchVisible,
      isSubmitting,
      query,
      searchType,
      setQuery,
      setSearchType,
      submitSearch,
      validationError,
    ]
  );

  return (
    <SearchContext.Provider value={value}>{children}</SearchContext.Provider>
  );
}

export function useSearchContext(): SearchContextValue {
  const ctx = React.useContext(SearchContext);
  if (!ctx) {
    throw new Error('useSearchContext must be used within SearchProvider');
  }
  return ctx;
}
