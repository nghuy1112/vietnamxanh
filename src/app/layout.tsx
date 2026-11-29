import type { Metadata } from 'next';
import { Be_Vietnam_Pro, JetBrains_Mono } from 'next/font/google';
import { Footer } from '@/components/layout/footer';
import { Header } from '@/components/layout/header';
import { ThemeProvider } from '@/components/layout/theme-provider';
import { ToastProvider } from '@/components/ui/toast';
import { SearchProvider } from '@/context/search-context';
import { BRAND_CONFIG } from '@/lib/constants/brand';
import './globals.css';

const beVietnamPro = Be_Vietnam_Pro({
  subsets: ['latin', 'vietnamese'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-be-vietnam',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin', 'vietnamese'],
  weight: ['400', '500', '600'],
  variable: '--font-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: {
    default: `${BRAND_CONFIG.displayName} — Kiểm tra lừa đảo & An toàn không gian mạng`,
    template: `%s | ${BRAND_CONFIG.displayName}`,
  },
  description: BRAND_CONFIG.heroDescription,
  keywords: [
    'chống lừa đảo',
    'kiểm tra website lừa đảo',
    'tra cứu phishing',
    'an ninh mạng Việt Nam',
    'Việt Nam Xanh',
  ],
  openGraph: {
    title: `${BRAND_CONFIG.displayName} — Nền tảng Kiểm tra An toàn Trực tuyến`,
    description: BRAND_CONFIG.heroDescription,
    locale: 'vi_VN',
    type: 'website',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="vi"
      suppressHydrationWarning
      className={`${beVietnamPro.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-screen flex flex-col antialiased">
        <ThemeProvider>
          <ToastProvider>
            <SearchProvider>
              <Header />
              <main className="flex-1">{children}</main>
              <Footer />
            </SearchProvider>
          </ToastProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
