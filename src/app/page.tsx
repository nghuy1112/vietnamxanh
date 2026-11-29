import { BrowserSupportSection } from '@/components/home/browser-support-section';
import { DownloadCTASection } from '@/components/home/download-cta-section';
import { ExtensionSection } from '@/components/home/extension-section';
import { FeaturesSection } from '@/components/home/features-section';
import { HeroSection } from '@/components/home/hero-section';
import { HowItWorksSection } from '@/components/home/how-it-works-section';
import { MediaSection } from '@/components/home/media-section';
import { StatisticsSection } from '@/components/home/statistics-section';

export default function HomePage() {
  return (
    <div>
      {/* SECTION 01 & 02: Hero + Bảo vệ bản thân */}
      <HeroSection />

      {/* SECTION 03: Tiện ích miễn phí & Device Carousel */}
      <ExtensionSection />

      {/* SECTION 04: Hỗ trợ trình duyệt */}
      <BrowserSupportSection />

      {/* SECTION 05: Cách hoạt động (3 mức cảnh báo) */}
      <HowItWorksSection />

      {/* SECTION 06: Chức năng (Laptop SVG Showcase) */}
      <FeaturesSection />

      {/* SECTION 07 & 08: Thống kê thực tế + CTA Bảo vệ bản thân */}
      <section className="relative overflow-hidden bg-gradient-to-b from-[#081d21] via-[#092227] to-[#0b282d] text-white">
        <StatisticsSection />
        <DownloadCTASection />
      </section>

      {/* SECTION 09: Truyền thông, Độ tin cậy, Xem Thêm & FAQ */}
      <MediaSection />
    </div>
  );
}
